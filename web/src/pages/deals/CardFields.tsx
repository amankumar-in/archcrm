import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import CrossIcon from '@atlaskit/icon/core/cross';
import Textfield from '@atlaskit/textfield';
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../../labels';

const t = labels.cardFields;

/** Fields a deal card can show besides its title (always on). Grouped as Pipedrive's Deal and Person tabs. */
export const CARD_FIELDS = {
  deal: ['value', 'owner', 'number', 'close', 'age', 'created', 'service', 'source'],
  person: ['client', 'home', 'place', 'phone'],
} as const;
export type CardField = (typeof CARD_FIELDS)['deal'][number] | (typeof CARD_FIELDS)['person'][number];
export const DEFAULT_CARD_FIELDS: CardField[] = ['client', 'home', 'place', 'owner', 'value'];
export const MAX_CARD_FIELDS = 7;

const key = (pipelineId: string) => `archcrm.cardFields.${pipelineId}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** This person's card fields for one pipeline (Pipedrive: "applies only to you"), kept in this browser. */
export function useCardFields(pipelineId: string): CardField[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key(pipelineId)));
  if (!raw) return DEFAULT_CARD_FIELDS;
  try {
    return (JSON.parse(raw) as CardField[]).slice(0, MAX_CARD_FIELDS);
  } catch {
    return DEFAULT_CARD_FIELDS;
  }
}
function saveCardFields(pipelineId: string, fields: CardField[] | null) {
  if (fields) localStorage.setItem(key(pipelineId), JSON.stringify(fields));
  else localStorage.removeItem(key(pipelineId));
  listeners.forEach((fn) => fn());
}

export const CardFieldsContext = createContext<CardField[]>(DEFAULT_CARD_FIELDS);
export const useCardFieldsInBoard = () => useContext(CardFieldsContext);

/**
 * Pipedrive's "Customize deal cards" panel (pipeline-deals.md 6.9): applies to this pipeline and only to you; search;
 * "Visible on deal card (n/7)" with the title always shown; available fields under Deal and Person tabs;
 * Default, Cancel and Save.
 */
export function CardFieldsPanel({ pipelineId, pipelineName, onClose }: { pipelineId: string; pipelineName: string; onClose: () => void }) {
  const current = useCardFields(pipelineId);
  const [picked, setPicked] = useState<CardField[]>(current);
  const [tab, setTab] = useState<'deal' | 'person'>('deal');
  const [q, setQ] = useState('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const match = (f: CardField) => (t.fields[f] ?? f).toLowerCase().includes(q.trim().toLowerCase());
  const toggle = (f: CardField) => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : p.length >= MAX_CARD_FIELDS ? p : [...p, f]));
  const full = picked.length >= MAX_CARD_FIELDS;

  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="side-panel cf-panel" role="dialog" aria-modal="true" aria-label={t.title}>
        <header className="side-panel-head">
          <h2>{t.title}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="side-panel-body">
          <p className="cf-scope">{t.scope(pipelineName)}</p>
          <Textfield isCompact aria-label={t.search} placeholder={t.search} value={q} onChange={(e) => setQ(e.currentTarget.value)} />
          <h3 className="cf-heading">{t.visible(picked.length + 1, MAX_CARD_FIELDS + 1)}</h3>
          <ul className="cf-list">
            <li>
              <Checkbox label={t.titleField} isChecked isDisabled />
            </li>
            {picked.filter(match).map((f) => (
              <li key={f}>
                <Checkbox label={t.fields[f]} isChecked onChange={() => toggle(f)} />
              </li>
            ))}
          </ul>
          <h3 className="cf-heading">{t.available}</h3>
          <div className="cf-tabs" role="tablist">
            {(['deal', 'person'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
                {t.tabs[k]}
              </button>
            ))}
          </div>
          <ul className="cf-list">
            {CARD_FIELDS[tab]
              .filter((f) => !picked.includes(f) && match(f))
              .map((f) => (
                <li key={f}>
                  <Checkbox label={t.fields[f]} isChecked={false} isDisabled={full} onChange={() => toggle(f)} />
                </li>
              ))}
          </ul>
          {full && <p className="cf-scope">{t.maxReached(MAX_CARD_FIELDS + 1)}</p>}
        </div>
        <footer className="side-panel-foot">
          <Button appearance="subtle" onClick={() => setPicked(DEFAULT_CARD_FIELDS)}>{t.default}</Button>
          <span className="spacer" />
          <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          <Button appearance="primary" onClick={() => { saveCardFields(pipelineId, picked); onClose(); }}>{labels.common.save}</Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
