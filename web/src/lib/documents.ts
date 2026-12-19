import { API_URL } from '../config';
import { labels } from '../labels';
import { activeWorkspace, ApiError } from './api';

export const documentCategories = ['drawing', '3d_view', 'agreement', 'quotation', 'invoice', 'site_photo', 'approval', 'purchase_order', 'other'] as const;

export interface DocumentRow {
  id: string;
  title: string;
  category: string;
  status: 'draft' | 'for_approval' | 'approved' | 'changes_requested';
  currentRevision: number;
  leadId: string | null;
  leadName: string | null;
  dealId: string | null;
  dealName: string | null;
  updatedAt: string;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
}

export interface DocumentDetail {
  document: {
    id: string;
    title: string;
    category: string;
    status: DocumentRow['status'];
    currentRevision: number;
    leadId: string | null;
    dealId: string | null;
    notes: string | null;
    shared: boolean;
    clientResponseBy: string | null;
    clientResponseNote: string | null;
    clientResponseAt: string | null;
    createdAt: string;
  };
  revisions: Array<{ id: string; revision: number; fileName: string; mimeType: string; sizeBytes: number; note: string | null; createdAt: string; uploadedByName: string | null }>;
  leadName: string | null;
  dealName: string | null;
  clientPhone: string | null;
}

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'moved'> = {
  draft: 'default',
  for_approval: 'inprogress',
  approved: 'success',
  changes_requested: 'moved',
};

/** R0, R1… as drawing registers number revisions. */
export const revLabel = (n: number) => `R${n}`;

export const fileUrl = (docId: string, rev: number, download = false) =>
  `${API_URL}/api/documents/${docId}/revisions/${rev}/file?ws=${activeWorkspace.get() ?? ''}${download ? '&download=1' : ''}`;

export const formatSize = (bytes: number | null) => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
};

export const previewKind = (mime: string | null) =>
  mime === 'application/pdf' ? 'pdf' : mime?.startsWith('image/') && mime !== 'image/heic' ? 'image' : mime?.startsWith('video/') ? 'video' : null;

/** Upload a file with text fields first (the server reads fields before the file). Uses XHR for progress. */
export function uploadForm<T>(path: string, fields: Record<string, string | null | undefined>, file: File, onProgress: (pct: number) => void) {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${path}`);
    xhr.withCredentials = true;
    const ws = activeWorkspace.get();
    if (ws) xhr.setRequestHeader('x-workspace-id', ws);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { message?: string } = {};
      try {
        body = JSON.parse(xhr.responseText) as { message?: string };
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body as T);
      reject(new ApiError(xhr.status, 'upload_failed', body.message ?? labels.common.errorGeneric));
    };
    xhr.onerror = () => reject(new ApiError(0, 'network', labels.visits.uploadOffline));
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v) form.append(k, v);
    form.append('file', file);
    xhr.send(form);
  });
}
