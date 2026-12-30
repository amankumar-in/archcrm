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
  sharedRevision: number | null;
  leadId: string | null;
  leadName: string | null;
  contactName: string | null;
  projectName: string | null;
  dealId: string | null;
  dealName: string | null;
  updatedAt: string;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  starred?: boolean;
  deletedAt?: string | null;
  revisionLabel?: string | null;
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
    contactId: string | null;
    projectId: string | null;
    notes: string | null;
    shared: boolean;
    clientResponseBy: string | null;
    clientResponseNote: string | null;
    clientResponseAt: string | null;
    clientResponseRevision: number | null;
    sharedRevision: number | null;
    sentAt: string | null;
    shareExpiresOn?: string | null;
    sourceText?: string | null;
    reviewerId: string | null;
    reviewStatus: 'waiting' | 'ok' | 'changes' | null;
    reviewRevision: number | null;
    reviewNote: string | null;
    lockedUntil: string | null;
    locked: boolean;
    createdAt: string;
  };
  revisions: Array<{ id: string; revision: number; label?: string | null; fileName: string; mimeType: string; sizeBytes: number; note: string | null; createdAt: string; uploadedByName: string | null; missing?: boolean }>;
  responses: Array<{ id: string; revision: number; decision: 'approved' | 'changes_requested'; name: string; note: string | null; verifiedBy: string; createdAt: string }>;
  leadName: string | null;
  contactName: string | null;
  projectName: string | null;
  dealName: string | null;
  clientPhone: string | null;
  clientName?: string | null;
}

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'moved'> = {
  draft: 'default',
  for_approval: 'inprogress',
  approved: 'success',
  changes_requested: 'moved',
};

/** "Version 1" for the first: the drawing register's "R0" was not understood. A name someone typed is kept. */
export const revLabel = (n: number, typed?: string | null) => (typed && !/^R\d+$/.test(typed) ? typed : labels.documents.version(n + 1));

export const fileUrl = (docId: string, rev: number, download = false) =>
  `${API_URL}/api/documents/${docId}/revisions/${rev}/file?ws=${activeWorkspace.get() ?? ''}${download ? '&download=1' : ''}`;

export const formatSize = (bytes: number | null) => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(bytes < 10 * 1024 ** 3 ? 1 : 0).replace(/\.0$/, '')} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
};

export const previewKind = (mime: string | null, fileName?: string | null) => {
  const ext = fileName?.split('.').pop()?.toLowerCase();
  if (ext === 'dxf') return 'dxf';
  if (ext === 'dwg') return 'dwg';
  return mime === 'application/pdf' ? 'pdf' : mime?.startsWith('image/') && mime !== 'image/heic' ? 'image' : mime?.startsWith('video/') ? 'video' : null;
};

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

export const MAX_UPLOAD = 100 * 1024 * 1024;
export const acceptTypes = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.dwg,.dxf,.skp,.rvt,.ifc,.max,.3dm,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,.mp4,.mov';

/** A sensible type from the file name: "agreement.pdf" is an agreement, a JPG is a site photo or 3D view. */
export function guessCategory(name: string) {
  const n = name.toLowerCase();
  if (/agreement|contract|\bloi\b|work ?order/.test(n)) return 'agreement';
  if (/quot|boq|estimate/.test(n)) return 'quotation';
  if (/invoice|bill|receipt/.test(n)) return 'invoice';
  if (/\bpo\b|purchase/.test(n)) return 'purchase_order';
  if (/drawing|sketch|plan|elevation|section|layout|detail|\.(dwg|dxf|rvt|ifc)$/.test(n)) return 'drawing';
  if (/render|3d|view/.test(n)) return '3d_view';
  if (/site|photo|img_|whatsapp image/.test(n) || /\.(jpg|jpeg|heic)$/.test(n)) return 'site_photo';
  if (/\.(png|webp)$/.test(n)) return '3d_view';
  return 'drawing';
}
