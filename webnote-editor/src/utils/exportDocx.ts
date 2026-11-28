import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  convertInchesToTwip,
} from 'docx';
import { DocumentBlock, InlineRun, NoteDocument, TextAlignment } from '../types/document';
import { parseHtmlToDocumentBlocks } from './documentParser';
import { sanitizeFilename } from './storage';

type DocxAlignment = (typeof AlignmentType)[keyof typeof AlignmentType];

function mapAlignment(align?: TextAlignment): DocxAlignment | undefined {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    case 'left':
      return AlignmentType.LEFT;
    default:
      return undefined;
  }
}

function stripHash(hex?: string): string | undefined {
  if (!hex) return undefined;
  return hex.replace(/^#/, '').toUpperCase();
}

function mapFontFamily(font?: string): string | undefined {
  if (!font) return undefined;
  const lower = font.toLowerCase();
  if (lower.includes('mono') || lower.includes('courier')) return 'Consolas';
  if (lower.includes('lora')) return 'Georgia';
  if (lower.includes('source serif')) return 'Georgia';
  if (lower.includes('jakarta')) return 'Calibri';
  return font;
}

function createTextRun(run: InlineRun, defaultSizeHalfPt?: number, defaultBold?: boolean, defaultColor?: string): TextRun {
  const size = run.fontSizePt ? Math.round(run.fontSizePt * 2) : defaultSizeHalfPt;
  const fill = stripHash(run.highlight);
  const color = stripHash(run.color) || defaultColor;

  return new TextRun({
    text: run.text,
    bold: run.bold || defaultBold || false,
    italics: run.italic || false,
    underline: run.underline ? { type: UnderlineType.SINGLE } : undefined,
    strike: run.strike || false,
    subScript: run.subscript || false,
    superScript: run.superscript || false,
    font: run.code ? 'Consolas' : mapFontFamily(run.fontFamily),
    size,
    color,
    shading: fill
      ? {
          type: ShadingType.CLEAR,
          color: 'auto',
          fill,
        }
      : run.code
        ? {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill: 'F1F5F9',
          }
        : undefined,
  });
}

function buildParagraphChildren(
  runs: InlineRun[],
  defaultSizeHalfPt?: number,
  defaultBold?: boolean,
  defaultColor?: string,
): (TextRun | ExternalHyperlink)[] {
  if (runs.length === 0) {
    return [new TextRun({ text: '' })];
  }

  const children: (TextRun | ExternalHyperlink)[] = [];
  for (const run of runs) {
    // Handle soft line breaks inside a run
    const segments = run.text.split('\n');
    segments.forEach((segment, idx) => {
      const segmentRun: InlineRun = { ...run, text: segment };
      const textRun = createTextRun(segmentRun, defaultSizeHalfPt, defaultBold, defaultColor);
      if (run.link && segment.length > 0) {
        children.push(
          new ExternalHyperlink({
            link: run.link,
            children: [textRun],
          }),
        );
      } else {
        children.push(textRun);
      }
      if (idx < segments.length - 1) {
        children.push(new TextRun({ break: 1 }));
      }
    });
  }
  return children;
}

function blockToDocxElement(block: DocumentBlock): Paragraph | Table | (Paragraph | Table)[] {
  switch (block.type) {
    case 'heading': {
      const headingMap = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
      } as const;
      const sizeMap = { 1: 40, 2: 30, 3: 24 } as const;
      return new Paragraph({
        heading: headingMap[block.level],
        alignment: mapAlignment(block.align),
        spacing: { before: 220, after: 120 },
        children: buildParagraphChildren(block.runs, sizeMap[block.level], true, '0F172A'),
      });
    }

    case 'paragraph': {
      const lineSpacing = block.lineHeight ? Math.round(block.lineHeight * 240) : 276;
      return new Paragraph({
        alignment: mapAlignment(block.align),
        spacing: { after: 140, line: lineSpacing },
        children: buildParagraphChildren(block.runs, 22, false, '1E293B'),
      });
    }

    case 'blockquote': {
      return new Paragraph({
        alignment: mapAlignment(block.align),
        indent: { left: convertInchesToTwip(0.35), right: convertInchesToTwip(0.2) },
        spacing: { before: 120, after: 140, line: 276 },
        shading: {
          type: ShadingType.CLEAR,
          color: 'auto',
          fill: 'F8FAFC',
        },
        border: {
          left: { style: BorderStyle.SINGLE, size: 12, color: 'CBD5E1', space: 8 },
        },
        children: buildParagraphChildren(
          block.runs.map((r) => ({ ...r, italic: r.italic ?? true })),
          22,
          false,
          '475569',
        ),
      });
    }

    case 'codeBlock': {
      const lines = (block.text || '').split('\n');
      return new Paragraph({
        spacing: { before: 120, after: 140, line: 260 },
        shading: {
          type: ShadingType.CLEAR,
          color: 'auto',
          fill: 'F8FAFC',
        },
        border: {
          top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 6 },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 6 },
          left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 6 },
          right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 6 },
        },
        children: lines.flatMap((line, idx) => {
          const run = new TextRun({
            text: line,
            font: 'Consolas',
            size: 20,
            color: '0F172A',
          });
          return idx < lines.length - 1 ? [run, new TextRun({ break: 1 })] : [run];
        }),
      });
    }

    case 'bulletList': {
      return block.items.map(
        (itemRuns) =>
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 80, line: 276 },
            children: buildParagraphChildren(itemRuns, 22, false, '1E293B'),
          }),
      );
    }

    case 'orderedList': {
      return block.items.map(
        (itemRuns) =>
          new Paragraph({
            numbering: { reference: 'folio-ordered-list', level: 0 },
            spacing: { after: 80, line: 276 },
            children: buildParagraphChildren(itemRuns, 22, false, '1E293B'),
          }),
      );
    }

    case 'horizontalRule': {
      return new Paragraph({
        spacing: { before: 160, after: 160 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 1 },
        },
        children: [],
      });
    }

    case 'table': {
      if (block.rows.length === 0) {
        return new Paragraph({ children: [] });
      }
      const colCount = Math.max(...block.rows.map((r) => r.cells.length), 1);
      const colWidthPct = Math.floor(100 / colCount);

      return new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: block.rows.map(
          (row) =>
            new TableRow({
              tableHeader: row.cells.every((c) => c.isHeader),
              children: row.cells.map(
                (cell) =>
                  new TableCell({
                    width: { size: colWidthPct, type: WidthType.PERCENTAGE },
                    shading: cell.isHeader
                      ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC' }
                      : undefined,
                    margins: {
                      top: convertInchesToTwip(0.08),
                      bottom: convertInchesToTwip(0.08),
                      left: convertInchesToTwip(0.11),
                      right: convertInchesToTwip(0.11),
                    },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    },
                    children: [
                      new Paragraph({
                        alignment: mapAlignment(cell.align),
                        spacing: { after: 0, line: 250 },
                        children: buildParagraphChildren(
                          cell.runs,
                          20,
                          cell.isHeader,
                          cell.isHeader ? '0F172A' : '1E293B',
                        ),
                      }),
                    ],
                  }),
              ),
            }),
        ),
      });
    }
  }
}

export function buildDocxDocument(doc: NoteDocument): Document {
  const blocks = parseHtmlToDocumentBlocks(doc.content);
  const children: (Paragraph | Table)[] = [];

  for (const block of blocks) {
    const converted = blockToDocxElement(block);
    if (Array.isArray(converted)) {
      children.push(...converted);
    } else {
      children.push(converted);
    }
  }

  const pageDimensions =
    doc.pageSize === 'a4'
      ? { width: 11906, height: 16838 }
      : { width: 12240, height: 15840 };

  return new Document({
    title: doc.title || 'Untitled Document',
    creator: 'Folio',
    numbering: {
      config: [
        {
          reference: 'folio-ordered-list',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(0.45), hanging: convertInchesToTwip(0.22) },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: pageDimensions,
            margin: {
              top: convertInchesToTwip(0.9),
              bottom: convertInchesToTwip(0.9),
              left: convertInchesToTwip(1.0),
              right: convertInchesToTwip(1.0),
            },
          },
        },
        children,
      },
    ],
  });
}

export async function generateDocxBlob(doc: NoteDocument): Promise<Blob> {
  const docxDoc = buildDocxDocument(doc);
  return Packer.toBlob(docxDoc);
}

export async function generateDocxBuffer(doc: NoteDocument): Promise<Uint8Array> {
  const docxDoc = buildDocxDocument(doc);
  return Packer.toBuffer(docxDoc);
}

export async function downloadDocx(doc: NoteDocument): Promise<void> {
  const blob = await generateDocxBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeFilename(doc.title, 'docx');
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
