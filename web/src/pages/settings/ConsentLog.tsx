import Button from '@atlaskit/button/new';
import DownloadIcon from '@atlaskit/icon/core/download';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { ConsentTag } from '../../components/Consent';
import { WordingFields } from '../../components/ConsentFields';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import type { ConsentLine } from '../../lib/consent';
import { formatDateTime, formatPhone } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.consent;
const PAGE = 50;
interface Row extends ConsentLine {
  phone: string | null;
  email: string | null;
  leadId: string | null;
  contactId: string | null;
  name: string | null;
}
interface Log {
  rows: Row[];
  total: number;
  wording: { notice?: string | null; offers?: string | null };
}

/** Settings > Data and privacy: the words on the firm's forms, and everyone's consent in one list. */
export function ConsentSettings({ download }: { download: (path: string, name: string) => Promise<void> }) {
  const { can } = useSession();
  const [f, setF] = useState({ q: '', purpose: '', agreed: '', way: '', page: 1 });
  const filters = useDeferredValue(f);
  const query = new URLSearchParams(Object.entries(filters).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))).toString();
  const q = useQuery({ queryKey: ['consents', query], queryFn: () => api<Log>(`/api/consents?${query}`), placeholderData: keepPreviousData });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { rows, total, wording } = q.data;
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...patch }));
  const pick = (key: 'purpose' | 'agreed' | 'way', any: string, options: Array<[string, string]>) => {
    const all = [{ value: '', label: any }, ...options.map(([value, label]) => ({ value, label }))];
    return (
      <div className="toolbar-select">
        <Select aria-label={any} spacing="compact" options={all} value={all.find((o) => o.value === f[key])} onChange={(o) => set({ [key]: o?.value ?? '' })} />
      </div>
    );
  };
  const filtered = Boolean(f.q || f.purpose || f.agreed || f.way);
  return (
    <>
      {can('settings.workspace') && <Wording key={JSON.stringify(wording)} wording={wording} />}
      <Panel
        title={t.logTitle}
        actions={
          <Button iconBefore={DownloadIcon} spacing="compact" isDisabled={!total} onClick={() => void download(`/api/consents/export?${query}`, 'consent-log.csv')}>
            {t.download}
          </Button>
        }
      >
        <div className="stack">
          <p className="muted">{t.logBody}</p>
          <div className="toolbar">
            <div className="toolbar-search">
              <Textfield isCompact aria-label={t.search} placeholder={t.search} value={f.q} onChange={(e) => set({ q: e.currentTarget.value })} />
            </div>
            {pick('purpose', t.anyPurpose, [['contact', t.purpose.contact], ['offers', t.purpose.offers]])}
            {pick('agreed', t.anyAnswer, [['yes', t.state.agreed], ['no', t.state.stopped]])}
            {pick('way', t.anyWay, Object.entries(t.ways))}
          </div>
          <ErrorNotice error={q.error} />
          {!rows.length ? (
            <p className="muted">{filtered ? t.noMatch : t.empty}</p>
          ) : (
            <ul className="row-list" aria-label={t.logTitle}>
              {rows.map((x) => {
                const name = x.name ?? x.phone ?? x.email ?? t.erased;
                const to = x.contactId ? `/app/contacts/${x.contactId}` : x.leadId ? `/app/leads/${x.leadId}` : null;
                return (
                  <li key={x.id} className="cmp-choice">
                    <span className="cmp-choice-text">
                      {to ? <Link to={to}>{name}</Link> : name}
                      <span className="muted">{[x.phone && formatPhone(x.phone), t.purpose[x.purpose]].filter(Boolean).join(' · ')}</span>
                      <span className="muted">{[`${t.ways[x.way] ?? x.way}${x.place ? ` (${x.place})` : ''}`, formatDateTime(x.givenAt), x.by && t.by(x.by)].filter(Boolean).join(', ')}</span>
                      {x.told && <span className="consent-told">{x.told}</span>}
                    </span>
                    <ConsentTag state={x.agreed ? 'agreed' : 'stopped'} />
                  </li>
                );
              })}
            </ul>
          )}
          {total > PAGE && (
            <div className="quick-actions">
              <span className="muted">{t.page((f.page - 1) * PAGE + 1, Math.min(total, f.page * PAGE), total)}</span>
              <Button spacing="compact" isDisabled={f.page === 1} onClick={() => set({ page: f.page - 1 })}>
                {t.prev}
              </Button>
              <Button spacing="compact" isDisabled={f.page * PAGE >= total} onClick={() => set({ page: f.page + 1 })}>
                {t.next}
              </Button>
            </div>
          )}
        </div>
      </Panel>
    </>
  );
}

function Wording({ wording }: { wording: Log['wording'] }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState(wording.notice ?? '');
  const [offers, setOffers] = useState(wording.offers ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <Panel title={t.wordingTitle}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api('/api/consents/wording', { method: 'PUT', json: { notice: notice || null, offers: offers || null } });
            await queryClient.invalidateQueries({ queryKey: ['consents'] });
            toast(t.wordingSaved, { kind: 'success' });
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">{t.wordingBody}</p>
        <ErrorNotice error={error} />
        <WordingFields id="firm" notice={notice} offers={offers} onNotice={setNotice} onOffers={setOffers} />
        <div className="form-actions">
          <Button type="submit" appearance="primary" isLoading={busy}>
            {labels.common.save}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
