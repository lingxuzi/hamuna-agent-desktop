// pinyin-pro ships ~160KB minified of pronunciation tables and is only needed
// to romanize a Chinese space name in the create dialog, so it stays out of the
// Space page chunk and is fetched on first non-ASCII input.
type PinyinFn = typeof import('pinyin-pro').pinyin;

let pinyinPromise: Promise<PinyinFn> | null = null;
function loadPinyin(): Promise<PinyinFn> {
  pinyinPromise ??= import('pinyin-pro').then((m) => m.pinyin);
  return pinyinPromise;
}

const SPACE_SLUG_MAX_LENGTH = 48;
// Pure ASCII already romanizes to itself — skip downloading pinyin-pro until a
// non-ASCII character shows up (e.g. a Chinese space name).
const NEEDS_ROMANIZATION = /[^ -~]/;

function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SPACE_SLUG_MAX_LENGTH)
    .replace(/^-+|-+$/g, '');
  return slug || 'space';
}

export async function spaceSlugCandidate(value: string): Promise<string> {
  const trimmed = value.trim();
  if (!NEEDS_ROMANIZATION.test(trimmed)) return slugify(trimmed);
  const pinyin = await loadPinyin();
  return slugify(pinyin(trimmed, {
    toneType: 'none',
    separator: '-',
    nonZh: 'consecutive',
    v: 'u',
    traditional: true,
  }));
}
