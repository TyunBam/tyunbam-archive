import { STORAGE_KEYS } from './config.js';

export function safeUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

export function extractYouTubeId(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  const m = s.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : '';
}

export function parseTimestampToSeconds(ts) {
  const parts = String(ts || '').trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return parts[0] || 0;
}

export function extractTweetId(url) {
  const s = String(url || '').trim();
  const m = s.match(/(?:twitter\.com|x\.com)\/[^/]+\/status\/(\d+)/i);
  return m ? m[1] : '';
}

export function isGenericWeverseLogoUrl(url) {
  const s = String(url || '').toLowerCase();
  if (!s) return true;
  return (
    s.includes('wev_web_fe') ||
    s.includes('favicon') ||
    s.includes('logo') ||
    s.includes('og_image') ||
    s.startsWith('data:image')
  );
}

function loadOgCache() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ogCache) || '{}');
  } catch {
    return {};
  }
}

function saveOgCache(cache) {
  try {
    localStorage.setItem(STORAGE_KEYS.ogCache, JSON.stringify(cache));
  } catch {}
}

export async function fetchWeverseThumbnail(weverseUrl) {
  const url = safeUrl(weverseUrl);
  if (!url) return '';
  const cache = loadOgCache();
  if (cache[url]) return cache[url];

  // 1) allorigins HTML og:image
  try {
    const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`);
    if (res.ok) {
      const html = await res.text();
      const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
      if (m && m[1] && !isGenericWeverseLogoUrl(m[1])) {
        cache[url] = m[1];
        saveOgCache(cache);
        return m[1];
      }
    }
  } catch {}

  // 2) Microlink standard
  try {
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
    if (res.ok) {
      const json = await res.json();
      const img = json?.data?.image;
      if (img?.url && !isGenericWeverseLogoUrl(img.url) && (!img.width || img.width > 300)) {
        cache[url] = img.url;
        saveOgCache(cache);
        return img.url;
      }
    }
  } catch {}

  return '';
}

let twitterScriptPromise = null;

export function ensureTwitterWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  if (twitterScriptPromise) return twitterScriptPromise;
  twitterScriptPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://platform.twitter.com/widgets.js';
    s.async = true;
    s.onload = () => resolve(window.twttr || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return twitterScriptPromise;
}

export async function renderTweetEmbed(container, tweetId, theme = 'light') {
  const tw = await ensureTwitterWidgets();
  if (!tw?.widgets || !container) return false;
  container.innerHTML = '';
  try {
    await tw.widgets.createTweet(tweetId, container, {
      theme,
      dnt: true,
      align: 'center',
    });
    return true;
  } catch {
    return false;
  }
}

export function resolvePrimaryMedia(item) {
  const pref = item.primaryMedia || 'auto';
  const ytId = extractYouTubeId(item.youtubeUrl);
  const tweetId = extractTweetId(item.twitterUrl);
  const imgUrl = !isGenericWeverseLogoUrl(item.imageUrl) ? safeUrl(item.imageUrl) : '';
  const wvUrl = safeUrl(item.weverseUrl);

  if (pref === 'none') return 'none';
  if (pref === 'youtube' && ytId) return 'youtube';
  if (pref === 'twitter' && tweetId) return 'twitter';
  if (pref === 'image' && imgUrl) return 'image';
  if (pref === 'weverse' && (imgUrl || wvUrl)) return 'weverse';

  if (item.category === '에딧' && tweetId) return 'twitter';
  if (item.category === '사진' && imgUrl) return 'image';
  if (ytId) return 'youtube';
  if (tweetId) return 'twitter';
  if (imgUrl) return 'image';
  if (wvUrl) return 'weverse';
  return 'none';
}
