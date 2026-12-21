import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import CrossIcon from '@atlaskit/icon/core/cross';
import EditIcon from '@atlaskit/icon/core/edit';
import Popup from '@atlaskit/popup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loading } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { dealNumber, inrShort, type DealCard, type Pipeline } from '../../lib/deals';
import { formatDate, formatDateTime, useMembers } from '../../lib/leads';

const t = labels.dealList;

/** Pipedrive's hovercard on a deal title: value, person, close date, a progress bar and Pipeline → Stage. */
export function DealHoverCard({ deal, pipeline, children }: { deal: DealCard; pipeline: Pipeline; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const show = (on: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(on), on ? 350 : 150);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const open_ = pipeline.stages.filter((s) => s.kind === 'open');
  const at = open_.findIndex((s) => s.id === deal.stageId);
  const stage = pipeline.stages.find((s) => s.id === deal.stageId);
  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-start"
      shouldRenderToParent={false}
      content={() => (
        <div className="dhc" onMouseEnter={() => show(true)} onMouseLeave={() => show(false)} onClick={(e) => e.stopPropagation()}>
          <strong>{deal.name}</strong>
          <dl className="details">
            <dt>{t.value}</dt>
            <dd>{deal.value != null ? inrShort(deal.value) : '—'}</dd>
            <dt>{t.person}</dt>
            <dd>{deal.clientName ?? '—'}</dd>
            <dt>{t.close}</dt>
            <dd>{deal.expectedCloseDate ? formatDate(deal.expectedCloseDate) : '—'}</dd>
          </dl>
          <span className="dhc-bar" aria-hidden="true">
            {open_.map((s, i) => (
              <span key={s.id} className={i <= at || stage?.kind === 'won' ? 'is-on' : ''} />
            ))}
          </span>
          <span className="dhc-path">{`${pipeline.name} → ${stage?.name ?? ''}`}</span>
        </div>
      )}
      trigger={(props) => (
        <span {...props} className="dhc-trigger" onMouseEnter={() => show(true)} onMouseLeave={() => show(false)} onFocus={() => setOpen(true)} onBlur={() => show(false)}>
          {children}
        </span>
      )}
    />
  );
}

/** Pipedrive's pencil on a list cell: shows on row hover, opens a small editor for that one value. */
export function InlineEdit({ label, display, type = 'text', initial, onSave }: { label: string; display: ReactNode; type?: 'text' | 'date'; initial: string; onSave: (v: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <span className="ie-cell">
      <span className="ie-value">{display}</span>
      <Popup
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="bottom-start"
        content={() => (
          <form
            className="ie-form"
            // React passes clicks from this popup up to the table row, which would open the deal.
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onSave(v);
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            <TextField id={`ie-${label}`} label={label} type={type} value={v} onChange={setV} />
            <span className="ie-actions">
              <Button appearance="subtle" spacing="compact" onClick={() => setOpen(false)}>{labels.common.cancel}</Button>
              <Button appearance="primary" spacing="compact" type="submit" isLoading={busy}>{labels.common.save}</Button>
            </span>
          </form>
        )}
        trigger={(props) => (
          <IconButton
            {...props}
            appearance="subtle"
            spacing="compact"
            icon={EditIcon}
            label={t.editField(label)}
            onClick={(e) => {
              e.stopPropagation();
              setV(initial);
              setOpen(!open);
            }}
          />
        )}
      />
    </span>
  );
}

const KEEP = '__keep';

/** Pipedrive's Bulk edit panel: every field starts at "Keep current value"; only fields that are changed are saved. */
export function BulkEditPanel({ deals, pipeline, onClose }: { deals: DealCard[]; pipeline: Pipeline; onClose: (saved: boolean) => void }) {
  const queryClient = useQueryClient();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [owner, setOwner] = useState<string>(KEEP);
  const [stage, setStage] = useState<string>(KEEP);
  const [close, setClose] = useState('');
  const [keepClose, setKeepClose] = useState(true);
  const [busy, setBusy] = useState(false);
  const keep = { key: KEEP, label: t.keep };
  const save = async () => {
    const json: Record<string, unknown> = {};
    if (owner !== KEEP) json.ownerId = owner || null;
    if (!keepClose) json.expectedCloseDate = close || null;
    setBusy(true);
    try {
      for (const x of deals) {
        const isOpen = pipeline.stages.find((s) => s.id === x.stageId)?.kind === 'open';
        const body = { ...json, ...(stage !== KEEP && isOpen ? { stageId: stage } : {}) };
        if (Object.keys(body).length) await api(`/api/deals/${x.id}`, { method: 'PATCH', quiet: true, json: body });
      }
      await queryClient.invalidateQueries({ queryKey: ['deals'] });
      toast(t.bulkSaved(deals.length), { kind: 'success' });
      onClose(true);
    } finally {
      setBusy(false);
    }
  };
  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose(false)}>
      <section className="side-panel" role="dialog" aria-modal="true" aria-label={t.bulkEditTitle(deals.length)}>
        <header className="side-panel-head">
          <h2>{t.bulkEditTitle(deals.length)}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={() => onClose(false)} />
        </header>
        <div className="side-panel-body">
          <SelectField id="be-owner" label={t.owner} value={owner} options={[keep, ...members.map((m) => ({ key: m.userId, label: m.name }))]} onChange={(v) => setOwner(v ?? KEEP)} />
          <SelectField id="be-stage" label={t.stage} hint={t.stageHint} value={stage} options={[keep, ...pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, label: s.name }))]} onChange={(v) => setStage(v ?? KEEP)} />
          <Checkbox label={t.keepClose} isChecked={keepClose} onChange={(e) => setKeepClose(e.currentTarget.checked)} />
          {!keepClose && <TextField id="be-close" label={t.close} type="date" value={close} onChange={setClose} hint={t.closeHint} />}
        </div>
        <footer className="side-panel-foot">
          <span className="spacer" />
          <Button appearance="subtle" onClick={() => onClose(false)}>{labels.common.cancel}</Button>
          <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{t.saveN(deals.length)}</Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

/** Pipedrive's Restore data for deals: deleted in the last 30 days, who deleted them and when, restore selected. */
export function RestoreDealsPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['deals', 'deleted'], queryFn: () => api<{ deals: Array<{ id: string; number: number; name: string; deletedAt: string; deletedBy: string | null }> }>('/api/deals/deleted') });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const rows = q.data?.deals ?? [];
  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="side-panel" role="dialog" aria-modal="true" aria-label={t.restoreTitle}>
        <header className="side-panel-head">
          <h2>{t.restoreTitle}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="side-panel-body">
          <p className="cf-scope">{t.restoreIntro}</p>
          {q.isPending ? (
            <Loading />
          ) : rows.length === 0 ? (
            <p className="muted">{t.nothingDeleted}</p>
          ) : (
            <ul className="cf-list">
              {rows.map((r) => (
                <li key={r.id}>
                  <Checkbox
                    label={`${dealNumber(r.number)} ${r.name}`}
                    isChecked={picked.has(r.id)}
                    onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })}
                  />
                  <span className="cf-scope">{t.deletedBy(r.deletedBy ?? '—', formatDateTime(r.deletedAt))}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <footer className="side-panel-foot">
          <span className="spacer" />
          <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          <Button
            appearance="primary"
            isDisabled={!picked.size}
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              const res = await api<{ restored: number; skipped: string[] }>('/api/deals/restore', { method: 'POST', quiet: true, json: { ids: [...picked] } });
              await queryClient.invalidateQueries({ queryKey: ['deals'] });
              toast(t.restored(res.restored, res.skipped), { kind: res.skipped.length ? 'warning' : 'success' });
              setBusy(false);
              onClose();
            }}
          >
            {t.restoreN(picked.size)}
          </Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
