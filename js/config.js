export const DEFAULT_SUPABASE_URL = '';
export const DEFAULT_SUPABASE_KEY = 'sb_publishable_qSy414aLPNfk5UdwJorRbQ_4xomH3mu';

export const TOP_CATEGORIES = [
  '전체',
  '떡밥',
  '위버스 라이브',
  '자컨',
  '2인 틱톡',
  '사진',
  '에딧',
];

export const FORM_CATEGORIES = TOP_CATEGORIES.filter((c) => c !== '전체');

export const DDEOKBAB_SUB_CATEGORIES = [
  '전체',
  '공연/콘서트',
  '컨텐츠',
  '인터뷰',
  'X-멤버',
  '위버스댓글/DM',
  '위버스 라이브',
];

export const FORM_SUB_CATEGORIES = DDEOKBAB_SUB_CATEGORIES.filter((c) => c !== '전체');

export const PRIMARY_MEDIA_OPTIONS = [
  { key: 'auto', label: '자동' },
  { key: 'youtube', label: '유튜브' },
  { key: 'twitter', label: '트위터(X)' },
  { key: 'weverse', label: '위버스' },
  { key: 'image', label: '직접 이미지' },
  { key: 'none', label: '표시 안 함' },
];

export const QUICK_TAGS = ['#한림고', '#우뿌라', '#우뿌즈', '#2인라', '#3인라', '#자컨'];

export const STORAGE_KEYS = {
  theme: 'tyunbam_theme',
  dbConfig: 'tyunbam_db_config',
  dbAuth: 'tyunbam_db_auth',
  localItems: 'tyunbam_local_items',
  ogCache: 'tyunbam_weverse_og_cache_v2',
};

export const DEFAULT_ARCHIVE_DATA = [];

export function normalizeCategoryName(raw) {
  const s = String(raw || '').trim();
  const map = {
    weverse: '위버스 라이브',
    weverse_live: '위버스 라이브',
    live: '위버스 라이브',
    selfie: '사진',
    셀카: '사진',
    tiktok: '2인 틱톡',
    shorts: '2인 틱톡',
    edit: '에딧',
    twitter: '에딧',
  };
  return map[s.toLowerCase()] || map[s] || (FORM_CATEGORIES.includes(s) ? s : '떡밥');
}

export function normalizeLegacyItem(raw) {
  const categoryRaw = String(raw.category || '').trim();
  let category = normalizeCategoryName(categoryRaw);
  let subCategory = String(raw.subCategory || raw.sub_category || '').trim();

  if (['컨텐츠', '인터뷰', 'X-멤버', '위버스댓글/DM'].includes(categoryRaw)) {
    category = '떡밥';
    subCategory = categoryRaw;
  }

  return {
    id: String(raw.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    category,
    subCategory,
    liveType: String(raw.liveType || raw.live_type || (raw.member_count === 3 ? '3인' : '2인')),
    date: String(raw.date || new Date().toISOString().slice(0, 10)),
    title: String(raw.title || raw.challenge || '제목 없음'),
    challenge: String(raw.challenge || raw.title || ''),
    content: String(raw.content ?? ''),
    source: String(raw.source || ''),
    youtubeUrl: String(raw.youtubeUrl || raw.youtube_url || ''),
    weverseUrl: String(raw.weverseUrl || raw.weverse_url || ''),
    imageUrl: String(raw.imageUrl || raw.image_url || raw.thumbnailUrl || raw.thumbnail_url || ''),
    twitterUrl: String(raw.twitterUrl || raw.twitter_url || ''),
    otherUrl: String(raw.otherUrl || raw.other_url || ''),
    primaryMedia: String(raw.primaryMedia || raw.primary_media || 'auto'),
    timestamps: Array.isArray(raw.timestamps) ? raw.timestamps : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  };
}
