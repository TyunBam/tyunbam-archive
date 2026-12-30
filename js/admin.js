import {
  FORM_CATEGORIES,
  FORM_SUB_CATEGORIES,
  PRIMARY_MEDIA_OPTIONS,
  normalizeLegacyItem,
} from './config.js';
import { fetchWeverseThumbnail, safeUrl } from './media.js';
import {
  loadDbConfig,
  saveDbConfig,
  loadDbAuth,
  isDbConfigured,
  isAdminLoggedIn,
  loginDbAdmin,
  logoutDbAdmin,
  upsertDbItems,
} from './db.js';

export function initAdminModal({ onReload, onSaveLocal, getItemById }) {
  const modal = document.getElementById('admin-modal');
  const form = document.getElementById('item-form');
  const dbPanel = document.getElementById('db-panel');
  const catSelect = document.getElementById('form-category');
  const subWrap = document.getElementById('form-subcat-wrap');
  const subSelect = document.getElementById('form-sub-category');
  const liveWrap = document.getElementById('form-livetype-wrap');
  const picker = document.getElementById('primary-media-picker');
  const primaryInput = document.getElementById('form-primary-media');
  const imgInput = document.getElementById('form-image');
  const imgPreview = document.getElementById('form-image-preview');
  const authBanner = document.getElementById('auth-warning-banner');
  const copyBtn = document.getElementById('copy-json-btn');
  const saveBtn = document.getElementById('save-item-btn');

  catSelect.innerHTML = FORM_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('');
  subSelect.innerHTML = FORM_SUB_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('');

  function renderPrimaryPicker() {
    const val = primaryInput.value || 'auto';
    picker.innerHTML = PRIMARY_MEDIA_OPTIONS.map((o) => `
      <button type="button" data-pm="${o.key}" class="px-2.5 py-1 rounded-lg text-xs border ${
        val === o.key
          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
      }">${o.label}</button>`).join('');
  }

  function syncCategoryFields() {
    const cat = catSelect.value;
    subWrap.classList.toggle('hidden', cat !== '떡밥');
    liveWrap.classList.toggle('hidden', cat !== '위버스 라이브');
    document.getElementById('form-title-label').textContent = cat === '2인 틱톡' ? '곡명 / 챌린지명 *' : '제목 *';
  }

  function syncAuthUI() {
    const cfg = loadDbConfig();
    const loggedIn = isAdminLoggedIn();
    const configured = isDbConfigured(cfg);
    document.getElementById('db-url').value = cfg.url || '';
    document.getElementById('db-key').value = cfg.key || '';
    document.getElementById('db-status-badge').textContent = configured ? 'Supabase 연결 설정됨' : 'Supabase URL / Key를 입력해 주세요.';
    document.getElementById('db-login-form').classList.toggle('hidden', loggedIn);
    document.getElementById('db-logged-in-box').classList.toggle('hidden', !loggedIn);
    if (loggedIn) {
      document.getElementById('db-user-email').textContent = loadDbAuth()?.user?.email || '관리자 로그인됨';
      copyBtn.classList.add('hidden');
      saveBtn.textContent = 'DB에 영구 저장';
    } else {
      copyBtn.classList.remove('hidden');
      saveBtn.textContent = '로컬 미리보기 저장';
    }
    authBanner.classList.toggle('hidden', !(configured && !loggedIn));
  }

  function switchTab(tab) {
    form.classList.toggle('hidden', tab !== 'form');
    dbPanel.classList.toggle('hidden', tab !== 'db');
    document.querySelectorAll('#admin-modal-tabs button').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.className = active
        ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
        : 'px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';
    });
    syncAuthUI();
  }

  function resetForm() {
    form.reset();
    document.getElementById('form-id').value = '';
    document.getElementById('form-date').value = new Date().toISOString().slice(0, 10);
    primaryInput.value = 'auto';
    imgPreview.classList.add('hidden');
    syncCategoryFields();
    renderPrimaryPicker();
  }

  function openModal(tab = 'form', editId = null) {
    resetForm();
    if (editId) {
      const item = getItemById(editId);
      if (item) {
        document.getElementById('form-id').value = item.id;
        catSelect.value = item.category;
        subSelect.value = item.subCategory || FORM_SUB_CATEGORIES[0];
        document.getElementById('form-live-type').value = item.liveType || '2인';
        document.getElementById('form-date').value = item.date;
        document.getElementById('form-title').value = item.title;
        document.getElementById('form-content').value = item.content;
        document.getElementById('form-youtube').value = item.youtubeUrl;
        document.getElementById('form-weverse').value = item.weverseUrl;
        document.getElementById('form-twitter').value = item.twitterUrl;
        document.getElementById('form-other').value = item.otherUrl;
        imgInput.value = item.imageUrl;
        if (safeUrl(item.imageUrl)) {
          imgPreview.src = item.imageUrl;
          imgPreview.classList.remove('hidden');
        }
        primaryInput.value = item.primaryMedia || 'auto';
        document.getElementById('form-source').value = item.source;
        document.getElementById('form-tags').value = (item.tags || []).join(', ');
        document.getElementById('form-timestamps').value = (item.timestamps || []).map((t) =>
          typeof t === 'string' ? t : `${t.time || ''} ${t.label || ''}`.trim()
        ).join('\n');
        syncCategoryFields();
        renderPrimaryPicker();
      }
    }
    switchTab(tab);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeModal() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function buildFormItem() {
    const tags = document.getElementById('form-tags').value
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);
    const timestamps = document.getElementById('form-timestamps').value
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return normalizeLegacyItem({
      id: document.getElementById('form-id').value || `item-${Date.now()}`,
      category: catSelect.value,
      subCategory: catSelect.value === '떡밥' ? subSelect.value : '',
      liveType: catSelect.value === '위버스 라이브' ? document.getElementById('form-live-type').value : '',
      date: document.getElementById('form-date').value,
      title: document.getElementById('form-title').value.trim(),
      content: document.getElementById('form-content').value.trim(),
      youtubeUrl: document.getElementById('form-youtube').value.trim(),
      weverseUrl: document.getElementById('form-weverse').value.trim(),
      twitterUrl: document.getElementById('form-twitter').value.trim(),
      otherUrl: document.getElementById('form-other').value.trim(),
      imageUrl: imgInput.value.trim(),
      primaryMedia: primaryInput.value || 'auto',
      source: document.getElementById('form-source').value.trim(),
      tags,
      timestamps,
    });
  }

  catSelect.addEventListener('change', syncCategoryFields);
  picker.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pm]');
    if (!btn) return;
    primaryInput.value = btn.dataset.pm;
    renderPrimaryPicker();
  });
  imgInput.addEventListener('input', () => {
    const u = safeUrl(imgInput.value);
    if (u) { imgPreview.src = u; imgPreview.classList.remove('hidden'); }
    else imgPreview.classList.add('hidden');
  });

  document.getElementById('fetch-weverse-thumb-btn').addEventListener('click', async () => {
    const wv = document.getElementById('form-weverse').value.trim();
    if (!wv) return alert('먼저 위버스 링크를 입력해 주세요.');
    const found = await fetchWeverseThumbnail(wv);
    if (found) {
      imgInput.value = found;
      imgPreview.src = found;
      imgPreview.classList.remove('hidden');
    } else {
      alert('자동 추출에 실패했습니다. 썸네일 URL을 직접 붙여넣어 주세요.');
    }
  });

  document.querySelectorAll('#admin-modal-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.getElementById('admin-modal-close').addEventListener('click', closeModal);
  document.getElementById('goto-login-btn').addEventListener('click', () => switchTab('db'));

  copyBtn.addEventListener('click', async () => {
    const json = JSON.stringify(buildFormItem(), null, 2);
    await navigator.clipboard.writeText(json);
    alert('JSON이 복사되었습니다.');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = buildFormItem();
    try {
      if (isAdminLoggedIn()) {
        await upsertDbItems([item]);
        await onReload();
      } else {
        onSaveLocal(item);
      }
      closeModal();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('db-save-config-btn').addEventListener('click', async () => {
    saveDbConfig(document.getElementById('db-url').value, document.getElementById('db-key').value);
    syncAuthUI();
    await onReload();
  });

  document.getElementById('db-login-btn').addEventListener('click', async () => {
    try {
      await loginDbAdmin(
        document.getElementById('db-email').value.trim(),
        document.getElementById('db-password').value
      );
      syncAuthUI();
      await onReload();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('db-logout-btn').addEventListener('click', () => {
    logoutDbAdmin();
    syncAuthUI();
    onReload();
  });

  document.getElementById('bulk-json-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    document.getElementById('bulk-json-input').value = await file.text();
  });

  document.getElementById('bulk-upload-btn').addEventListener('click', async () => {
    const status = document.getElementById('bulk-upload-status');
    try {
      const raw = JSON.parse(document.getElementById('bulk-json-input').value || '[]');
      const arr = Array.isArray(raw) ? raw : [raw];
      status.textContent = `업로드 중... (${arr.length}건)`;
      await upsertDbItems(arr);
      status.textContent = `완료! ${arr.length}건 반영됨`;
      await onReload();
    } catch (err) {
      status.textContent = `오류: ${err.message}`;
    }
  });

  return { openModal, closeModal, syncAuthUI };
}
