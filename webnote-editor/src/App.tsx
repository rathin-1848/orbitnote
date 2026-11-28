import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyleKit } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import Placeholder from '@tiptap/extension-placeholder';
import { NoteDocument, PageSize, SaveStatus } from './types/document';
import {
  createBlankDocument,
  duplicateNoteDocument,
  filterDocuments,
  getStorageUsageBytes,
  loadActiveDocumentId,
  loadDocuments,
  saveActiveDocumentId,
  saveDocuments,
} from './utils/storage';
import { computeDocumentStats } from './utils/stats';
import { downloadDocx } from './utils/exportDocx';
import { downloadPdf } from './utils/exportPdf';
import { TopBar } from './components/TopBar';
import { RibbonToolbar } from './components/RibbonToolbar';
import { DocumentSidebar } from './components/DocumentSidebar';
import { EditorCanvas } from './components/EditorCanvas';
import { StatusBar } from './components/StatusBar';

export default function App() {
  const [documents, setDocuments] = useState<NoteDocument[]>(() => loadDocuments());
  const [activeDocId, setActiveDocId] = useState<string | null>(() =>
    loadActiveDocumentId(loadDocuments()),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => Date.now());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [focusMode, setFocusMode] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setSelectionTick] = useState(0);

  const documentsRef = useRef(documents);
  documentsRef.current = documents;
  const activeDocIdRef = useRef(activeDocId);
  activeDocIdRef.current = activeDocId;
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? null,
    [documents, activeDocId],
  );

  const filteredDocuments = useMemo(
    () => filterDocuments(documents, searchQuery),
    [documents, searchQuery],
  );

  const storageBytes = useMemo(() => {
    // Recompute whenever documents array updates
    void documents;
    return getStorageUsageBytes();
  }, [documents]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const persistImmediately = useCallback((docsToSave: NoteDocument[]) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const ok = saveDocuments(docsToSave);
    if (ok) {
      setSaveStatus('saved');
      setLastSavedAt(Date.now());
    } else {
      setSaveStatus('error');
    }
  }, []);

  const scheduleAutoSave = useCallback(
    (docsToSave: NoteDocument[]) => {
      setSaveStatus('saving');
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        const ok = saveDocuments(docsToSave);
        if (ok) {
          setSaveStatus('saved');
          setLastSavedAt(Date.now());
        } else {
          setSaveStatus('error');
        }
        saveTimerRef.current = null;
      }, 350);
    },
    [],
  );

  const updateActiveDocument = useCallback(
    (patch: Partial<Pick<NoteDocument, 'title' | 'content' | 'pageSize'>>, immediate = false) => {
      const currentId = activeDocIdRef.current;
      if (!currentId) return;

      const now = Date.now();
      const nextDocs = documentsRef.current.map((doc) =>
        doc.id === currentId ? { ...doc, ...patch, updatedAt: now } : doc,
      );
      documentsRef.current = nextDocs;
      setDocuments(nextDocs);

      if (immediate) {
        persistImmediately(nextDocs);
      } else {
        scheduleAutoSave(nextDocs);
      }
    },
    [persistImmediately, scheduleAutoSave],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          HTMLAttributes: {
            rel: 'noopener noreferrer',
            target: '_blank',
          },
        },
      }),
      TextStyleKit,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ['heading', 'paragraph', 'blockquote'],
      }),
      Subscript,
      Superscript,
      TableKit.configure({
        table: {
          resizable: true,
        },
      }),
      Placeholder.configure({
        placeholder: 'Start writing your document…',
      }),
    ],
    content: activeDoc?.content ?? '<p></p>',
    onUpdate: ({ editor: ed }) => {
      updateActiveDocument({ content: ed.getHTML() });
      setSelectionTick((t) => t + 1);
    },
    onSelectionUpdate: () => {
      setSelectionTick((t) => t + 1);
    },
  });

  // Keep active document ID persisted in localStorage
  useEffect(() => {
    saveActiveDocumentId(activeDocId);
  }, [activeDocId]);

  // Sync sidebar open state when crossing desktop/mobile breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSidebarOpen(e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Flush any pending debounced save on tab close / reload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveDocuments(documentsRef.current);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveDocuments(documentsRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+F for Find & Replace, Ctrl/Cmd+S for immediate local save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen((prev) => !prev);
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        persistImmediately(documentsRef.current);
        showToast('Document saved locally');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [persistImmediately, showToast]);

  const handleSelectDoc = useCallback(
    (id: string) => {
      if (id === activeDocIdRef.current) return;
      persistImmediately(documentsRef.current);
      const target = documentsRef.current.find((d) => d.id === id);
      if (!target) return;
      setActiveDocId(id);
      if (editor) {
        editor.commands.setContent(target.content, { emitUpdate: false });
      }
    },
    [editor, persistImmediately],
  );

  const handleCreateDoc = useCallback(() => {
    persistImmediately(documentsRef.current);
    const blank = createBlankDocument('Untitled Document', activeDoc?.pageSize ?? 'letter');
    const nextDocs = [blank, ...documentsRef.current];
    documentsRef.current = nextDocs;
    setDocuments(nextDocs);
    setActiveDocId(blank.id);
    persistImmediately(nextDocs);
    if (editor) {
      editor.commands.setContent(blank.content, { emitUpdate: false });
      setTimeout(() => editor.chain().focus().run(), 20);
    }
    showToast('Created new document');
  }, [activeDoc?.pageSize, editor, persistImmediately, showToast]);

  const handleDuplicateDoc = useCallback(
    (id: string) => {
      const source = documentsRef.current.find((d) => d.id === id);
      if (!source) return;
      const copy = duplicateNoteDocument(source);
      const nextDocs = [copy, ...documentsRef.current];
      documentsRef.current = nextDocs;
      setDocuments(nextDocs);
      setActiveDocId(copy.id);
      persistImmediately(nextDocs);
      if (editor) {
        editor.commands.setContent(copy.content, { emitUpdate: false });
      }
      showToast('Document duplicated');
    },
    [editor, persistImmediately, showToast],
  );

  const handleDeleteDoc = useCallback(
    (id: string) => {
      const nextDocs = documentsRef.current.filter((d) => d.id !== id);
      documentsRef.current = nextDocs;
      setDocuments(nextDocs);
      persistImmediately(nextDocs);

      if (activeDocIdRef.current === id) {
        const nextActive = nextDocs[0] ?? null;
        setActiveDocId(nextActive ? nextActive.id : null);
        if (editor) {
          editor.commands.setContent(nextActive ? nextActive.content : '<p></p>', {
            emitUpdate: false,
          });
        }
      }
      showToast('Document deleted');
    },
    [editor, persistImmediately, showToast],
  );

  const handleExportDocx = useCallback(async () => {
    if (!activeDoc) return;
    setIsExportingDocx(true);
    try {
      const currentSnapshot: NoteDocument = {
        ...activeDoc,
        content: editor ? editor.getHTML() : activeDoc.content,
      };
      await downloadDocx(currentSnapshot);
      showToast('Exported Word (.docx) file');
    } catch (err) {
      console.error('DOCX export failed:', err);
      showToast('Could not export DOCX file');
    } finally {
      setIsExportingDocx(false);
    }
  }, [activeDoc, editor, showToast]);

  const handleExportPdf = useCallback(() => {
    if (!activeDoc) return;
    setIsExportingPdf(true);
    try {
      const currentSnapshot: NoteDocument = {
        ...activeDoc,
        content: editor ? editor.getHTML() : activeDoc.content,
      };
      downloadPdf(currentSnapshot);
      showToast('Exported PDF file');
    } catch (err) {
      console.error('PDF export failed:', err);
      showToast('Could not export PDF file');
    } finally {
      setIsExportingPdf(false);
    }
  }, [activeDoc, editor, showToast]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const stats = useMemo(
    () => computeDocumentStats(activeDoc?.content ?? ''),
    [activeDoc?.content],
  );

  return (
    <div className="h-screen flex flex-col bg-[#F3F5F8] text-slate-900 overflow-hidden">
      <TopBar
        title={activeDoc?.title ?? ''}
        onTitleChange={(nextTitle) => updateActiveDocument({ title: nextTitle })}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((prev) => !prev)}
        onExportDocx={handleExportDocx}
        onExportPdf={handleExportPdf}
        onPrint={handlePrint}
        isExportingDocx={isExportingDocx}
        isExportingPdf={isExportingPdf}
        hasActiveDocument={Boolean(activeDoc)}
      />

      {activeDoc && (
        <RibbonToolbar
          editor={editor}
          pageSize={activeDoc.pageSize}
          onPageSizeChange={(pageSize: PageSize) =>
            updateActiveDocument({ pageSize }, true)
          }
          findOpen={findOpen}
          onToggleFind={() => setFindOpen((prev) => !prev)}
        />
      )}

      <div className="flex-1 flex min-h-0 relative">
        {!focusMode && (
          <DocumentSidebar
            documents={filteredDocuments}
            activeDocId={activeDocId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectDoc={handleSelectDoc}
            onCreateDoc={handleCreateDoc}
            onDuplicateDoc={handleDuplicateDoc}
            onDeleteDoc={handleDeleteDoc}
            storageBytes={storageBytes}
            isOpen={sidebarOpen}
            onCloseMobile={() => setSidebarOpen(false)}
          />
        )}

        <EditorCanvas
          editor={editor}
          hasActiveDocument={Boolean(activeDoc)}
          pageSize={activeDoc?.pageSize ?? 'letter'}
          zoom={zoom}
          findOpen={findOpen}
          onCloseFind={() => setFindOpen(false)}
          onCreateDoc={handleCreateDoc}
        />
      </div>

      {activeDoc && (
        <StatusBar
          stats={stats}
          pageSize={activeDoc.pageSize}
          zoom={zoom}
          onZoomChange={setZoom}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-11 right-4 z-50 bg-slate-900 text-white text-xs font-medium px-3.5 py-2 rounded-md shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
