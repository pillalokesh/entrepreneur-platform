import 'dotenv/config';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from '../src/config/db.js';

const { app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
const base = `http://127.0.0.1:${server.address().port}/api`;
const marker = randomUUID().replaceAll('-', '').slice(0, 12);
const customerEmail = `customer-${marker}@example.test`;
const entrepreneurEmail = `maker-${marker}@example.test`;
const password = `TestPass!${marker}`;
const city = `TestCity${marker}`;
let customerId;
let entrepreneurId;
let outsiderId;
let businessId;
let customerToken;
let entrepreneurToken;

async function call(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}

test('API auth, role access, profiles, search, offerings and enquiries', async () => {
  assert.equal((await call('/health')).status, 200);
  const categories = await call('/categories');
  assert.equal(categories.status, 200);
  assert.ok(categories.data.categories.some((category) => category.slug === 'homemade-food'));
  const seededCustomer = await call('/auth/login', { method: 'POST', body: { email: 'customer@example.local', password: 'LocalDemo2026!' } });
  assert.equal(seededCustomer.status, 200);
  assert.deepEqual(seededCustomer.data.user.roles, ['customer']);
  const seededMaker = await call('/auth/login', { method: 'POST', body: { email: 'maker@example.local', password: 'LocalDemo2026!' } });
  assert.equal(seededMaker.status, 200);
  assert.deepEqual(seededMaker.data.user.roles, ['entrepreneur']);

  const signupCustomer = await call('/auth/register', { method: 'POST', body: { email: customerEmail, password, role: 'customer', name: 'Test Customer', city } });
  assert.equal(signupCustomer.status, 201);
  customerId = signupCustomer.data.user.id;
  customerToken = signupCustomer.data.token;
  assert.deepEqual(signupCustomer.data.user.roles, ['customer']);

  const invalidLogin = await call('/auth/login', { method: 'POST', body: { email: customerEmail, password: 'wrong-password' } });
  assert.equal(invalidLogin.status, 401);
  assert.equal((await call('/entrepreneur/enquiries', { token: customerToken })).status, 403);
  assert.equal((await call('/auth/me', { token: customerToken })).data.user.email, customerEmail);

  const customerProfile = await call('/profile/customer', { token: customerToken });
  assert.equal(customerProfile.data.profile.full_name, 'Test Customer');
  const saveCustomer = await call('/profile/customer', { method: 'PUT', token: customerToken, body: { full_name: 'Test Customer Updated', city, locality: 'Central', phone: '' } });
  assert.equal(saveCustomer.status, 200);

  const signupMaker = await call('/auth/register', { method: 'POST', body: { email: entrepreneurEmail, password, role: 'entrepreneur', name: 'Test Local Bakery', city } });
  assert.equal(signupMaker.status, 201);
  entrepreneurId = signupMaker.data.user.id;
  entrepreneurToken = signupMaker.data.token;
  const businessSave = await call('/profile/business', { method: 'PUT', token: entrepreneurToken, body: { name: 'Test Local Bakery', description: 'Fresh test cakes', category: 'homemade-food', city, locality: 'Central', email: entrepreneurEmail } });
  assert.equal(businessSave.status, 200);
  businessId = businessSave.data.profile.id;

  const offering = await call('/offerings', { method: 'POST', token: entrepreneurToken, body: { name: 'Test cake', description: 'Made today', type: 'product', price: '10.00' } });
  assert.equal(offering.status, 201);
  assert.equal((await call('/offerings', { token: entrepreneurToken })).data.offerings[0].name, 'Test cake');

  const results = await call(`/businesses?q=${encodeURIComponent('Test Local Bakery')}&city=${encodeURIComponent(city)}&category=homemade-food`);
  assert.equal(results.status, 200);
  assert.ok(results.data.businesses.some((business) => String(business.id) === String(businessId)));
  assert.equal((await call(`/businesses/${businessId}`)).data.business.offerings[0].name, 'Test cake');

  const enquiry = await call('/enquiries', { method: 'POST', token: customerToken, body: { business_id: businessId, message: 'Can I order this for Saturday?' } });
  assert.equal(enquiry.status, 201);
  assert.equal((await call('/entrepreneur/enquiries', { token: entrepreneurToken })).data.enquiries[0].message, 'Can I order this for Saturday?');
  await call(`/businesses?q=${encodeURIComponent('local cake demand')}&city=${encodeURIComponent(city)}`);
  const demand = await call('/entrepreneur/demand', { token: entrepreneurToken });
  assert.ok(demand.data.trending.some((entry) => entry.query === 'local cake demand'));

  const dual = await call('/profile/roles', { method: 'PUT', token: customerToken, body: { roles: ['customer', 'entrepreneur'] } });
  assert.equal(dual.status, 200);
  assert.deepEqual(new Set(dual.data.user.roles), new Set(['customer', 'entrepreneur']));
  assert.equal((await call('/profile/business', { token: dual.data.token })).status, 200);
  assert.equal((await call('/profile/roles', { method: 'PUT', token: dual.data.token, body: { roles: [] } })).status, 400);
});

test('listings, business posts and participant-only messaging work end to end', async () => {
  const signupOutsider = await call('/auth/register', { method: 'POST', body: { email: `outsider-${marker}@example.test`, password, role: 'customer', name: 'Other Customer', city } });
  assert.equal(signupOutsider.status, 201);
  outsiderId = signupOutsider.data.user.id;
  const outsiderUpgrade = await call('/profile/roles', { method: 'PUT', token: signupOutsider.data.token, body: { roles: ['customer', 'entrepreneur'] } });
  assert.equal(outsiderUpgrade.status, 200);
  const outsiderToken = outsiderUpgrade.data.token;

  const created = await call('/messages/conversations', { method: 'POST', token: customerToken, body: { business_id: businessId } });
  assert.equal(created.status, 201);
  const conversationId = created.data.conversation.id;
  assert.equal((await call(`/messages/conversations/${conversationId}`, { token: outsiderToken })).status, 404);
  assert.equal((await call(`/messages/conversations/${conversationId}`, { token: entrepreneurToken })).status, 200);
  const customerMessage = await call(`/messages/conversations/${conversationId}`, { method: 'POST', token: customerToken, body: { body: 'Are you taking orders this week?' } });
  assert.equal(customerMessage.status, 201);
  const makerInbox = await call('/messages/conversations', { token: entrepreneurToken });
  assert.equal(makerInbox.data.conversations[0].counterpart_name, 'Test Customer Updated');
  const makerReply = await call(`/messages/conversations/${conversationId}`, { method: 'POST', token: entrepreneurToken, body: { body: 'Yes, I have a few slots left.' } });
  assert.equal(makerReply.status, 201);
  const customerInbox = await call('/messages/conversations', { token: customerToken });
  assert.equal(Number(customerInbox.data.conversations[0].unread_count), 1);
  assert.equal((await call(`/messages/conversations/${conversationId}`, { token: customerToken })).data.messages.length, 2);
  assert.equal(Number((await call('/messages/conversations', { token: customerToken })).data.conversations[0].unread_count), 0);

  const post = await call('/entrepreneur/posts', { method: 'POST', token: entrepreneurToken, body: { body: 'Fresh small-batch cakes available for the weekend.' } });
  assert.equal(post.status, 201);
  const postId = post.data.post.id;
  assert.ok((await call('/posts')).data.posts.some(item => String(item.id) === String(postId)));
  assert.equal((await call(`/entrepreneur/posts/${postId}`, { method: 'PUT', token: entrepreneurToken, body: { body: 'Weekend orders are open for local pickup.' } })).status, 200);
  assert.equal((await call(`/entrepreneur/posts/${postId}`, { method: 'DELETE', token: outsiderToken })).status, 404);
  assert.equal((await call(`/entrepreneur/posts/${postId}`, { method: 'DELETE', token: entrepreneurToken })).status, 204);

  const offering = await call('/offerings', { method: 'POST', token: entrepreneurToken, body: { name: 'Seasonal gift box', description: 'A small assortment', type: 'product', price: '25.00' } });
  assert.equal(offering.status, 201);
  const offeringId = offering.data.offering.id;
  assert.equal((await call(`/offerings/${offeringId}`, { method: 'PUT', token: entrepreneurToken, body: { name: 'Seasonal gift set', description: 'Updated assortment', type: 'product', price: '30.00' } })).status, 200);
  assert.equal((await call(`/offerings/${offeringId}`, { method: 'DELETE', token: outsiderToken })).status, 404);
  assert.equal((await call(`/offerings/${offeringId}`, { method: 'DELETE', token: entrepreneurToken })).status, 204);
});

after(async () => {
  try {
    if (businessId) await pool.query('DELETE FROM businesses WHERE id=$1', [businessId]);
    if (customerId) await pool.query('DELETE FROM users WHERE id=$1', [customerId]);
    if (outsiderId) await pool.query('DELETE FROM users WHERE id=$1', [outsiderId]);
    if (entrepreneurId) await pool.query('DELETE FROM users WHERE id=$1', [entrepreneurId]);
    await pool.query('DELETE FROM search_events WHERE city=$1', [city]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});
