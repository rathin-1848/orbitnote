import React, { useState } from 'react';
import { Copy, FilePlus2, Search, Trash2, X } from 'lucide-react';
import { NoteDocument } from '../types/document';
import { computeDocumentStats, extractSnippet, formatRelativeTime } from '../utils/stats';

interface DocumentSidebarProps {
  documents: NoteDocument[];
  activeDocId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectDoc: (id: string) => void;
  onCreateDoc: () => void;
  onDuplicateDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  storageBytes: number;
  isOpen: boolean;
  onCloseMobile: () => void;
}

export const DocumentSidebar: React.FC<DocumentSidebarProps> = ({
  documents,
  activeDocId,
  searchQuery,
  onSearchChange,
  onSelectDoc,
  onCreateDoc,
  onDuplicateDoc,
  onDeleteDoc,
  storageBytes,
  isOpen,
  onCloseMobile,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const formattedStorage =
    storageBytes < 1024
      ? `${storageBytes} B`
      : `${(storageBytes / 1024).toFixed(1)} KB`;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 z-40 lg:hidden"
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        aria-label="Document library"
        className="no-print fixed lg:static inset-y-0 left-0 z-50 w-72 bg-[#F8FAFC] border-r border-slate-200 flex flex-col shrink-0"
      >
        <div className="p-3.5 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-700 tracking-wide">
              Documents
            </h2>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onCreateDoc}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Document</span>
          </button>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search documents…"
              aria-label="Search documents"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto workspace-scroll p-2 space-y-1" aria-label="Saved documents">
          {documents.length === 0 ? (
            <div className="px-3 py-10 text-center space-y-2.5">
              <p className="text-xs font-medium text-slate-600">
                {searchQuery ? 'No matching documents' : 'No saved documents yet'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {searchQuery
                  ? 'Try clearing your search filter.'
                  : 'Create a blank document to start writing.'}
              </p>
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="px-3 py-1.5 text-xs font-medium text-blue-700 hover:underline"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCreateDoc}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                >
                  Create Document
                </button>
              )}
            </div>
          ) : (
            documents.map((doc) => {
              const isActive = doc.id === activeDocId;
              const stats = computeDocumentStats(doc.content);
              const snippet = extractSnippet(doc.content, 64, doc.title);
              const displayTitle = doc.title.trim() || 'Untitled Document';
              const isConfirming = confirmDeleteId === doc.id;

              return (
                <div
                  key={doc.id}
                  className={`group rounded-lg p-2.5 transition-colors border ${
                    isActive
                      ? 'bg-white border-slate-300 shadow-xs'
                      : 'bg-transparent border-transparent hover:bg-white/70 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDoc(doc.id);
                        onCloseMobile();
                      }}
                      className="flex-1 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                    >
                      <div
                        className={`text-xs font-semibold truncate ${
                          isActive ? 'text-blue-700' : 'text-slate-900'
                        }`}
                      >
                        {displayTitle}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5 leading-snug">
                        {snippet}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-400 tabular-nums">
                        <span>{formatRelativeTime(doc.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{stats.words} {stats.words === 1 ? 'word' : 'words'}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onDuplicateDoc(doc.id)}
                        aria-label={`Duplicate '${displayTitle}'`}
                        title="Duplicate document"
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus-visible:opacity-100"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isConfirming ? null : doc.id)}
                        aria-label={`Delete '${displayTitle}'`}
                        title="Delete document"
                        className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 focus-visible:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-red-700">
                        Delete document?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 rounded border border-slate-200 bg-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDoc(doc.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-0.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>

        <div className="px-3.5 py-2.5 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between tabular-nums">
          <span>{documents.length} {documents.length === 1 ? 'document' : 'documents'}</span>
          <span>{formattedStorage} local</span>
        </div>
      </aside>
    </>
  );
};
