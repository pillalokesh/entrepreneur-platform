const transfer = new URLSearchParams(location.hash.slice(1));
if (transfer.has('session')) {
  localStorage.setItem('ep_token', transfer.get('session'));
  localStorage.setItem('ep_user', transfer.get('user'));
  history.replaceState(null,'',location.pathname+location.search);
}

const token = localStorage.getItem('ep_token');
let user = JSON.parse(localStorage.getItem('ep_user') || 'null');
const api = window.API_BASE_URL;
const website = window.PUBLIC_WEBSITE_URL;
document.querySelector('.brand').href=window.PUBLIC_WEBSITE_URL;
if (!token || !user) location.href = website;
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

async function request(path, options = {}) {
  const response = await fetch(api + path, { ...options, headers: { ...headers, ...options.headers } });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (response.status === 401) { localStorage.removeItem('ep_token'); localStorage.removeItem('ep_user'); location.href = website; }
  if (!response.ok) throw new Error(data.error || 'Could not complete that request. Please try again.');
  return data;
}

const form = document.querySelector('#search-form');
const cards = document.querySelector('#businesses');
const notice = document.querySelector('#notice');
const profileForm = document.querySelector('#profile-form');
const conversations = document.querySelector('#conversation-list');
const suggestionData = ['homemade pickles', 'makeup artist near me', 'mathematics tutor', 'fresh milk delivery', 'homemade cakes', 'AWS training online'];
let categories = [];
let activeCategory = '';
let selectedConversation = null;
let selectedBusiness = null;
let pollTimer;

function searchParams() {
  return new URLSearchParams({ q: form.elements.q.value.trim(), city: form.elements.city.value.trim(), category: activeCategory });
}

async function discover() {
  notice.textContent = 'Finding businesses that match…';
  cards.innerHTML = '';
  try {
    const { businesses } = await request(`/businesses?${searchParams()}`);
    document.querySelector('#business-count').textContent = `${businesses.length} ${businesses.length === 1 ? 'business' : 'businesses'}`;
    cards.innerHTML = businesses.length ? businesses.map(business => `<article class="business"><span class="badge">${escapeHtml(business.category || 'Local business')}</span><h3>${escapeHtml(business.name)}</h3><p class="place">⌖ ${escapeHtml([business.locality, business.city].filter(Boolean).join(', ') || 'Location not provided')}</p><p>${escapeHtml(business.description || 'A local entrepreneur ready to help.')}</p>${business.offerings.map(item => `<p class="listing-summary"><strong>${escapeHtml(item.name)}</strong>${item.price ? ` · ₹${escapeHtml(item.price)}` : ''}</p>`).join('')}<div class="card-actions"><button class="quiet" data-profile="${escapeHtml(business.id)}">View profile</button><button class="quiet" data-enquiry-business="${escapeHtml(business.id)}" data-enquiry-name="${escapeHtml(business.name)}">Send enquiry</button><button class="primary" data-message-business="${escapeHtml(business.id)}">Message</button></div></article>`).join('') : '<div class="empty-state">No matches yet. Try a wider search or another neighbourhood.</div>';
    notice.textContent = businesses.length ? (form.elements.q.value ? 'Sorted with nearby matches first. Search results use real business listings.' : 'Choose a business to see their profile or start a conversation.') : '';
  } catch (error) { notice.textContent = error.message; }
}

function renderCategories() {
  const host = document.querySelector('#categories-list');
  const descriptions = { 'homemade-food': 'Fresh meals and small-batch treats', 'pickles-snacks': 'Family recipes and local favourites', 'makeup-beauty': 'Beauty care and occasion-ready looks', 'cloud-kitchen': 'Meals made to order nearby', 'dairy-products': 'Fresh everyday essentials', 'online-coaching': 'Learn from local teachers and mentors', 'tailoring-fashion': 'Made-to-fit clothing and alterations', 'digital-services': 'Creative and technology support' };
  host.innerHTML = categories.map(category => `<button class="category-tile ${activeCategory === category.slug ? 'active' : ''}" data-category="${escapeHtml(category.slug)}"><span class="category-icon" aria-hidden="true">${escapeHtml(category.icon || '✦')}</span><span><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(descriptions[category.slug] || 'Discover independent local businesses')}</small></span><span class="category-arrow">↗</span></button>`).join('');
}

async function loadRecentBusinesses() {
  const ids = JSON.parse(localStorage.getItem('ep_recent_businesses') || '[]');
  const section = document.querySelector('#recent-section');
  if (!ids.length) { section.hidden = true; return; }
  const results = await Promise.all(ids.slice(0, 4).map(id => request(`/businesses/${encodeURIComponent(id)}`).then(({ business }) => business).catch(() => null)));
  const recent = results.filter(Boolean);
  section.hidden = !recent.length;
  document.querySelector('#recent-businesses').innerHTML = recent.map(business => `<article class="business"><span class="badge">${escapeHtml(business.category || 'Local business')}</span><h3>${escapeHtml(business.name)}</h3><p class="place">${escapeHtml([business.locality, business.city].filter(Boolean).join(', '))}</p><div class="card-actions"><button class="quiet" data-profile="${escapeHtml(business.id)}">View profile</button><button class="quiet" data-enquiry-business="${escapeHtml(business.id)}" data-enquiry-name="${escapeHtml(business.name)}">Send enquiry</button><button class="primary" data-message-business="${escapeHtml(business.id)}">Message</button></div></article>`).join('');
}

async function showPosts() {
  const host = document.querySelector('#community-posts');
  try {
    const { posts } = await request('/posts');
    host.innerHTML = posts.length ? posts.slice(0, 6).map(post => `<article class="community-post"><span class="eyebrow">FROM A LOCAL BUSINESS</span><p>${escapeHtml(post.body)}</p><a href="#explore" data-profile="${escapeHtml(post.business_id)}"><strong>${escapeHtml(post.name)}</strong><span>${escapeHtml([post.locality, post.city].filter(Boolean).join(', '))}</span></a><small>${new Date(post.created_at).toLocaleDateString()}</small></article>`).join('') : '<p class="empty-state">Business updates will show up here as local entrepreneurs publish them.</p>';
  } catch { host.innerHTML = '<p class="empty-state">Community updates are temporarily unavailable.</p>'; }
}

async function openBusiness(id) {
  try {
    const { business } = await request(`/businesses/${encodeURIComponent(id)}`);
    selectedBusiness = business;
    const recent = JSON.parse(localStorage.getItem('ep_recent_businesses') || '[]');
    localStorage.setItem('ep_recent_businesses', JSON.stringify([String(id), ...recent.filter(item => item !== String(id))].slice(0, 8)));
    await loadRecentBusinesses();
    const posts = await request(`/businesses/${encodeURIComponent(id)}/posts`).catch(() => ({ posts: [] }));
    document.querySelector('#business-detail').innerHTML = `<span class="eyebrow">LOCAL BUSINESS PROFILE</span><h2>${escapeHtml(business.name)}</h2><p class="place">${escapeHtml([business.locality, business.city].filter(Boolean).join(', ') || 'Location not provided')}</p><span class="badge">${escapeHtml(business.category || 'Independent business')}</span><p>${escapeHtml(business.description || 'This entrepreneur is ready to connect with local customers.')}</p><h3>Products & services</h3>${business.offerings.length ? `<div class="listing-grid">${business.offerings.map(item => `<article class="offering"><strong>${escapeHtml(item.name)}</strong><p>${escapeHtml(item.description || '')}</p>${item.price ? `<b>₹${escapeHtml(item.price)}</b>` : ''}</article>`).join('')}</div>` : '<p class="empty-state">This business has not added its offerings yet.</p>'}<h3>Recent updates</h3>${posts.posts.length ? posts.posts.map(post => `<article class="community-post"><p>${escapeHtml(post.body)}</p><small>${new Date(post.created_at).toLocaleDateString()}</small></article>`).join('') : '<p class="empty-state">No updates have been published yet.</p>'}<div class="profile-contact">${business.phone ? `<a class="quiet" href="tel:${escapeHtml(business.phone)}">Call business</a>` : ''}${business.email ? `<a class="quiet" href="mailto:${escapeHtml(business.email)}">Email business</a>` : ''}<button class="quiet" id="profile-enquiry">Send an enquiry</button><button class="primary" id="profile-message">Start a conversation</button></div>`;
    document.querySelector('#business-dialog').showModal();
  } catch (error) { notice.textContent = error.message; }
}

async function startConversation(businessId) {
  try {
    const { conversation } = await request('/messages/conversations', { method: 'POST', body: JSON.stringify({ business_id: businessId }) });
    await loadConversations();
    await openConversation(conversation.id);
    document.querySelector('#messages').scrollIntoView({ behavior: 'smooth' });
  } catch (error) { notice.textContent = error.message; }
}

function openEnquiry(businessId, businessName) {
  const form = document.querySelector('#enquiry-form');
  form.elements.business_id.value = businessId;
  document.querySelector('#enquiry-business').textContent = businessName;
  document.querySelector('#enquiry-notice').textContent = '';
  document.querySelector('#enquiry-dialog').showModal();
}

async function loadConversations() {
  try {
    const { conversations: items } = await request('/messages/conversations');
    const unread = items.reduce((total, item) => total + Number(item.unread_count || 0), 0);
    const badge = document.querySelector('#message-badge'); badge.textContent = unread; badge.hidden = unread === 0;
    conversations.innerHTML = items.length ? items.map(item => `<button class="conversation-item ${String(item.id) === String(selectedConversation) ? 'active' : ''}" data-conversation="${escapeHtml(item.id)}"><strong>${escapeHtml(item.business_name)}</strong><span>${escapeHtml(item.last_message || 'Start your conversation')}</span>${Number(item.unread_count) ? `<b class="unread-dot">${escapeHtml(item.unread_count)} new</b>` : ''}</button>`).join('') : '<p class="empty-state">No conversations yet. Message a business to get started.</p>';
    if (selectedConversation) conversations.querySelector(`[data-conversation="${CSS.escape(String(selectedConversation))}"]`)?.classList.add('active');
  } catch (error) { conversations.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`; }
}

async function openConversation(id) {
  selectedConversation = String(id);
  try {
    const { conversation, messages } = await request(`/messages/conversations/${encodeURIComponent(id)}`);
    document.querySelector('#chat-title').innerHTML = `<span>${escapeHtml(conversation.business_name)}</span><button class="quiet" type="button" data-chat-business="${escapeHtml(conversation.business_id)}">View business profile</button>`;
    document.querySelector('#chat-messages').innerHTML = messages.length ? messages.map(message => `<article class="chat-bubble ${String(message.sender_id) === String(user.id) ? 'mine' : ''}"><p>${escapeHtml(message.body)}</p><time>${new Date(message.created_at).toLocaleString()}</time></article>`).join('') : '<p class="empty-state">Say hello and let the conversation begin.</p>';
    document.querySelector('#message-form').hidden = false;
    document.querySelector('#chat-messages').scrollTop = document.querySelector('#chat-messages').scrollHeight;
    await loadConversations();
  } catch (error) { document.querySelector('#chat-title').textContent = error.message; }
}

async function boot() {
  if (!user?.roles?.includes('customer')) { document.body.innerHTML = '<main><h1>Customer access required</h1><p>Your account does not include the customer role. Choose Customer from the main site to switch roles.</p></main>'; return; }
  try {
    const [{ profile }, categoryResult] = await Promise.all([request('/profile/customer'), request('/categories')]);
    categories = categoryResult.categories;
    if (profile) {
      document.querySelector('#greeting').textContent = `Hello${profile.full_name ? `, ${profile.full_name}` : ''}. Good things are close by.`;
      for (const [key, value] of Object.entries(profile)) if (profileForm.elements[key]) profileForm.elements[key].value = value || '';
      form.elements.city.value = profile.locality || profile.city || '';
      document.querySelector('#location-label').textContent = [profile.locality, profile.city].filter(Boolean).join(', ') || 'Choose a city to find nearby makers.';
    }
    renderCategories();
    await Promise.all([discover(), showPosts(), loadConversations(), loadRecentBusinesses()]);
  } catch (error) { notice.textContent = error.message; }
}

form.addEventListener('submit', event => { event.preventDefault(); document.querySelector('#search-suggestions').hidden = true; discover(); });
form.elements.q.addEventListener('input', event => {
  const value = event.target.value.trim().toLowerCase();
  const matches = value ? [...suggestionData, ...categories.map(item => item.name)].filter(item => item.toLowerCase().includes(value)).slice(0, 5) : [];
  const box = document.querySelector('#search-suggestions'); box.innerHTML = matches.map(item => `<button type="button" role="option">${escapeHtml(item)}</button>`).join(''); box.hidden = !matches.length;
});
document.querySelector('#search-suggestions').addEventListener('click', event => { const button = event.target.closest('button'); if (!button) return; form.elements.q.value = button.textContent; event.currentTarget.hidden = true; discover(); });
document.querySelector('.suggestions').addEventListener('click', event => { const button = event.target.closest('[data-query]'); if (!button) return; form.elements.q.value = button.dataset.query; discover(); });
document.querySelector('#categories-list').addEventListener('click', event => { const button = event.target.closest('[data-category]'); if (!button) return; activeCategory = activeCategory === button.dataset.category ? '' : button.dataset.category; renderCategories(); discover(); document.querySelector('#explore').scrollIntoView({ behavior: 'smooth' }); });
profileForm.addEventListener('submit', async event => { event.preventDefault(); const message = document.querySelector('#profile-notice'); const body = Object.fromEntries(new FormData(profileForm)); try { await request('/profile/customer', { method: 'PUT', body: JSON.stringify(body) }); message.textContent = 'Your details are saved.'; document.querySelector('#location-label').textContent = [body.locality, body.city].filter(Boolean).join(', ') || 'Choose a city to find nearby makers.'; form.elements.city.value = body.locality || body.city || ''; } catch (error) { message.textContent = error.message; } });
cards.addEventListener('click', event => { const profile = event.target.closest('[data-profile]'); const message = event.target.closest('[data-message-business]'); const enquiry = event.target.closest('[data-enquiry-business]'); if (profile) openBusiness(profile.dataset.profile); if (message) startConversation(message.dataset.messageBusiness); if (enquiry) openEnquiry(enquiry.dataset.enquiryBusiness, enquiry.dataset.enquiryName); });
document.querySelector('#recent-businesses').addEventListener('click', event => { const profile = event.target.closest('[data-profile]'); const message = event.target.closest('[data-message-business]'); const enquiry = event.target.closest('[data-enquiry-business]'); if (profile) openBusiness(profile.dataset.profile); if (message) startConversation(message.dataset.messageBusiness); if (enquiry) openEnquiry(enquiry.dataset.enquiryBusiness, enquiry.dataset.enquiryName); });
document.querySelector('#community-posts').addEventListener('click', event => { const link = event.target.closest('[data-profile]'); if (link) { event.preventDefault(); openBusiness(link.dataset.profile); } });
document.querySelector('#close-business').addEventListener('click', () => document.querySelector('#business-dialog').close());
document.querySelector('#business-detail').addEventListener('click', event => { if (event.target.closest('#profile-message') && selectedBusiness) { document.querySelector('#business-dialog').close(); startConversation(selectedBusiness.id); } if (event.target.closest('#profile-enquiry') && selectedBusiness) { document.querySelector('#business-dialog').close(); openEnquiry(selectedBusiness.id, selectedBusiness.name); } });
document.querySelector('#close-enquiry').addEventListener('click', () => document.querySelector('#enquiry-dialog').close());
document.querySelector('#enquiry-form').addEventListener('submit', async event => { event.preventDefault(); const currentForm = event.currentTarget; const notice = document.querySelector('#enquiry-notice'); try { await request('/enquiries', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(currentForm))) }); notice.textContent = 'Your enquiry has been sent.'; currentForm.elements.message.value = ''; setTimeout(() => document.querySelector('#enquiry-dialog').close(), 900); } catch (error) { notice.textContent = error.message; } });
conversations.addEventListener('click', event => { const item = event.target.closest('[data-conversation]'); if (item) openConversation(item.dataset.conversation); });
document.querySelector('#chat-title').addEventListener('click', event => { const button = event.target.closest('[data-chat-business]'); if (button) openBusiness(button.dataset.chatBusiness); });
document.querySelector('#message-form').addEventListener('submit', async event => { event.preventDefault(); if (!selectedConversation) return; const formElement = event.currentTarget; const input = formElement.elements.body; const body = input.value.trim(); if (!body) return; input.disabled = true; try { await request(`/messages/conversations/${encodeURIComponent(selectedConversation)}`, { method: 'POST', body: JSON.stringify({ body }) }); input.value = ''; await openConversation(selectedConversation); } catch (error) { document.querySelector('#chat-title').textContent = error.message; } finally { input.disabled = false; input.focus(); } });
document.querySelector('#logout').addEventListener('click', () => { localStorage.removeItem('ep_token'); localStorage.removeItem('ep_user'); location.href = website; });
boot();
pollTimer = setInterval(() => { loadConversations(); if (selectedConversation) openConversation(selectedConversation); }, 12000);
