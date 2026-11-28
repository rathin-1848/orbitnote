import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDocumentStats, extractPlainTextFromHtml, extractSnippet } from './stats';
import {
  createBlankDocument,
  duplicateNoteDocument,
  filterDocuments,
  loadActiveDocumentId,
  loadDocuments,
  sanitizeFilename,
  saveActiveDocumentId,
  saveDocuments,
  StorageLike,
} from './storage';
import { normalizeCssColor, parseHtmlToDocumentBlocks } from './documentParser';
import { generateDocxBuffer } from './exportDocx';
import { generatePdfBytes } from './exportPdf';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('stats: extractPlainTextFromHtml and computeDocumentStats calculate accurate counts', () => {
  const html = '<h1>Hello World</h1><p>This is a <strong>rich</strong> document &amp; test.</p>';
  const plain = extractPlainTextFromHtml(html);
  assert.equal(plain, 'Hello World\nThis is a rich document & test.');

  const stats = computeDocumentStats(html);
  assert.equal(stats.words, 9);
  assert.equal(stats.paragraphs, 2);
  assert.equal(stats.readingTimeMinutes, 1);
  assert.equal(stats.estimatedPages, 1);

  const emptyStats = computeDocumentStats('<p></p>');
  assert.equal(emptyStats.words, 0);
  assert.equal(emptyStats.characters, 0);
});

test('stats: extractSnippet truncates cleanly with ellipsis and strips duplicate title', () => {
  const longHtml = `<p>${'Word '.repeat(30)}</p>`;
  const snippet = extractSnippet(longHtml, 25);
  assert.equal(snippet.length <= 25, true);
  assert.equal(snippet.endsWith('…'), true);

  const titledHtml = '<h1>Project Brief</h1><p>Welcome to the workspace.</p>';
  assert.equal(extractSnippet(titledHtml, 60, 'Project Brief'), 'Welcome to the workspace.');
});

test('storage: loadDocuments initializes with a single blank document (no demo content) and persists updates', () => {
  const mem = createMemoryStorage();
  const initial = loadDocuments(mem);
  assert.equal(initial.length, 1);
  assert.equal(initial[0].title, 'Untitled Document');
  assert.equal(initial[0].content, '<p></p>');

  const added = createBlankDocument('Meeting Notes', 'a4', 1000);
  const updated = [added, ...initial];
  assert.equal(saveDocuments(updated, mem), true);
  saveActiveDocumentId(added.id, mem);

  const reloaded = loadDocuments(mem);
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded[0].title, 'Meeting Notes');
  assert.equal(reloaded[0].pageSize, 'a4');
  assert.equal(loadActiveDocumentId(reloaded, mem), added.id);
});

test('storage: duplicate, filterDocuments, and sanitizeFilename behave safely', () => {
  const doc1 = {
    ...createBlankDocument('Alpha Draft', 'letter', 5000),
    content: '<p>Milestone schedule and deliverables.</p>',
  };
  const doc2 = {
    ...createBlankDocument('Beta Notes', 'letter', 5500),
    content: '<p>General discussion points.</p>',
  };
  const copy = duplicateNoteDocument(doc1, 6000);
  assert.notEqual(copy.id, doc1.id);
  assert.equal(copy.title.endsWith('(Copy)'), true);

  const filtered = filterDocuments([doc1, doc2], 'milestone');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, doc1.id);

  assert.equal(sanitizeFilename('Q4: Launch / Plan?', 'docx'), 'Q4-Launch-Plan.docx');
  assert.equal(sanitizeFilename('', 'pdf'), 'Untitled-Document.pdf');
});

test('parser: normalizeCssColor converts rgb and short hex to 6-char hex', () => {
  assert.equal(normalizeCssColor('rgb(37, 99, 235)'), '#2563EB');
  assert.equal(normalizeCssColor('#abc'), '#AABBCC');
  assert.equal(normalizeCssColor('#0f172a'), '#0F172A');
});

test('parser: parseHtmlToDocumentBlocks preserves headings, marks, lists, and tables', () => {
  const html = `
    <h1 style="text-align: center;">Report Title</h1>
    <p>Normal <span style="color: rgb(220, 38, 38); font-size: 14pt;"><strong>Red Bold</strong></span> <mark data-color="#FEF08A">Hi</mark></p>
    <ul><li><p>Item One</p></li><li><p>Item Two</p></li></ul>
    <table><tbody><tr><th><p>Col A</p></th><th><p>Col B</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>
  `;
  const blocks = parseHtmlToDocumentBlocks(html);
  assert.equal(blocks[0].type, 'heading');
  if (blocks[0].type === 'heading') {
    assert.equal(blocks[0].level, 1);
    assert.equal(blocks[0].align, 'center');
  }

  assert.equal(blocks[1].type, 'paragraph');
  if (blocks[1].type === 'paragraph') {
    const redRun = blocks[1].runs.find((r) => r.text === 'Red Bold');
    assert.ok(redRun);
    assert.equal(redRun.bold, true);
    assert.equal(redRun.color, '#DC2626');
    assert.equal(redRun.fontSizePt, 14);

    const hiRun = blocks[1].runs.find((r) => r.text === 'Hi');
    assert.ok(hiRun);
    assert.equal(hiRun.highlight, '#FEF08A');
  }

  assert.equal(blocks[2].type, 'bulletList');
  assert.equal(blocks[3].type, 'table');
  if (blocks[3].type === 'table') {
    assert.equal(blocks[3].rows.length, 2);
    assert.equal(blocks[3].rows[0].cells[0].isHeader, true);
    assert.equal(blocks[3].rows[1].cells[1].runs[0].text, '2');
  }
});

test('exportDocx: generates valid OpenXML ZIP archive bytes', async () => {
  const doc = {
    ...createBlankDocument('Export Test', 'letter', 10000),
    content:
      '<h1>Summary</h1><p>Body with <strong>bold</strong> and <em>italic</em>.</p><ul><li><p>Point A</p></li></ul><table><tbody><tr><th><p>Key</p></th><th><p>Val</p></th></tr><tr><td><p>A</p></td><td><p>1</p></td></tr></tbody></table>',
  };
  const bytes = await generateDocxBuffer(doc);
  assert.ok(bytes.byteLength > 1500);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
});

test('exportPdf: generates valid multi-page PDF bytes with header signature', () => {
  const longDoc = {
    ...createBlankDocument('Long Export Test', 'letter', 10000),
    content: Array.from(
      { length: 45 },
      (_, i) => `<p>Paragraph ${i + 1}: Detailed offline test prose for multi-page PDF pagination verification.</p>`,
    ).join(''),
  };
  const bytes = generatePdfBytes(longDoc);
  assert.ok(bytes.byteLength > 2000);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
});
