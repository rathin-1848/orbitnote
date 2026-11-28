import { DocumentStats } from '../types/document';

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp|mdash|ndash|hellip);/gi, (match) => {
      return ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number(code);
      return Number.isFinite(num) ? String.fromCharCode(num) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const num = parseInt(hex, 16);
      return Number.isFinite(num) ? String.fromCharCode(num) : '';
    });
}

export function extractPlainTextFromHtml(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|h4|h5|h6|li|blockquote|pre|tr|div)>/gi, '\n');
  const stripped = withBreaks.replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(stripped)
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function computeDocumentStats(html: string): DocumentStats {
  const plainText = extractPlainTextFromHtml(html);
  if (!plainText) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      paragraphs: 0,
      readingTimeMinutes: 0,
      estimatedPages: 1,
    };
  }

  const normalizedForWords = plainText.replace(/\s+/g, ' ').trim();
  const words = normalizedForWords ? normalizedForWords.split(' ').filter(Boolean).length : 0;
  const characters = plainText.replace(/\n/g, '').length;
  const charactersNoSpaces = plainText.replace(/\s+/g, '').length;
  const paragraphs = plainText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean).length;

  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 225));
  const estimatedPages = Math.max(1, Math.ceil(words / 420));

  return {
    words,
    characters,
    charactersNoSpaces,
    paragraphs,
    readingTimeMinutes,
    estimatedPages,
  };
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSeconds < 10) return 'Just now';
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function extractSnippet(
  html: string,
  maxLength: number = 78,
  titleToStrip?: string,
): string {
  let plain = extractPlainTextFromHtml(html).replace(/\s+/g, ' ').trim();
  if (!plain) return 'Empty document';

  if (titleToStrip) {
    const cleanTitle = titleToStrip.trim();
    if (
      cleanTitle &&
      plain.toLowerCase().startsWith(cleanTitle.toLowerCase()) &&
      plain.length > cleanTitle.length
    ) {
      const remainder = plain.slice(cleanTitle.length).replace(/^[\s\-–—:·]+/, '').trim();
      if (remainder) {
        plain = remainder;
      }
    }
  }

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}
