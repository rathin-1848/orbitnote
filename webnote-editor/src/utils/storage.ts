import { NoteDocument, PageSize } from '../types/document';

export const STORAGE_KEY = 'folio.documents.v2';
export const ACTIVE_DOC_KEY = 'folio.activeDocumentId.v2';
const LEGACY_STORAGE_KEY = 'folio.documents.v1';
const LEGACY_DEMO_IDS = new Set(['welcome-folio-doc', 'meeting-notes-template']);

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function generateDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankDocument(
  title: string = 'Untitled Document',
  pageSize: PageSize = 'letter',
  now: number = Date.now(),
): NoteDocument {
  return {
    id: generateDocumentId(),
    title,
    content: '<p></p>',
    pageSize,
    createdAt: now,
    updatedAt: now,
  };
}

function sanitizeParsedDocuments(parsed: unknown): NoteDocument[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' && item.id ? item.id : generateDocumentId(),
      title: typeof item.title === 'string' ? item.title : 'Untitled Document',
      content: typeof item.content === 'string' ? item.content : '<p></p>',
      pageSize: item.pageSize === 'a4' ? ('a4' as const) : ('letter' as const),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    }));
}

export function loadDocuments(storage: StorageLike | null = getDefaultStorage()): NoteDocument[] {
  if (!storage) return [createBlankDocument()];

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizeParsedDocuments(JSON.parse(raw));
    }

    // Migrate user-created documents from v1 while excluding old demo seeds
    const legacyRaw = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacyDocs = sanitizeParsedDocuments(JSON.parse(legacyRaw)).filter(
        (doc) => !LEGACY_DEMO_IDS.has(doc.id),
      );
      if (legacyDocs.length > 0) {
        saveDocuments(legacyDocs, storage);
        return legacyDocs;
      }
    }

    const initial = [createBlankDocument()];
    saveDocuments(initial, storage);
    return initial;
  } catch {
    return [createBlankDocument()];
  }
}

export function saveDocuments(
  docs: NoteDocument[],
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(docs));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveDocumentId(
  docs: NoteDocument[],
  storage: StorageLike | null = getDefaultStorage(),
): string | null {
  if (docs.length === 0) return null;
  if (!storage) return docs[0].id;
  try {
    const savedId = storage.getItem(ACTIVE_DOC_KEY);
    if (savedId && docs.some((doc) => doc.id === savedId)) {
      return savedId;
    }
  } catch {
    // ignore storage read error
  }
  return docs[0].id;
}

export function saveActiveDocumentId(
  docId: string | null,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    if (docId) {
      storage.setItem(ACTIVE_DOC_KEY, docId);
    } else if (storage.removeItem) {
      storage.removeItem(ACTIVE_DOC_KEY);
    }
  } catch {
    // ignore storage write error
  }
}

export function duplicateNoteDocument(
  source: NoteDocument,
  now: number = Date.now(),
): NoteDocument {
  return {
    ...source,
    id: generateDocumentId(),
    title: `${source.title || 'Untitled Document'} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
}

export function filterDocuments(docs: NoteDocument[], query: string): NoteDocument[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return docs;
  return docs.filter((doc) => {
    const titleMatch = doc.title.toLowerCase().includes(trimmed);
    const contentMatch = doc.content.replace(/<[^>]+>/g, ' ').toLowerCase().includes(trimmed);
    return titleMatch || contentMatch;
  });
}

export function getStorageUsageBytes(storage: StorageLike | null = getDefaultStorage()): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(STORAGE_KEY) || '';
    return new Blob([raw]).size;
  } catch {
    return (storage.getItem(STORAGE_KEY) || '').length * 2;
  }
}

export function sanitizeFilename(title: string, extension: string): string {
  const clean = (title || 'Untitled Document')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  const base = clean || 'Untitled-Document';
  return `${base}.${extension.replace(/^\./, '')}`;
}
