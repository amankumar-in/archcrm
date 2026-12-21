import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import CrossIcon from '@atlaskit/icon/core/cross';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/leads';
import { Loading } from './common';
import { SelectField } from './fields';
import { toast } from './Toast';

const t = labels.recordHistory;
type Obj = 'leads' | 'contacts';

function Panel({ title, onClose, children, foot }: { title: string; onClose: () => void; children: React.ReactNode; foot?: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="side-panel rh-panel" role="dialog" aria-modal="true" aria-label={title}>
        <header className="side-panel-head">
          <h2>{title}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="side-panel-body">{children}</div>
        {foot && <footer className="side-panel-foot">{foot}</footer>}
      </section>
    </div>,
    document.body,
  );
}

/** HubSpot's Restore records: what was deleted in the last 90 days, who deleted it and when; restore the ticked ones. */
export function RestoreRecordsPanel({ object, onClose }: { object: Obj; onClose: () => void }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: [object, 'deleted'], queryFn: () => api<{ records: Array<{ id: string; number: number; name: string; deletedAt: string; deletedBy: string | null }> }>(`/api/records/${object}/deleted`) });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const rows = q.data?.records ?? [];
  const all = rows.length > 0 && picked.size === rows.length;
  return (
    <Panel
      title={t.restoreTitle(t.objects[object])}
      onClose={onClose}
      foot={
        <>
          <span className="spacer" />
          <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          <Button
            appearance="primary"
            isDisabled={!picked.size}
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              const res = await api<{ restored: number }>(`/api/records/${object}/restore`, { method: 'POST', quiet: true, json: { ids: [...picked] } });
              await queryClient.invalidateQueries({ queryKey: [object] });
              toast(t.restored(res.restored, t.objects[object]), { kind: 'success' });
              setBusy(false);
              onClose();
            }}
          >
            {t.restoreN(picked.size)}
          </Button>
        </>
      }
    >
      <p className="cf-scope">{t.restoreIntro}</p>
      {q.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="muted">{t.nothing}</p>
      ) : (
        <>
          <Checkbox label={t.selectAll(rows.length)} isChecked={all} isIndeterminate={picked.size > 0 && !all} onChange={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.id)))} />
          <table className="dtable is-compact">
            <thead>
              <tr>
                <th aria-label={t.select} />
                <th>{t.name}</th>
                <th>{t.deletedBy}</th>
                <th>{t.deletedAt}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="col-check">
                    <Checkbox aria-label={t.selectOne(r.name)} isChecked={picked.has(r.id)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
                  </td>
                  <td>{r.name}</td>
                  <td>{r.deletedBy ?? '—'}</td>
                  <td>{formatDateTime(r.deletedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}

/** Fields that can be put back with one click: plain text and option fields. */
const RESTORABLE = new Set(['name', 'email', 'city', 'locality', 'company', 'address', 'gstin', 'requirements', 'notes', 'source', 'service', 'budget', 'priority', 'type']);

/** HubSpot's property history panel: search, a property filter, and each change with its value, date, who and source. */
export function PropertyHistoryPanel({ object, recordId, name, onClose, onRestored }: { object: Obj; recordId: string; name: string; onClose: () => void; onRestored?: () => void }) {
  const q = useQuery({ queryKey: [object, recordId, 'history'], queryFn: () => api<{ history: Array<{ id: string; property: string; oldValue: string | null; newValue: string | null; source: string; changedAt: string; changedBy: string | null }> }>(`/api/records/${object}/${recordId}/history`) });
  const [term, setTerm] = useState('');
  const [prop, setProp] = useState<string | null>(null);
  const rows = (q.data?.history ?? []).filter((h) => (!prop || h.property === prop) && (!term || `${t.props[h.property] ?? h.property} ${h.newValue ?? ''} ${h.oldValue ?? ''}`.toLowerCase().includes(term.toLowerCase())));
  const props = [...new Set((q.data?.history ?? []).map((h) => h.property))];
  return (
    <Panel title={t.historyTitle(name)} onClose={onClose}>
      <div className="rh-filters">
        <Textfield isCompact aria-label={t.search} placeholder={t.search} value={term} onChange={(e) => setTerm(e.currentTarget.value)} />
        <SelectField id="rh-prop" label={t.property} hideLabel clearable placeholder={t.allProperties} value={prop} options={props.map((p) => ({ key: p, label: t.props[p] ?? p }))} onChange={setProp} />
      </div>
      {q.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="muted">{t.noHistory}</p>
      ) : (
        <table className="dtable is-compact">
          <thead>
            <tr>
              <th>{t.property}</th>
              <th>{t.changedTo}</th>
              <th>{t.date}</th>
              <th>{t.source}</th>
              <th aria-label={t.restore} />
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.id}>
                <td>{t.props[h.property] ?? h.property}</td>
                <td title={h.oldValue ? t.was(h.oldValue) : undefined}>
                  {h.newValue ?? t.empty}
                  <span className="cell-sub">{t.was(h.oldValue ?? t.empty)}</span>
                </td>
                <td>{formatDateTime(h.changedAt)}</td>
                <td>{t.sources[h.source]?.(h.changedBy ?? '—') ?? h.source}</td>
                <td>
                  {RESTORABLE.has(h.property) && (
                    <Button
                      appearance="subtle"
                      spacing="compact"
                      onClick={async () => {
                        await api(`/api/${object}/${recordId}`, { method: 'PATCH', quiet: true, json: { [h.property]: h.oldValue } });
                        toast(t.restoredValue(t.props[h.property] ?? h.property), { kind: 'success' });
                        onRestored?.();
                        onClose();
                      }}
                    >
                      {t.restore}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
