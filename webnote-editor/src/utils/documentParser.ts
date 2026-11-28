import { DocumentBlock, InlineRun, TextAlignment } from '../types/document';
import { decodeHtmlEntities } from './stats';

interface HtmlElementNode {
  kind: 'element';
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
}

interface HtmlTextNode {
  kind: 'text';
  text: string;
}

type HtmlNode = HtmlElementNode | HtmlTextNode;

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col']);

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

function parseStyleString(style: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!style) return result;
  for (const part of style.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (prop && val) {
      result[prop] = val;
    }
  }
  return result;
}

export function normalizeCssColor(rawColor: string | undefined): string | undefined {
  if (!rawColor) return undefined;
  const trimmed = rawColor.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return undefined;
}

function parseFontSizePt(rawSize: string | undefined): number | undefined {
  if (!rawSize) return undefined;
  const ptMatch = rawSize.match(/^([\d.]+)\s*pt$/i);
  if (ptMatch) return Number(ptMatch[1]);
  const pxMatch = rawSize.match(/^([\d.]+)\s*px$/i);
  if (pxMatch) return Math.round(Number(pxMatch[1]) * 0.75 * 10) / 10;
  return undefined;
}

function parseAlignment(styleMap: Record<string, string>, attrs: Record<string, string>): TextAlignment | undefined {
  const candidate = (styleMap['text-align'] || attrs['align'] || '').toLowerCase();
  if (candidate === 'left' || candidate === 'center' || candidate === 'right' || candidate === 'justify') {
    return candidate;
  }
  return undefined;
}

function parseHtmlTree(html: string): HtmlElementNode {
  const root: HtmlElementNode = { kind: 'element', tag: 'root', attrs: {}, children: [] };
  const stack: HtmlElementNode[] = [root];

  const tokenRegex = /(<\/?[a-zA-Z0-9]+(?:\s+[^<>]*)?\/?>)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const rawText = html.slice(lastIndex, match.index);
      const decoded = decodeHtmlEntities(rawText);
      if (decoded.length > 0) {
        stack[stack.length - 1].children.push({ kind: 'text', text: decoded });
      }
    }

    const token = match[1];
    lastIndex = tokenRegex.lastIndex;

    if (token.startsWith('</')) {
      const closeTag = token.slice(2, -1).trim().toLowerCase();
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === closeTag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const selfClosing = token.endsWith('/>');
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const spaceIdx = inner.search(/\s/);
      const tag = (spaceIdx === -1 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
      const attrString = spaceIdx === -1 ? '' : inner.slice(spaceIdx + 1);
      const node: HtmlElementNode = {
        kind: 'element',
        tag,
        attrs: parseAttributes(attrString),
        children: [],
      };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing && !VOID_TAGS.has(tag)) {
        stack.push(node);
      }
    }
  }

  if (lastIndex < html.length) {
    const rawText = html.slice(lastIndex);
    const decoded = decodeHtmlEntities(rawText);
    if (decoded.length > 0) {
      stack[stack.length - 1].children.push({ kind: 'text', text: decoded });
    }
  }

  return root;
}

type InlineStyleContext = Omit<InlineRun, 'text'>;

function extractInlineRuns(nodes: HtmlNode[], inherited: InlineStyleContext = {}): InlineRun[] {
  const runs: InlineRun[] = [];

  for (const node of nodes) {
    if (node.kind === 'text') {
      if (node.text.length > 0) {
        runs.push({ ...inherited, text: node.text });
      }
      continue;
    }

    if (node.tag === 'br') {
      runs.push({ ...inherited, text: '\n' });
      continue;
    }

    const nextStyle: InlineStyleContext = { ...inherited };
    const styleMap = parseStyleString(node.attrs.style);

    switch (node.tag) {
      case 'strong':
      case 'b':
        nextStyle.bold = true;
        break;
      case 'em':
      case 'i':
        nextStyle.italic = true;
        break;
      case 'u':
        nextStyle.underline = true;
        break;
      case 's':
      case 'strike':
      case 'del':
        nextStyle.strike = true;
        break;
      case 'code':
        nextStyle.code = true;
        break;
      case 'sub':
        nextStyle.subscript = true;
        break;
      case 'sup':
        nextStyle.superscript = true;
        break;
      case 'a':
        if (node.attrs.href) nextStyle.link = node.attrs.href;
        nextStyle.underline = true;
        if (!nextStyle.color) nextStyle.color = '#1D4ED8';
        break;
      case 'mark': {
        const bg = normalizeCssColor(node.attrs['data-color'] || styleMap['background-color']);
        nextStyle.highlight = bg || '#FEF08A';
        break;
      }
    }

    if (styleMap['color']) {
      const normalized = normalizeCssColor(styleMap['color']);
      if (normalized) nextStyle.color = normalized;
    }
    if (styleMap['background-color']) {
      const normalizedBg = normalizeCssColor(styleMap['background-color']);
      if (normalizedBg) nextStyle.highlight = normalizedBg;
    }
    if (styleMap['font-family']) {
      nextStyle.fontFamily = styleMap['font-family'].replace(/['"]/g, '').split(',')[0].trim();
    }
    if (styleMap['font-size']) {
      const pt = parseFontSizePt(styleMap['font-size']);
      if (pt) nextStyle.fontSizePt = pt;
    }
    if (styleMap['font-weight'] === 'bold' || Number(styleMap['font-weight']) >= 600) {
      nextStyle.bold = true;
    }
    if (styleMap['font-style'] === 'italic') {
      nextStyle.italic = true;
    }
    if (styleMap['text-decoration']?.includes('underline')) {
      nextStyle.underline = true;
    }
    if (styleMap['text-decoration']?.includes('line-through')) {
      nextStyle.strike = true;
    }

    runs.push(...extractInlineRuns(node.children, nextStyle));
  }

  return runs;
}

function getPlainTextFromNodes(nodes: HtmlNode[]): string {
  return nodes
    .map((n) => {
      if (n.kind === 'text') return n.text;
      if (n.tag === 'br') return '\n';
      return getPlainTextFromNodes(n.children);
    })
    .join('');
}

function extractListItems(listNode: HtmlElementNode): InlineRun[][] {
  const items: InlineRun[][] = [];
  for (const child of listNode.children) {
    if (child.kind === 'element' && child.tag === 'li') {
      const runs = extractInlineRuns(child.children);
      items.push(runs.length > 0 ? runs : [{ text: '' }]);
    }
  }
  return items;
}

function extractTableBlock(tableNode: HtmlElementNode): DocumentBlock {
  const rows: {
    cells: { isHeader: boolean; align?: TextAlignment; runs: InlineRun[] }[];
  }[] = [];

  const collectRows = (el: HtmlElementNode) => {
    for (const child of el.children) {
      if (child.kind !== 'element') continue;
      if (child.tag === 'tr') {
        const cells: { isHeader: boolean; align?: TextAlignment; runs: InlineRun[] }[] = [];
        for (const cellNode of child.children) {
          if (cellNode.kind === 'element' && (cellNode.tag === 'td' || cellNode.tag === 'th')) {
            const styleMap = parseStyleString(cellNode.attrs.style);
            let align = parseAlignment(styleMap, cellNode.attrs);
            if (!align && cellNode.children.length > 0) {
              const firstEl = cellNode.children.find((c): c is HtmlElementNode => c.kind === 'element');
              if (firstEl) {
                align = parseAlignment(parseStyleString(firstEl.attrs.style), firstEl.attrs);
              }
            }
            const runs = extractInlineRuns(cellNode.children);
            cells.push({
              isHeader: cellNode.tag === 'th',
              align,
              runs: runs.length > 0 ? runs : [{ text: '' }],
            });
          }
        }
        if (cells.length > 0) {
          rows.push({ cells });
        }
      } else if (child.tag === 'thead' || child.tag === 'tbody' || child.tag === 'tfoot') {
        collectRows(child);
      }
    }
  };

  collectRows(tableNode);
  return { type: 'table', rows };
}

export function parseHtmlToDocumentBlocks(html: string): DocumentBlock[] {
  if (!html || !html.trim()) {
    return [{ type: 'paragraph', runs: [] }];
  }

  const root = parseHtmlTree(html);
  const blocks: DocumentBlock[] = [];

  for (const child of root.children) {
    if (child.kind === 'text') {
      const text = child.text.trim();
      if (text) {
        blocks.push({ type: 'paragraph', runs: [{ text }] });
      }
      continue;
    }

    const styleMap = parseStyleString(child.attrs.style);
    const align = parseAlignment(styleMap, child.attrs);

    switch (child.tag) {
      case 'h1':
      case 'h2':
      case 'h3': {
        const level = Number(child.tag[1]) as 1 | 2 | 3;
        blocks.push({
          type: 'heading',
          level,
          align,
          runs: extractInlineRuns(child.children),
        });
        break;
      }
      case 'p':
      case 'div': {
        const lineHeightVal = styleMap['line-height'] ? Number(styleMap['line-height']) : undefined;
        blocks.push({
          type: 'paragraph',
          align,
          lineHeight: Number.isFinite(lineHeightVal) ? lineHeightVal : undefined,
          runs: extractInlineRuns(child.children),
        });
        break;
      }
      case 'blockquote': {
        blocks.push({
          type: 'blockquote',
          align,
          runs: extractInlineRuns(child.children),
        });
        break;
      }
      case 'pre': {
        blocks.push({
          type: 'codeBlock',
          text: getPlainTextFromNodes(child.children),
        });
        break;
      }
      case 'ul': {
        blocks.push({
          type: 'bulletList',
          items: extractListItems(child),
        });
        break;
      }
      case 'ol': {
        blocks.push({
          type: 'orderedList',
          items: extractListItems(child),
        });
        break;
      }
      case 'hr': {
        blocks.push({ type: 'horizontalRule' });
        break;
      }
      case 'table': {
        blocks.push(extractTableBlock(child));
        break;
      }
      default: {
        const runs = extractInlineRuns([child]);
        if (runs.length > 0) {
          blocks.push({ type: 'paragraph', align, runs });
        }
        break;
      }
    }
  }

  return blocks.length > 0 ? blocks : [{ type: 'paragraph', runs: [] }];
}
