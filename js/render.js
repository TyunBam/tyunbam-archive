import {
  TOP_CATEGORIES,
  DDEOKBAB_SUB_CATEGORIES,
  QUICK_TAGS,
} from './config.js';
import {
  safeUrl,
  extractYouTubeId,
  extractTweetId,
  parseTimestampToSeconds,
  isGenericWeverseLogoUrl,
  resolvePrimaryMedia,
} from './media.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightText(text, query) {
  const escaped = escapeHtml(text);
  const q = String(query || '').trim().replace(/^#/, '');
  if (!q) return escaped;
  const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${safeQ})`, 'gi'), '<mark class="hl">$1</mark>');
}

export function renderTabs(container, activeCategory, counts) {
  container.innerHTML = TOP_CATEGORIES.map((cat) => {
    const active = cat === activeCategory;
    const count = counts[cat] ?? 0;
    return `
      <button type="button" data-category="${escapeHtml(cat)}"
        class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
          active
            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
            : 'bg-white dark:bg-slatecard text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
        }">
        ${escapeHtml(cat)} <span class="opacity-70">(${count})</span>
      </button>`;
  }).join('');
}

export function renderQuickTags(container) {
  container.innerHTML = QUICK_TAGS.map(
    (tag) => `
      <button type="button" data-quick-tag="${escapeHtml(tag)}"
        class="px-2.5 py-1 rounded-full text-xs bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
        ${escapeHtml(tag)}
      </button>`
  ).join('');
}

export function renderFilterBar(container, state, years) {
  const yearBtns = ['전체', ...years].map((y) => {
    const active = state.yearFilter === y;
    return `<button type="button" data-year="${escapeHtml(y)}" class="px-2.5 py-1 rounded-lg text-xs ${
      active
        ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
        : 'bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
    }">${escapeHtml(y)}</button>`;
  }).join('');

  const subBtns = state.activeCategory === '떡밥'
    ? `<div class="w-full flex flex-wrap gap-1.5 pt-1">${DDEOKBAB_SUB_CATEGORIES.map((sc) => {
        const active = state.subCategoryFilter === sc;
        return `<button type="button" data-subcat="${escapeHtml(sc)}" class="px-2.5 py-1 rounded-full text-xs ${
          active
            ? 'bg-indigo-600 text-white'
            : 'bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }">${escapeHtml(sc)}</button>`;
      }).join('')}</div>`
    : '';

  const liveBtns = state.activeCategory === '위버스 라이브'
    ? `<div class="flex gap-1">${['전체', '2인', '3인'].map((lv) => {
        const active = state.liveTypeFilter === lv;
        return `<button type="button" data-livetype="${lv}" class="px-2.5 py-1 rounded-lg text-xs ${
          active
            ? 'bg-indigo-600 text-white'
            : 'bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }">${lv}</button>`;
      }).join('')}</div>`
    : '';

  container.innerHTML = `
    <div class="flex flex-wrap items-center gap-1.5">${yearBtns}</div>
    <div class="flex items-center gap-2">
      ${liveBtns}
      <button id="sort-toggle-btn" type="button" class="px-2.5 py-1 rounded-lg text-xs bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-700">
        ${state.sortOrder === 'desc' ? '최신순' : '과거순'}
      </button>
    </div>
    ${subBtns}
  `;
}

export function buildTagsHtml(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return '';
  return `<div class="flex flex-wrap gap-1 mt-2">${tags.map((t) => {
    const label = t.startsWith('#') ? t : `#${t}`;
    return `<button type="button" data-tag-click="${escapeHtml(label)}" class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">${escapeHtml(label)}</button>`;
  }).join('')}</div>`;
}

export function buildMediaHtml(item, activePlayer) {
  const mode = resolvePrimaryMedia(item);
  const ytId = extractYouTubeId(item.youtubeUrl);
  const tweetId = extractTweetId(item.twitterUrl);
  const imgUrl = !isGenericWeverseLogoUrl(item.imageUrl) ? safeUrl(item.imageUrl) : '';
  const isPlaying = activePlayer && activePlayer.itemId === item.id;

  if (mode === 'none') return '';

  if (mode === 'youtube' && ytId) {
    if (isPlaying) {
      const start = activePlayer.startSeconds || 0;
      return `
        <div class="mt-3 aspect-video w-full overflow-hidden rounded-xl bg-black">
          <iframe class="w-full h-full" src="https://www.youtube.com/embed/${ytId}?start=${start}&autoplay=1&rel=0"
            title="${escapeHtml(item.title)}" frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </div>`;
    }
    const thumb = imgUrl || `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    return `
      <button type="button" data-play-yt="${escapeHtml(item.id)}" data-start="0"
        class="mt-3 relative block w-full aspect-video overflow-hidden rounded-xl bg-slate-900 group">
        <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.title)}" loading="lazy" class="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform" />
        <span class="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors">
          <span class="w-12 h-12 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow">
            <i data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i>
          </span>
        </span>
      </button>`;
  }

  if (mode === 'twitter' && tweetId) {
    return `
      <div class="mt-3 twitter-embed-slot rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-slate-50 dark:bg-slate-900/50 text-center" data-tweet-id="${escapeHtml(tweetId)}">
        <a href="${escapeHtml(safeUrl(item.twitterUrl))}" target="_blank" rel="noopener noreferrer" class="text-xs text-sky-600 dark:text-sky-400 underline">
          트위터(X)에서 바로 보기
        </a>
      </div>`;
  }

  if ((mode === 'image' || mode === 'weverse') && imgUrl) {
    if (mode === 'weverse' && safeUrl(item.weverseUrl)) {
      return `
        <a href="${escapeHtml(safeUrl(item.weverseUrl))}" target="_blank" rel="noopener noreferrer" class="mt-3 block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
          <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" class="w-full max-h-80 object-cover" />
        </a>`;
    }
    return `
      <button type="button" data-lightbox-img="${escapeHtml(imgUrl)}" data-lightbox-caption="${escapeHtml(item.title)}"
        class="mt-3 block w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" class="w-full max-h-80 object-cover" />
      </button>`;
  }

  return '';
}

export function buildCardHtml(item, { query, activePlayer, isAdmin }) {
  const badges = [
    `<span class="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800">${escapeHtml(item.category)}</span>`,
  ];
  if (item.category === '떡밥' && item.subCategory) {
    badges.push(`<span class="px-2 py-0.5 rounded text-[11px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">${escapeHtml(item.subCategory)}</span>`);
  }
  if (item.category === '위버스 라이브' && item.liveType) {
    badges.push(`<span class="px-2 py-0.5 rounded text-[11px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">${escapeHtml(item.liveType)}</span>`);
  }

  const tsHtml = (item.timestamps || []).length
    ? `<div class="flex flex-wrap gap-1.5 mt-2.5">${item.timestamps.map((ts) => {
        const label = typeof ts === 'string' ? ts : `${ts.time || ''} ${ts.label || ''}`.trim();
        const sec = parseTimestampToSeconds(typeof ts === 'string' ? ts.split(' ')[0] : ts.time);
        return `<button type="button" data-play-yt="${escapeHtml(item.id)}" data-start="${sec}" class="px-2 py-0.5 rounded text-[11px] font-mono bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:opacity-80">${escapeHtml(label)}</button>`;
      }).join('')}</div>`
    : '';

  const links = [];
  if (safeUrl(item.youtubeUrl)) links.push(`<a href="${escapeHtml(safeUrl(item.youtubeUrl))}" target="_blank" rel="noopener noreferrer" class="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">유튜브</a>`);
  if (safeUrl(item.weverseUrl)) links.push(`<a href="${escapeHtml(safeUrl(item.weverseUrl))}" target="_blank" rel="noopener noreferrer" class="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">위버스</a>`);
  if (safeUrl(item.twitterUrl)) links.push(`<a href="${escapeHtml(safeUrl(item.twitterUrl))}" target="_blank" rel="noopener noreferrer" class="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">트위터(X)</a>`);
  if (safeUrl(item.otherUrl)) links.push(`<a href="${escapeHtml(safeUrl(item.otherUrl))}" target="_blank" rel="noopener noreferrer" class="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">기타 링크</a>`);

  const adminBtns = isAdmin
    ? `<div class="flex items-center gap-1">
         <button type="button" data-edit-id="${escapeHtml(item.id)}" class="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="수정"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
         <button type="button" data-delete-id="${escapeHtml(item.id)}" class="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500" title="삭제"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
       </div>`
    : '';

  return `
    <article class="bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
      <div class="flex items-start justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          ${badges.join('')}
          <span class="text-xs text-slate-400 font-mono">${escapeHtml(item.date)}</span>
        </div>
        ${adminBtns}
      </div>
      <h3 class="mt-2 text-base font-semibold">${highlightText(item.title, query)}</h3>
      ${item.content && item.content !== item.title ? `<p class="mt-1 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">${highlightText(item.content, query)}</p>` : ''}
      ${item.source ? `<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">출처: ${highlightText(item.source, query)}</p>` : ''}
      ${buildMediaHtml(item, activePlayer)}
      ${tsHtml}
      ${buildTagsHtml(item.tags)}
      ${links.length ? `<div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">${links.join('')}</div>` : ''}
    </article>`;
}

export function buildPhotoGridHtml(items) {
  return `<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${items.map((item) => {
    const imgUrl = safeUrl(item.imageUrl);
    return `
      <div class="bg-white dark:bg-slatecard border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
        <button type="button" data-lightbox-img="${escapeHtml(imgUrl)}" data-lightbox-caption="${escapeHtml(item.title)}" class="aspect-square w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" class="w-full h-full object-cover hover:scale-105 transition-transform" />` : `<div class="w-full h-full flex items-center justify-center text-xs text-slate-400">이미지 없음</div>`}
        </button>
        <div class="p-2.5">
          <p class="text-[11px] font-mono text-slate-400">${escapeHtml(item.date)}</p>
          <p class="text-xs font-medium truncate mt-0.5">${escapeHtml(item.title)}</p>
        </div>
      </div>`;
  }).join('')}</div>`;
}
