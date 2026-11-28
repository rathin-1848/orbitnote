import { jsPDF } from 'jspdf';
import { DocumentBlock, InlineRun, NoteDocument, TextAlignment } from '../types/document';
import { parseHtmlToDocumentBlocks } from './documentParser';
import { sanitizeFilename } from './storage';

interface StyledWordToken {
  text: string;
  isSpace: boolean;
  isNewline: boolean;
  fontName: 'helvetica' | 'times' | 'courier';
  fontStyle: 'normal' | 'bold' | 'italic' | 'bolditalic';
  fontSize: number;
  colorHex: string;
  highlightHex?: string;
  underline: boolean;
  strike: boolean;
  subscript: boolean;
  superscript: boolean;
  width: number;
}

function mapPdfFont(fontFamily?: string, isCode?: boolean): 'helvetica' | 'times' | 'courier' {
  if (isCode) return 'courier';
  if (!fontFamily) return 'times';
  const lower = fontFamily.toLowerCase();
  if (lower.includes('mono') || lower.includes('courier')) return 'courier';
  if (lower.includes('jakarta') || lower.includes('sans') || lower.includes('arial')) return 'helvetica';
  return 'times';
}

function getFontStyle(bold?: boolean, italic?: boolean): 'normal' | 'bold' | 'italic' | 'bolditalic' {
  if (bold && italic) return 'bolditalic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'normal';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [30, 41, 59];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 30,
    Number.isFinite(g) ? g : 41,
    Number.isFinite(b) ? b : 59,
  ];
}

function tokenizeRuns(
  pdf: jsPDF,
  runs: InlineRun[],
  defaultFont: 'helvetica' | 'times' | 'courier',
  defaultSize: number,
  defaultBold: boolean,
  defaultColor: string,
): StyledWordToken[] {
  const tokens: StyledWordToken[] = [];

  for (const run of runs) {
    const fontName = run.fontFamily || run.code ? mapPdfFont(run.fontFamily, run.code) : defaultFont;
    const fontStyle = getFontStyle(run.bold || defaultBold, run.italic);
    const fontSize = run.fontSizePt || defaultSize;
    const effectiveSize = run.subscript || run.superscript ? Math.max(7, fontSize * 0.72) : fontSize;
    const colorHex = run.color || defaultColor;
    const highlightHex = run.highlight || (run.code ? '#F1F5F9' : undefined);

    pdf.setFont(fontName, fontStyle);
    pdf.setFontSize(effectiveSize);

    // Split preserving newlines and spaces
    const parts = run.text.split(/(\n|[ \t]+)/);
    for (const part of parts) {
      if (!part) continue;
      if (part === '\n') {
        tokens.push({
          text: '',
          isSpace: false,
          isNewline: true,
          fontName,
          fontStyle,
          fontSize: effectiveSize,
          colorHex,
          highlightHex,
          underline: Boolean(run.underline),
          strike: Boolean(run.strike),
          subscript: Boolean(run.subscript),
          superscript: Boolean(run.superscript),
          width: 0,
        });
        continue;
      }

      const isSpace = /^[ \t]+$/.test(part);
      const normalized = isSpace ? ' ' : part;
      const width = pdf.getTextWidth(normalized);

      tokens.push({
        text: normalized,
        isSpace,
        isNewline: false,
        fontName,
        fontStyle,
        fontSize: effectiveSize,
        colorHex,
        highlightHex,
        underline: Boolean(run.underline),
        strike: Boolean(run.strike),
        subscript: Boolean(run.subscript),
        superscript: Boolean(run.superscript),
        width,
      });
    }
  }

  return tokens;
}

function wrapTokensIntoLines(tokens: StyledWordToken[], maxWidth: number): StyledWordToken[][] {
  const lines: StyledWordToken[][] = [];
  let currentLine: StyledWordToken[] = [];
  let currentWidth = 0;

  for (const token of tokens) {
    if (token.isNewline) {
      lines.push(currentLine);
      currentLine = [];
      currentWidth = 0;
      continue;
    }

    if (token.isSpace && currentLine.length === 0) {
      continue;
    }

    if (currentWidth + token.width > maxWidth && currentLine.length > 0 && !token.isSpace) {
      // Trim trailing space on wrapped line
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [token];
      currentWidth = token.width;
    } else {
      currentLine.push(token);
      currentWidth += token.width;
    }
  }

  if (currentLine.length > 0 || lines.length === 0) {
    while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
      currentLine.pop();
    }
    lines.push(currentLine);
  }

  return lines;
}

function drawTokenLine(
  pdf: jsPDF,
  line: StyledWordToken[],
  xStart: number,
  yBaseline: number,
  maxWidth: number,
  align: TextAlignment = 'left',
): void {
  const lineWidth = line.reduce((sum, tok) => sum + tok.width, 0);
  let cursorX = xStart;

  if (align === 'center') {
    cursorX = xStart + Math.max(0, (maxWidth - lineWidth) / 2);
  } else if (align === 'right') {
    cursorX = xStart + Math.max(0, maxWidth - lineWidth);
  }

  for (const tok of line) {
    if (!tok.text) continue;
    pdf.setFont(tok.fontName, tok.fontStyle);
    pdf.setFontSize(tok.fontSize);

    const yOffset = tok.superscript ? -tok.fontSize * 0.28 : tok.subscript ? tok.fontSize * 0.2 : 0;
    const drawY = yBaseline + yOffset;

    if (tok.highlightHex) {
      const [hr, hg, hb] = hexToRgb(tok.highlightHex);
      pdf.setFillColor(hr, hg, hb);
      pdf.rect(cursorX, drawY - tok.fontSize * 0.82, tok.width, tok.fontSize * 1.08, 'F');
    }

    const [r, g, b] = hexToRgb(tok.colorHex);
    pdf.setTextColor(r, g, b);
    pdf.text(tok.text, cursorX, drawY);

    if (tok.underline && !tok.isSpace) {
      pdf.setDrawColor(r, g, b);
      pdf.setLineWidth(0.6);
      pdf.line(cursorX, drawY + 1.8, cursorX + tok.width, drawY + 1.8);
    }

    if (tok.strike && !tok.isSpace) {
      pdf.setDrawColor(r, g, b);
      pdf.setLineWidth(0.6);
      pdf.line(cursorX, drawY - tok.fontSize * 0.3, cursorX + tok.width, drawY - tok.fontSize * 0.3);
    }

    cursorX += tok.width;
  }
}

export function buildPdfDocument(doc: NoteDocument): jsPDF {
  const isA4 = doc.pageSize === 'a4';
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: isA4 ? 'a4' : 'letter',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 56;
  const marginTop = 58;
  const marginBottom = 56;
  const contentWidth = pageWidth - marginX * 2;

  let cursorY = marginTop;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > pageHeight - marginBottom) {
      pdf.addPage();
      cursorY = marginTop;
    }
  };

  const renderLinesBlock = (
    runs: InlineRun[],
    options: {
      font?: 'helvetica' | 'times' | 'courier';
      fontSize: number;
      bold?: boolean;
      color: string;
      lineHeightMultiplier: number;
      align?: TextAlignment;
      indentLeft?: number;
      spaceBefore?: number;
      spaceAfter?: number;
      prefix?: string;
      backgroundFill?: string;
      leftBarColor?: string;
    },
  ) => {
    cursorY += options.spaceBefore ?? 0;
    const indent = options.indentLeft ?? 0;
    const usableWidth = contentWidth - indent;
    const tokens = tokenizeRuns(
      pdf,
      runs,
      options.font ?? 'times',
      options.fontSize,
      Boolean(options.bold),
      options.color,
    );
    const lines = wrapTokensIntoLines(tokens, usableWidth);
    const lineHeight = options.fontSize * options.lineHeightMultiplier;

    if (options.backgroundFill && lines.length > 0) {
      const totalH = lines.length * lineHeight + 12;
      ensureSpace(totalH);
      const [br, bg, bb] = hexToRgb(options.backgroundFill);
      pdf.setFillColor(br, bg, bb);
      pdf.rect(marginX + indent - 8, cursorY - options.fontSize * 0.85 - 4, usableWidth + 16, totalH, 'F');
      if (options.leftBarColor) {
        const [lr, lg, lb] = hexToRgb(options.leftBarColor);
        pdf.setFillColor(lr, lg, lb);
        pdf.rect(marginX + indent - 8, cursorY - options.fontSize * 0.85 - 4, 2.5, totalH, 'F');
      }
    }

    lines.forEach((line, index) => {
      ensureSpace(lineHeight);
      if (index === 0 && options.prefix) {
        pdf.setFont(options.font ?? 'times', 'normal');
        pdf.setFontSize(options.fontSize);
        const [pr, pg, pb] = hexToRgb(options.color);
        pdf.setTextColor(pr, pg, pb);
        pdf.text(options.prefix, marginX + indent - 16, cursorY);
      }
      drawTokenLine(pdf, line, marginX + indent, cursorY, usableWidth, options.align ?? 'left');
      cursorY += lineHeight;
    });

    cursorY += options.spaceAfter ?? 0;
  };

  const renderTable = (block: Extract<DocumentBlock, { type: 'table' }>) => {
    if (block.rows.length === 0) return;
    cursorY += 6;
    const colCount = Math.max(...block.rows.map((r) => r.cells.length), 1);
    const colWidth = contentWidth / colCount;
    const cellPadX = 7;
    const cellPadY = 6;
    const fontSize = 10;
    const lineHeight = fontSize * 1.4;

    for (const row of block.rows) {
      const cellLayouts = row.cells.map((cell) => {
        const tokens = tokenizeRuns(
          pdf,
          cell.runs,
          'helvetica',
          fontSize,
          cell.isHeader,
          cell.isHeader ? '#0F172A' : '#1E293B',
        );
        const lines = wrapTokensIntoLines(tokens, Math.max(20, colWidth - cellPadX * 2));
        return { cell, lines };
      });

      const maxLines = Math.max(...cellLayouts.map((cl) => cl.lines.length), 1);
      const rowHeight = maxLines * lineHeight + cellPadY * 2;
      ensureSpace(rowHeight);

      const rowTopY = cursorY - fontSize * 0.85;

      cellLayouts.forEach((layout, colIdx) => {
        const cellX = marginX + colIdx * colWidth;

        if (layout.cell.isHeader) {
          pdf.setFillColor(248, 250, 252);
          pdf.rect(cellX, rowTopY, colWidth, rowHeight, 'F');
        }

        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.6);
        pdf.rect(cellX, rowTopY, colWidth, rowHeight, 'S');

        layout.lines.forEach((line, lineIdx) => {
          const textY = rowTopY + cellPadY + fontSize * 0.85 + lineIdx * lineHeight;
          drawTokenLine(
            pdf,
            line,
            cellX + cellPadX,
            textY,
            colWidth - cellPadX * 2,
            layout.cell.align ?? 'left',
          );
        });
      });

      cursorY += rowHeight;
    }

    cursorY += 10;
  };

  const blocks = parseHtmlToDocumentBlocks(doc.content);

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const sizeMap = { 1: 21, 2: 15.5, 3: 12.5 } as const;
        renderLinesBlock(block.runs, {
          font: 'helvetica',
          fontSize: sizeMap[block.level],
          bold: true,
          color: '#0F172A',
          lineHeightMultiplier: 1.28,
          align: block.align,
          spaceBefore: block.level === 1 ? 6 : 10,
          spaceAfter: 6,
        });
        break;
      }

      case 'paragraph': {
        if (block.runs.length === 0) {
          ensureSpace(14);
          cursorY += 10;
        } else {
          renderLinesBlock(block.runs, {
            font: 'times',
            fontSize: 11,
            bold: false,
            color: '#1E293B',
            lineHeightMultiplier: block.lineHeight ?? 1.5,
            align: block.align,
            spaceAfter: 7,
          });
        }
        break;
      }

      case 'blockquote': {
        renderLinesBlock(
          block.runs.map((r) => ({ ...r, italic: r.italic ?? true })),
          {
            font: 'times',
            fontSize: 11,
            bold: false,
            color: '#475569',
            lineHeightMultiplier: 1.5,
            align: block.align,
            indentLeft: 18,
            spaceBefore: 6,
            spaceAfter: 10,
            backgroundFill: '#F8FAFC',
            leftBarColor: '#94A3B8',
          },
        );
        break;
      }

      case 'codeBlock': {
        renderLinesBlock([{ text: block.text, code: true }], {
          font: 'courier',
          fontSize: 9.5,
          bold: false,
          color: '#0F172A',
          lineHeightMultiplier: 1.45,
          indentLeft: 10,
          spaceBefore: 6,
          spaceAfter: 10,
          backgroundFill: '#F8FAFC',
        });
        break;
      }

      case 'bulletList': {
        cursorY += 2;
        for (const itemRuns of block.items) {
          renderLinesBlock(itemRuns, {
            font: 'times',
            fontSize: 11,
            bold: false,
            color: '#1E293B',
            lineHeightMultiplier: 1.48,
            indentLeft: 22,
            prefix: '•',
            spaceAfter: 4,
          });
        }
        cursorY += 4;
        break;
      }

      case 'orderedList': {
        cursorY += 2;
        block.items.forEach((itemRuns, idx) => {
          renderLinesBlock(itemRuns, {
            font: 'times',
            fontSize: 11,
            bold: false,
            color: '#1E293B',
            lineHeightMultiplier: 1.48,
            indentLeft: 24,
            prefix: `${idx + 1}.`,
            spaceAfter: 4,
          });
        });
        cursorY += 4;
        break;
      }

      case 'horizontalRule': {
        ensureSpace(18);
        cursorY += 6;
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.8);
        pdf.line(marginX, cursorY, pageWidth - marginX, cursorY);
        cursorY += 12;
        break;
      }

      case 'table': {
        renderTable(block);
        break;
      }
    }
  }

  // Add subtle page footers across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(148, 163, 184);
    const titleLabel = (doc.title || 'Untitled Document').slice(0, 60);
    pdf.text(titleLabel, marginX, pageHeight - 28);
    const pageLabel = `Page ${p} of ${totalPages}`;
    const labelWidth = pdf.getTextWidth(pageLabel);
    pdf.text(pageLabel, pageWidth - marginX - labelWidth, pageHeight - 28);
  }

  return pdf;
}

export function generatePdfBytes(doc: NoteDocument): Uint8Array {
  const pdf = buildPdfDocument(doc);
  const buffer = pdf.output('arraybuffer');
  return new Uint8Array(buffer);
}

export function downloadPdf(doc: NoteDocument): void {
  const pdf = buildPdfDocument(doc);
  pdf.save(sanitizeFilename(doc.title, 'pdf'));
}
