import React from 'react';
import { Editor, EditorContent } from '@tiptap/react';
import { Columns2, FilePlus2, Rows2, Trash2 } from 'lucide-react';
import { PageSize } from '../types/document';
import { FindReplaceBar } from './FindReplaceBar';

interface EditorCanvasProps {
  editor: Editor | null;
  hasActiveDocument: boolean;
  pageSize: PageSize;
  zoom: number;
  findOpen: boolean;
  onCloseFind: () => void;
  onCreateDoc: () => void;
}

export const EditorCanvas: React.FC<EditorCanvasProps> = ({
  editor,
  hasActiveDocument,
  pageSize,
  zoom,
  findOpen,
  onCloseFind,
  onCreateDoc,
}) => {
  if (!hasActiveDocument) {
    return (
      <main className="flex-1 bg-[#F3F5F8] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-lg font-semibold text-slate-900">
            No Document Open
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            Create a new document or pick one from the sidebar. All edits save automatically in your browser and export offline to DOCX or PDF.
          </p>
          <button
            type="button"
            onClick={onCreateDoc}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>Create New Document</span>
          </button>
        </div>
      </main>
    );
  }

  const isTableActive = Boolean(editor?.isActive('table'));
  const baseWidthPx = pageSize === 'a4' ? 794 : 816;

  return (
    <main className="flex-1 bg-[#F3F5F8] overflow-auto workspace-scroll relative flex flex-col items-center py-6 px-3 sm:px-6">
      {/* Floating Find & Replace bar */}
      {findOpen && (
        <div className="sticky top-2 self-end mr-2 mb-3 z-30">
          <FindReplaceBar editor={editor} isOpen={findOpen} onClose={onCloseFind} />
        </div>
      )}

      {/* Contextual Table Controls when cursor is inside a table */}
      {editor && isTableActive && (
        <div
          role="toolbar"
          aria-label="Table editing actions"
          className="no-print sticky top-2 z-20 mb-3 bg-white border border-slate-200 rounded-lg shadow-sm px-2.5 py-1.5 flex items-center flex-wrap gap-1.5 text-xs"
        >
          <span className="text-[11px] font-semibold text-slate-500 px-1.5">Table</span>
          <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Rows2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+ Row</span>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            className="px-2 py-1 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            - Row
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+ Column</span>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className="px-2 py-1 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            - Column
          </button>
          <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-600 hover:bg-red-50 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Remove table</span>
          </button>
        </div>
      )}

      {/* Paper Sheet */}
      <div
        className="print-sheet bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.04)] rounded-sm w-full transition-[width] duration-150"
        style={{
          maxWidth: `${baseWidthPx}px`,
          zoom: zoom / 100,
        }}
      >
        {/* Subtle Word-like margin ruler bar */}
        <div
          className="no-print h-5 border-b border-slate-100 px-10 sm:px-16 flex items-center justify-between text-[10px] text-slate-300 select-none tabular-nums"
          aria-hidden="true"
        >
          <span>0</span>
          <span>1</span>
          <span>2</span>
          <span>3</span>
          <span>4</span>
          <span>5</span>
          <span>6</span>
          <span>{pageSize === 'a4' ? '7' : '6.5'}</span>
        </div>

        <div
          className="folio-editor px-7 py-8 sm:px-16 sm:py-14 cursor-text"
          onClick={() => {
            if (editor && !editor.isFocused) {
              editor.chain().focus().run();
            }
          }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>
    </main>
  );
};
