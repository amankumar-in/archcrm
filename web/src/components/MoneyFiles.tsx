import { AddIcon } from '../ui/icons';
import Button from '../ui/Button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { API_URL } from '../config';
import { activeWorkspace, api } from '../lib/api';
import { formatDate } from '../lib/leads';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { ErrorNotice, Panel, useConfirm } from './common';

const t = labels.moneyFiles;

interface MoneyFile {
  id: string;
  fileName: string;
  fileType: string;
  size: number;
  createdAt: string;
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Files on an invoice or a payment received (Zoho Books' attachments): the signed work order, a cheque photo, a bank slip. */
export function MoneyFiles({ type, id }: { type: 'invoice' | 'project_payment' | 'invoice_payment' | 'advance'; id: string }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const key = ['money-files', type, id];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ files: MoneyFile[] }>(`/api/money-files/${type}/${id}`) });
  const files = q.data?.files ?? [];
  const edit = can('invoices.edit');
  if (!edit && files.length === 0) return null;
  return (
    <Panel
      title={t.title}
      actions={
        edit && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,application/pdf"
              className="visually-hidden"
              aria-label={t.add}
              onChange={async (ev) => {
                const file = ev.currentTarget.files?.[0];
                ev.currentTarget.value = '';
                if (!file) return;
                setBusy(true);
                setError(null);
                try {
                  const form = new FormData();
                  form.append('file', file);
                  await api(`/api/money-files/${type}/${id}`, { method: 'POST', body: form });
                  await queryClient.invalidateQueries({ queryKey: key });
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setBusy(false);
                }
              }}
            />
            <Button iconBefore={AddIcon} isLoading={busy} isDisabled={files.length >= 10} onClick={() => inputRef.current?.click()}>
              {t.add}
            </Button>
          </>
        )
      }
    >
      <ErrorNotice error={error ?? q.error} />
      {files.length === 0 ? (
        <p className="muted">{t.empty}</p>
      ) : (
        <ul className="tool-list">
          {files.map((f) => (
            <li key={f.id} className="tool-row">
              <span className="tool-main">
                <a href={`${API_URL}/api/money-files/file/${f.id}?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer" className="strong">
                  {f.fileName}
                </a>
                <span className="muted">{`${kb(f.size)} · ${formatDate(f.createdAt)}`}</span>
              </span>
              {edit && (
                <Button
                  appearance="subtle"
                  onClick={async () => {
                    if (!(await askConfirm({ title: t.removeTitle(f.fileName), body: labels.common.cannotUndo, action: t.remove, danger: true }))) return;
                    try {
                      await api(`/api/money-files/file/${f.id}`, { method: 'DELETE' });
                      await queryClient.invalidateQueries({ queryKey: key });
                    } catch (e) {
                      setError(e as Error);
                    }
                  }}
                >
                  {t.remove}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
    </Panel>
  );
}
