const transfer = new URLSearchParams(location.hash.slice(1));
if (transfer.has('session')) { localStorage.setItem('ep_token', transfer.get('session')); localStorage.setItem('ep_user', transfer.get('user')); history.replaceState(null,'',location.pathname+location.search); }
const token = localStorage.getItem('ep_token');
let user = JSON.parse(localStorage.getItem('ep_user') || 'null');
const api = window.API_BASE_URL;
const website = window.PUBLIC_WEBSITE_URL;
document.querySelector('.brand').href=window.PUBLIC_WEBSITE_URL;
if (!token || !user) location.href = website;
let businessId = null;
let selectedConversation = null;
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const say = (selector, text) => { const element = document.querySelector(selector); if (element) element.textContent = text; };

async function request(path, options = {}) {
  const response = await fetch(api + path, { ...options, headers: { ...headers, ...options.headers } });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (response.status === 401) { localStorage.removeItem('ep_token'); localStorage.removeItem('ep_user'); location.href = website; }
  if (!response.ok) throw new Error(data.error || 'Could not complete that request. Please try again.');
  return data;
}

function profileCompletion(profile) {
  const fields = ['name', 'description', 'category_id', 'city', 'locality', 'phone', 'email'];
  const completed = fields.filter(key => profile?.[key]).length;
  return { completed, total: fields.length, percent: Math.round(completed / fields.length * 100) };
}

async function loadListings() {
  const host = document.querySelector('#offerings');
  const { offerings } = await request('/offerings');
  host.innerHTML = offerings.length ? offerings.map(item => `<article class="listing-card"><div><span class="badge">${escapeHtml(item.offering_type)}</span><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description || 'Add a description so customers know what to expect.')}</p>${item.price !== null ? `<strong>₹${escapeHtml(item.price)}</strong>` : '<small>Ask for price</small>'}</div><div class="card-actions"><button class="quiet" data-edit-offering="${escapeHtml(item.id)}">Edit</button><button class="quiet danger" data-delete-offering="${escapeHtml(item.id)}">Delete</button></div></article>`).join('') : '<p class="empty-state">No listings yet. Add your first product or service above.</p>';
}

async function loadPosts() {
  const { posts } = await request('/entrepreneur/posts');
  document.querySelector('#my-posts').innerHTML = posts.length ? posts.map(post => `<article class="community-post"><p>${escapeHtml(post.body)}</p><small>${new Date(post.created_at).toLocaleString()}</small><div class="card-actions"><button class="quiet" data-edit-post="${escapeHtml(post.id)}">Edit</button><button class="quiet danger" data-delete-post="${escapeHtml(post.id)}">Delete</button></div></article>`).join('') : '<p class="empty-state">No updates yet. Share your first business note with customers.</p>';
}

async function loadConversations() {
  try {
    const { conversations } = await request('/messages/conversations');
    const unread = conversations.reduce((total, item) => total + Number(item.unread_count || 0), 0);
    const badge = document.querySelector('#message-badge'); badge.textContent = unread; badge.hidden = !unread;
    document.querySelector('#unread-count').textContent = String(unread);
    const host = document.querySelector('#conversation-list');
    host.innerHTML = conversations.length ? conversations.map(item => `<button class="conversation-item ${String(item.id) === String(selectedConversation) ? 'active' : ''}" data-conversation="${escapeHtml(item.id)}"><strong>${escapeHtml(item.counterpart_name || 'Customer')}</strong><span>${escapeHtml(item.last_message || 'New conversation')}</span>${Number(item.unread_count) ? `<b class="unread-dot">${escapeHtml(item.unread_count)} new</b>` : ''}</button>`).join('') : '<p class="empty-state">No customer conversations yet. Customers can message you from your business profile.</p>';
    document.querySelector('#recent-conversations').innerHTML = conversations.length ? conversations.slice(0, 3).map(item => `<article class="insight"><span><strong>${escapeHtml(item.counterpart_name || 'Customer')}</strong><br>${escapeHtml(item.last_message || 'New conversation')}</span><button class="quiet" data-conversation="${escapeHtml(item.id)}">${Number(item.unread_count) ? `${escapeHtml(item.unread_count)} unread` : 'Open'}</button></article>`).join('') : '<p class="empty-state">No customer messages yet. Your inbox will show real conversations as customers contact you.</p>';
  } catch (error) { document.querySelector('#conversation-list').innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`; }
}

async function openConversation(id) {
  selectedConversation = String(id);
  try {
    const { conversation, messages } = await request(`/messages/conversations/${encodeURIComponent(id)}`);
    document.querySelector('#chat-title').textContent = conversation.business_name;
    document.querySelector('#chat-messages').innerHTML = messages.length ? messages.map(message => `<article class="chat-bubble ${String(message.sender_id) === String(user.id) ? 'mine' : ''}"><p>${escapeHtml(message.body)}</p><time>${new Date(message.created_at).toLocaleString()}</time></article>`).join('') : '<p class="empty-state">Say hello and start building the relationship.</p>';
    document.querySelector('#message-form').hidden = false;
    document.querySelector('#chat-messages').scrollTop = document.querySelector('#chat-messages').scrollHeight;
    await loadConversations();
  } catch (error) { say('#chat-title', error.message); }
}

async function boot() {
  if (!user?.roles?.includes('entrepreneur')) { document.body.innerHTML = '<main><h1>Entrepreneur access required</h1><p>Your account does not include the entrepreneur role. Choose Entrepreneur from the main site to switch roles.</p></main>'; return; }
  try {
    const [{ profile }, categories] = await Promise.all([request('/profile/business'), request('/categories')]);
    businessId = profile?.id || null;
    document.querySelector('#greeting').textContent = profile?.name ? `Welcome back, ${profile.name}.` : 'Your work deserves to be seen.';
    const completion = profileCompletion(profile);
    document.querySelector('#profile-status').textContent = `${completion.percent}% complete`;
    document.querySelector('#completion-copy').textContent = `${completion.completed} of ${completion.total} helpful details added`;
    const profileForm = document.querySelector('#business-form');
    if (profile) for (const [key, value] of Object.entries(profile)) if (profileForm.elements[key]) profileForm.elements[key].value = value || '';
    document.querySelector('#category-select').innerHTML += categories.categories.map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join('');
    if (profile?.category_id) profileForm.elements.category.value = profile.category_id;
    const [enquiries, demand] = await Promise.all([request('/entrepreneur/enquiries'), request('/entrepreneur/demand')]);
    document.querySelector('#enquiry-count').textContent = String(enquiries.enquiries.length);
    document.querySelector('#enquiries').innerHTML = enquiries.enquiries.length ? enquiries.enquiries.map(item => `<article class="insight"><span>${escapeHtml(item.message)}<br><small>${escapeHtml(item.email)} · ${new Date(item.created_at).toLocaleDateString()}</small></span><b>${escapeHtml(item.status)}</b></article>`).join('') : '<p class="empty-state">No enquiries yet. Your profile is ready for nearby customers to discover.</p>';
    document.querySelector('#trending').innerHTML = demand.trending.length ? demand.trending.map(item => `<article class="insight"><span>${escapeHtml(item.query)}<br><small>Searches in your city in the last 30 days</small></span><b>${Number(item.searches)} ${Number(item.searches) === 1 ? 'search' : 'searches'}</b></article>`).join('') : '<p class="empty-state">There is no recorded search activity for your city yet. This section uses real customer searches and will update as they happen.</p>';
    document.querySelector('#customer-role').checked = user.roles.includes('customer');
    await Promise.all([loadListings(), loadPosts(), loadConversations()]);
  } catch (error) { say('#profile-notice', error.message); }
}

document.querySelector('#business-form').addEventListener('submit', async event => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.currentTarget));
  try { const { profile } = await request('/profile/business', { method: 'PUT', body: JSON.stringify(body) }); businessId = profile.id; say('#profile-notice', 'Your business profile is saved.'); const completion = profileCompletion(profile); document.querySelector('#profile-status').textContent = `${completion.percent}% complete`; document.querySelector('#completion-copy').textContent = `${completion.completed} of ${completion.total} helpful details added`; }
  catch (error) { say('#profile-notice', error.message); }
});

const listingForm = document.querySelector('#offering-form');
function resetListingForm() { listingForm.reset(); listingForm.elements.id.value = ''; document.querySelector('#offering-submit').textContent = 'Add listing'; document.querySelector('#offering-cancel').hidden = true; }
listingForm.addEventListener('submit', async event => {
  event.preventDefault();
  const formData = Object.fromEntries(new FormData(listingForm));
  const id = formData.id;
  const body = { name: formData.name, type: formData.type, price: formData.price || null, description: formData.description };
  try { await request(id ? `/offerings/${encodeURIComponent(id)}` : '/offerings', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); say('#offering-notice', id ? 'Listing updated.' : 'Listing added to your business.'); resetListingForm(); await loadListings(); }
  catch (error) { say('#offering-notice', error.message); }
});
document.querySelector('#offering-cancel').addEventListener('click', resetListingForm);
document.querySelector('#offerings').addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit-offering]'); const remove = event.target.closest('[data-delete-offering]');
  try {
    if (edit) { const { offerings } = await request('/offerings'); const item = offerings.find(entry => String(entry.id) === edit.dataset.editOffering); if (!item) return; for (const key of ['name', 'type', 'price', 'description']) listingForm.elements[key].value = key === 'type' ? item.offering_type : (item[key] ?? ''); listingForm.elements.id.value = item.id; document.querySelector('#offering-submit').textContent = 'Save changes'; document.querySelector('#offering-cancel').hidden = false; listingForm.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (remove) { await request(`/offerings/${encodeURIComponent(remove.dataset.deleteOffering)}`, { method: 'DELETE' }); say('#offering-notice', 'Listing deleted.'); await loadListings(); }
  } catch (error) { say('#offering-notice', error.message); }
});

document.querySelector('#post-form').addEventListener('submit', async event => { event.preventDefault(); const form = event.currentTarget; try { await request('/entrepreneur/posts', { method: 'POST', body: JSON.stringify({ body: form.elements.body.value }) }); form.reset(); say('#post-notice', 'Your update is published.'); await loadPosts(); } catch (error) { say('#post-notice', error.message); } });
document.querySelector('#my-posts').addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit-post]'); const remove = event.target.closest('[data-delete-post]');
  try {
    if (edit) { const { posts } = await request('/entrepreneur/posts'); const post = posts.find(item => String(item.id) === edit.dataset.editPost); if (!post) return; const body = window.prompt('Edit your update', post.body); if (body === null) return; await request(`/entrepreneur/posts/${encodeURIComponent(post.id)}`, { method: 'PUT', body: JSON.stringify({ body }) }); say('#post-notice', 'Your update is edited.'); await loadPosts(); }
    if (remove) { if (!window.confirm('Delete this business update?')) return; await request(`/entrepreneur/posts/${encodeURIComponent(remove.dataset.deletePost)}`, { method: 'DELETE' }); say('#post-notice', 'Your update is deleted.'); await loadPosts(); }
  } catch (error) { say('#post-notice', error.message); }
});

document.querySelector('#conversation-list').addEventListener('click', event => { const item = event.target.closest('[data-conversation]'); if (item) openConversation(item.dataset.conversation); });
document.querySelector('#recent-conversations').addEventListener('click', event => { const item = event.target.closest('[data-conversation]'); if (item) { openConversation(item.dataset.conversation); document.querySelector('#messages').scrollIntoView({ behavior: 'smooth' }); } });
document.querySelector('#message-form').addEventListener('submit', async event => { event.preventDefault(); if (!selectedConversation) return; const input = event.currentTarget.elements.body; const body = input.value.trim(); if (!body) return; input.disabled = true; try { await request(`/messages/conversations/${encodeURIComponent(selectedConversation)}`, { method: 'POST', body: JSON.stringify({ body }) }); input.value = ''; await openConversation(selectedConversation); } catch (error) { say('#chat-title', error.message); } finally { input.disabled = false; input.focus(); } });
document.querySelector('#customer-role').addEventListener('change', async event => { const roles = event.target.checked ? [...new Set([...user.roles, 'customer'])] : user.roles.filter(role => role !== 'customer'); try { const { user: updated, token: renewed } = await request('/profile/roles', { method: 'PUT', body: JSON.stringify({ roles }) }); user = updated; localStorage.setItem('ep_user', JSON.stringify(updated)); localStorage.setItem('ep_token', renewed); say('#role-notice', 'Your account roles are updated.'); } catch (error) { event.target.checked = !event.target.checked; say('#role-notice', error.message); } });
document.querySelector('#logout').addEventListener('click', () => { localStorage.removeItem('ep_token'); localStorage.removeItem('ep_user'); location.href = website; });
boot();
setInterval(() => { loadConversations(); if (selectedConversation) openConversation(selectedConversation); }, 12000);
