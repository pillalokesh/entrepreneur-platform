import { categories, entrepreneurs } from './data/entrepreneurs.js';

const categoryImages = ['photo-1556911220-bff31c812dba','photo-1596040033229-a9821ebd058d','photo-1522335789203-aabd1fc54bc9','photo-1555939594-58d7cb561ad1','photo-1563636619-e9143da7973b','photo-1503676260728-1c00da094a0b','photo-1558618666-fcd25c85cd64','photo-1498050108023-c5249f4df085'];

const categoryGrid = document.querySelector('#category-grid');
const businessGrid = document.querySelector('#business-grid');
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#search-input');
const locationInput = document.querySelector('#location-input');
const filterSummary = document.querySelector('#filter-summary');
const emptyState = document.querySelector('#empty-state');
const toast = document.querySelector('#toast');
let activeCategory = '';
let toastTimer;

function renderCategories() {
  categoryGrid.innerHTML = categories.map((category) => `
    <button class="category-card ${activeCategory === category.name ? 'selected' : ''}" type="button" data-category="${category.name}" aria-pressed="${activeCategory === category.name}">
      <span class="category-icon ${category.tint}" aria-hidden="true"><img src="https://images.unsplash.com/${categoryImages[categories.indexOf(category)]}?auto=format&fit=crop&w=240&h=180&q=80" alt="" loading="lazy" /></span><span class="category-name">${category.name}</span><span class="category-arrow" aria-hidden="true">↗</span>
    </button>`).join('');
}

function cardTemplate(person) {
  const image = `https://images.unsplash.com/${person.image}?auto=format&fit=crop&w=700&q=80`;
  return `<article class="business-card"><div class="business-image"><img src="${image}" alt="${person.category} sample listing, ${person.name}" loading="lazy" /><span class="business-tag">${person.tag}</span></div><div class="business-info"><span class="business-category">${person.category}</span><h3>${person.name}</h3><p class="business-owner">A sample business by ${person.owner}</p><div class="business-location"><span aria-hidden="true">⌖</span>${person.location}</div><p class="business-description">${person.description}</p><button type="button" class="profile-button" data-profile="${person.name}">View profile <span aria-hidden="true">↗</span></button></div></article>`;
}

function renderBusinesses() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const location = locationInput.value.trim().toLocaleLowerCase();
  const matches = entrepreneurs.filter((person) => {
    const text = [person.name, person.owner, person.category, person.description, person.location].join(' ').toLocaleLowerCase();
    return (!activeCategory || person.category === activeCategory) && (!query || text.includes(query)) && (!location || person.location.toLocaleLowerCase().includes(location));
  });
  businessGrid.innerHTML = matches.map(cardTemplate).join('');
  emptyState.hidden = matches.length > 0;
  businessGrid.hidden = matches.length === 0;
  const filters = [activeCategory, query && `“${searchInput.value.trim()}”`, location && `near ${locationInput.value.trim()}`].filter(Boolean);
  filterSummary.textContent = filters.length ? `${matches.length} sample ${matches.length === 1 ? 'business' : 'businesses'} · ${filters.join(' · ')}` : `Showing ${matches.length} fictional sample businesses`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
}

categoryGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  activeCategory = activeCategory === button.dataset.category ? '' : button.dataset.category;
  renderCategories();
  renderBusinesses();
  document.querySelector('#explore').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  renderBusinesses();
  document.querySelector('#explore').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

searchInput.addEventListener('input', renderBusinesses);
locationInput.addEventListener('input', renderBusinesses);
document.querySelector('#clear-filters').addEventListener('click', () => {
  activeCategory = '';
  searchInput.value = '';
  locationInput.value = '';
  renderCategories();
  renderBusinesses();
});
document.querySelector('#reset-search').addEventListener('click', () => {
  activeCategory = '';
  searchInput.value = '';
  locationInput.value = '';
  renderCategories();
  renderBusinesses();
});
businessGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-profile]');
  if (button) showToast(`${button.dataset.profile} is a fictional sample profile. Direct contact is not available in this demo.`);
});
document.querySelectorAll('.demo-action').forEach((button) => button.addEventListener('click', (event) => {
  event.preventDefault();
  showToast(button.dataset.message);
}));

const menuToggle = document.querySelector('#menu-toggle');
const mainNav = document.querySelector('#main-nav');
menuToggle.addEventListener('click', () => {
  const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!expanded));
  menuToggle.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
  mainNav.classList.toggle('open', !expanded);
});
mainNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    mainNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
  }
});

renderCategories();
renderBusinesses();
