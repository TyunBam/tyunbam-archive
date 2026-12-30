import { DEFAULT_ARCHIVE_DATA, STORAGE_KEYS, normalizeLegacyItem } from './config.js';
import { isDbConfigured, fetchDbItems, deleteDbItem, isAdminLoggedIn } from './db.js';
import { renderTweetEmbed } from './media.js';
import {
  renderTabs,
  renderQuickTags,
  renderFilterBar,
  buildCardHtml,
  buildPhotoGridHtml,
} from './render.js';
import { initAdminModal } from './admin.js';

const state = {
  items: [],
  activeCategory: '전체',
  subCategoryFilter: '전체',
  liveTypeFilter: '전체',
  yearFilter: '전체',
  sortOrder: 'desc',
  query: '',
  activePlayer: null,
  adminUiVisible: new URLSearchParams(location.search).get('admin') === '1',
};

let tapCount = 0;
let tapTimer = null;

function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.theme);
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
}

function getLocalItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.localItems) || '[]').map(normalizeLegacyItem);
  } catch {
    return [];
  }
}

function saveLocalItem(item) {
  const list = getLocalItems().filter((x) => x.id !== item.id);
  list.unshift(item);
  localStorage.setItem(STORAGE_KEYS.localItems, JSON.stringify(list));
  state.items = [...list, ...DEFAULT_ARCHIVE_DATA.map(normalizeLegacyItem)];
  render();
}

async function loadData() {
  if (isDbConfigured()) {
    try {
      state.items = await fetchDbItems();
      return;
    } catch (e) {
      console.warn(e);
    }
  }
  state.items = [...getLocalItems(), ...DEFAULT_ARCHIVE_DATA.map(normalizeLegacyItem)];
}

function syncAdminVisibility() {
  const show = state.adminUiVisible || isAdminLoggedIn();
  document.querySelectorAll('.admin-only').forEach((el) => el.classList.toggle('hidden', !show));
}

function getCounts() {
  const c = { 전체: state.items.length };
  for (const it of state.items) c[it.category] = (c[it.category] || 0) + 1;
  return c;
}

function filterItems() {
  const q = state.query.trim().toLowerCase().replace(/^#/, '');
  return state.items
    .filter((it) => {
      if (state.activeCategory !== '전체' && it.category !== state.activeCategory) return false;
      if (state.activeCategory === '떡밥' && state.subCategoryFilter !== '전체' && it.subCategory !== state.subCategoryFilter) return false;
      if (state.activeCategory === '위버스 라이브' && state.liveTypeFilter !== '전체' && it.liveType !== state.liveTypeFilter) return false;
      if (state.yearFilter !== '전체' && !String(it.date).startsWith(state.yearFilter)) return false;
      if (q) {
        const hay = [it.title, it.content, it.source, it.date, it.category, it.subCategory, ...(it.tags || [])].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (state.sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
}

function hydrateTwitterEmbeds() {
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  document.querySelectorAll('.twitter-embed-slot[data-tweet-id]').forEach((slot) => {
    renderTweetEmbed(slot, slot.dataset.tweetId, theme);
  });
}

function render() {
  syncAdminVisibility();
  renderTabs(document.getElementById('category-tabs'), state.activeCategory, getCounts());
  const years = [...new Set(state.items.map((i) => String(i.date).slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort((a, b) => b.localeCompare(a));
  renderFilterBar(document.getElementById('filter-bar'), state, years);

  const area = document.getElementById('content-area');
  const filtered = filterItems();
  const isAdmin = state.adminUiVisible || isAdminLoggedIn();

  if (filtered.length === 0) {
    area.innerHTML = `<div class="text-center py-14 text-sm text-slate-500">표시할 자료가 없습니다.</div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  if (state.activeCategory === '사진' && !state.query.trim()) {
    area.innerHTML = buildPhotoGridHtml(filtered);
  } else {
    area.innerHTML = filtered.map((item) => buildCardHtml(item, {
      query: state.query,
      activePlayer: state.activePlayer,
      isAdmin,
    })).join('');
  }

  if (window.lucide) lucide.createIcons();
  hydrateTwitterEmbeds();
}

const admin = initAdminModal({
  onReload: async () => {
    await loadData();
    render();
  },
  onSaveLocal: saveLocalItem,
  getItemById: (id) => state.items.find((x) => x.id === id),
});

// Events
document.getElementById('theme-toggle').addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(STORAGE_KEYS.theme, dark ? 'dark' : 'light');
  hydrateTwitterEmbeds();
});

document.getElementById('site-title').addEventListener('click', () => {
  state.activeCategory = '전체';
  state.query = '';
  document.getElementById('global-search').value = '';
  render();
});

document.getElementById('category-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  state.activeCategory = btn.dataset.category;
  state.subCategoryFilter = '전체';
  state.liveTypeFilter = '전체';
  render();
});

document.getElementById('quick-tags').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-quick-tag]');
  if (!btn) return;
  state.query = btn.dataset.quickTag;
  document.getElementById('global-search').value = state.query;
  render();
});

document.getElementById('global-search').addEventListener('input', (e) => {
  state.query = e.target.value;
  render();
});

document.getElementById('filter-bar').addEventListener('click', (e) => {
  const yr = e.target.closest('button[data-year]');
  if (yr) { state.yearFilter = yr.dataset.year; render(); return; }
  const sc = e.target.closest('button[data-subcat]');
  if (sc) { state.subCategoryFilter = sc.dataset.subcat; render(); return; }
  const lv = e.target.closest('button[data-livetype]');
  if (lv) { state.liveTypeFilter = lv.dataset.livetype; render(); return; }
  if (e.target.closest('#sort-toggle-btn')) {
    state.sortOrder = state.sortOrder === 'desc' ? 'asc' : 'desc';
    render();
  }
});

document.getElementById('content-area').addEventListener('click', async (e) => {
  const ytBtn = e.target.closest('[data-play-yt]');
  if (ytBtn) {
    state.activePlayer = { itemId: ytBtn.dataset.playYt, startSeconds: Number(ytBtn.dataset.start || 0) };
    render();
    return;
  }
  const tagBtn = e.target.closest('[data-tag-click]');
  if (tagBtn) {
    state.query = tagBtn.dataset.tagClick;
    document.getElementById('global-search').value = state.query;
    render();
    return;
  }
  const lbBtn = e.target.closest('[data-lightbox-img]');
  if (lbBtn) {
    document.getElementById('lightbox-img').src = lbBtn.dataset.lightboxImg;
    document.getElementById('lightbox-caption').textContent = lbBtn.dataset.lightboxCaption || '';
    const lb = document.getElementById('lightbox-modal');
    lb.classList.remove('hidden');
    lb.classList.add('flex');
    return;
  }
  const editBtn = e.target.closest('[data-edit-id]');
  if (editBtn) {
    admin.openModal('form', editBtn.dataset.editId);
    return;
  }
  const delBtn = e.target.closest('[data-delete-id]');
  if (delBtn && confirm('이 항목을 삭제할까요?')) {
    const id = delBtn.dataset.deleteId;
    if (isAdminLoggedIn()) await deleteDbItem(id);
    else {
      const next = getLocalItems().filter((x) => x.id !== id);
      localStorage.setItem(STORAGE_KEYS.localItems, JSON.stringify(next));
    }
    await loadData();
    render();
  }
});

document.getElementById('lightbox-close').addEventListener('click', () => {
  const lb = document.getElementById('lightbox-modal');
  lb.classList.add('hidden');
  lb.classList.remove('flex');
});

document.getElementById('open-admin-btn').addEventListener('click', () => admin.openModal('form'));
document.getElementById('footer-admin-btn').addEventListener('click', () => admin.openModal('db'));
document.getElementById('footer-bulk-btn').addEventListener('click', () => admin.openModal('db'));

// Secret 5-tap unlock in footer
document.getElementById('footer-secret').addEventListener('click', () => {
  tapCount += 1;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { tapCount = 0; }, 1200);
  if (tapCount >= 5) {
    state.adminUiVisible = !state.adminUiVisible;
    tapCount = 0;
    syncAdminVisibility();
  }
});

// Boot
initTheme();
renderQuickTags(document.getElementById('quick-tags'));
await loadData();
render();
