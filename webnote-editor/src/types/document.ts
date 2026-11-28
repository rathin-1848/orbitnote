export type PageSize = 'letter' | 'a4';

export type SaveStatus = 'saved' | 'saving' | 'error';

export interface NoteDocument {
  id: string;
  title: string;
  content: string; // HTML string produced by TipTap
  pageSize: PageSize;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  readingTimeMinutes: number;
  estimatedPages: number;
}

export type TextAlignment = 'left' | 'center' | 'right' | 'justify';

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  subscript?: boolean;
  superscript?: boolean;
  color?: string;
  highlight?: string;
  fontFamily?: string;
  fontSizePt?: number;
  link?: string;
}

export type DocumentBlock =
  | {
      type: 'heading';
      level: 1 | 2 | 3;
      align?: TextAlignment;
      runs: InlineRun[];
    }
  | {
      type: 'paragraph';
      align?: TextAlignment;
      lineHeight?: number;
      runs: InlineRun[];
    }
  | {
      type: 'blockquote';
      align?: TextAlignment;
      runs: InlineRun[];
    }
  | {
      type: 'codeBlock';
      text: string;
    }
  | {
      type: 'bulletList';
      items: InlineRun[][];
    }
  | {
      type: 'orderedList';
      items: InlineRun[][];
    }
  | {
      type: 'horizontalRule';
    }
  | {
      type: 'table';
      rows: {
        cells: {
          isHeader: boolean;
          align?: TextAlignment;
          runs: InlineRun[];
        }[];
      }[];
    };
