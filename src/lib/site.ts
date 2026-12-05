export const SITE_URL = 'https://www.tellyfilmy.com';
export const SITE_NAME = 'Telly Filmy';

export function withBrandTitle(raw: string | undefined): string {
  const cleaned = (raw || '')
    .replace(/\s*\|\s*Telly\s*Filmy\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return SITE_NAME;
  return `${cleaned} | ${SITE_NAME}`;
}

export function metaDescription(raw: string | undefined, fallback = '', max = 158): string {
  const source = (raw || fallback || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!source) return fallback;
  if (source.length <= max) return source;
  const cut = source.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim();
  return `${trimmed}…`;
}

/** Use an editor-supplied canonical only when it stays on this site. */
export function preferredCanonical(candidate: string | undefined, fallback: string): string {
  if (!candidate) return fallback;
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'tellyfilmy.com' || url.protocol !== 'https:') return fallback;
    url.protocol = 'https:';
    url.hostname = 'www.tellyfilmy.com';
    url.hash = '';
    url.search = '';
    url.pathname = url.pathname.replace(/\.html$/i, '');
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.slice(0, -1);
    }
    const normalized = url.toString().replace(/\/$/, '');
    return normalized || SITE_URL;
  } catch {
    return fallback;
  }
}

export function parsePostDate(value?: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}
