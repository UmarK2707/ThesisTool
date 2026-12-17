import { ThesisPdfMeta } from './types';

const DB_NAME = 'folio-thesis-pdf-db';
const STORE_NAME = 'pdfs';
const DRAFT_KEY = 'current-draft';

export type PdfStorageMode = 'disk' | 'indexeddb';

export interface LoadedPdfResult {
  mode: PdfStorageMode;
  exists: boolean;
  meta: ThesisPdfMeta | null;
  url: string | null;
  isObjectUrl: boolean;
}

interface StoredPdfRecord {
  blob: Blob;
  meta: ThesisPdfMeta;
}

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGetPdf(): Promise<StoredPdfRecord | null> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(DRAFT_KEY);
    req.onsuccess = () => resolve((req.result as StoredPdfRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read PDF from IndexedDB'));
  });
}

async function idbPutPdf(record: StoredPdfRecord): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record, DRAFT_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save PDF to IndexedDB'));
  });
}

async function idbDeletePdf(): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(DRAFT_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete PDF from IndexedDB'));
  });
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

/**
 * Loads the current thesis PDF from the local Vite dev server (/api/thesis-pdf) if available,
 * otherwise falls back to browser IndexedDB (for static hosting like Vercel).
 */
export async function loadThesisPdf(): Promise<LoadedPdfResult> {
  try {
    const res = await fetch('/api/thesis-pdf/meta', { cache: 'no-store' });
    if (res.ok && isJsonResponse(res)) {
      const payload = (await res.json()) as { exists: boolean; meta: ThesisPdfMeta | null };
      return {
        mode: 'disk',
        exists: payload.exists,
        meta: payload.meta,
        url: payload.exists ? `/api/thesis-pdf?v=${Date.now()}` : null,
        isObjectUrl: false,
      };
    }
  } catch {
    // Dev server API unavailable — fall back to IndexedDB
  }

  try {
    const record = await idbGetPdf();
    if (record && record.blob) {
      return {
        mode: 'indexeddb',
        exists: true,
        meta: record.meta,
        url: URL.createObjectURL(record.blob),
        isObjectUrl: true,
      };
    }
  } catch {
    // Ignore IndexedDB errors
  }

  return {
    mode: 'indexeddb',
    exists: false,
    meta: null,
    url: null,
    isObjectUrl: false,
  };
}

/**
 * Stores the thesis PDF to /api/thesis-pdf in local dev mode, or falls back to IndexedDB
 * on static hosting (Vercel).
 */
export async function saveThesisPdf(file: File): Promise<LoadedPdfResult> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const res = await fetch('/api/thesis-pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/pdf',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: arrayBuffer,
    });
    if (res.ok && isJsonResponse(res)) {
      const payload = (await res.json()) as { ok: boolean; meta: ThesisPdfMeta };
      if (payload.ok && payload.meta) {
        return {
          mode: 'disk',
          exists: true,
          meta: payload.meta,
          url: `/api/thesis-pdf?v=${Date.now()}`,
          isObjectUrl: false,
        };
      }
    }
  } catch {
    // Dev server API unavailable — fall back to IndexedDB
  }

  const meta: ThesisPdfMeta = {
    fileName: file.name || 'thesis-draft.pdf',
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
  await idbPutPdf({ blob: file, meta });

  return {
    mode: 'indexeddb',
    exists: true,
    meta,
    url: URL.createObjectURL(file),
    isObjectUrl: true,
  };
}

/**
 * Deletes the stored thesis PDF from both the local dev server (if available) and IndexedDB.
 */
export async function deleteThesisPdf(): Promise<void> {
  try {
    await fetch('/api/thesis-pdf', { method: 'DELETE' });
  } catch {
    // Ignore if offline or static hosting
  }

  try {
    await idbDeletePdf();
  } catch {
    // Ignore IndexedDB errors
  }
}
