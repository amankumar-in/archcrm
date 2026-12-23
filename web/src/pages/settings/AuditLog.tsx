import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import { PersonSelect } from '../../components/People';
import { DownloadIcon } from '../../ui/icons';
import { TextSelect } from '../../components/TextSelect';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { DataTable, type Column } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatDateTime} from '../../lib/leads';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { ConsentSettings } from './ConsentLog';

const t = labels.audit;
interface Entry {
  id: string;
  at: string;
  userId: string | null;
  who: string | null;
  action: string;
  target: string | null;
  ip: string | null;
  support: boolean;
}

/** Settings > Audit log (plan section 5): settings and access changes, deletions and sign-ins by the firm's people. */
export function AuditLog() {
  const [kind, setKind] = useState<'all' | 'changes' | 'signins' | 'deletions' | 'support'>('all');
  const [days, setDays] = useState(30);
  const [userId, setUserId] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['audit', kind, days, userId], queryFn: () => api<{ entries: Entry[] }>(`/api/audit?kind=${kind}&days=${days}${userId ? `&userId=${userId}` : ''}`) });
  const what = (e: Entry) => {
    const [area, verb] = e.action.split('.');
    if (e.action === 'signin') return t.signin;
    if (area === 'firm' && verb === 'post') return `${t.verbs.patch} ${t.areas.firm}`;
    if (area === 'import') return verb === 'undone' ? t.importUndone : t.imported;
    if (area === 'support') return verb === 'started' ? t.supportStarted : t.supportEnded;
    if (t.lines[e.action]) return t.lines[e.action]!;
    return `${t.verbs[verb as 'post'] ?? verb} ${t.areas[area as 'roles'] ?? (area ?? '').replaceAll(/[-_]/g, ' ')}`;
  };
  const who = (e: Entry) => (e.support ? t.supportFor(e.who ?? '') : (e.who ?? ''));
  const isMobile = useIsMobile();
  // A phone has no width for four columns: each entry is what happened and to what, then who and when.
  const phoneColumns: Array<Column<Entry>> = [
    { key: 'at', label: t.colWhen, fixed: true, value: (e) => e.at, render: (e) => <><span className="cell-main">{what(e)}{e.target ? `: ${e.target}` : ''}</span><span className="cell-sub">{who(e)} · {formatDateTime(e.at)}</span></> },
  ];
  const columns: Array<Column<Entry>> = [
    { key: 'at', label: t.colWhen, fixed: true, render: (e) => <span className="nowrap">{formatDateTime(e.at)}</span>, value: (e) => e.at },
    { key: 'who', label: t.colWho, render: (e) => who(e), value: (e) => who(e) },
    { key: 'what', label: t.colWhat, render: (e) => what(e), value: (e) => what(e) },
    { key: 'target', label: t.colTarget, render: (e) => e.target ?? '', value: (e) => e.target ?? '' },
  ];
  const kinds = (['all', 'changes', 'deletions', 'signins', 'support'] as const).map((k) => ({ key: k, label: t.kinds[k] }));
  const dayOptions = [7, 30, 90, 365].map((d) => ({ key: String(d), label: t.lastDays(d) }));
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      <div className="hstack">
        <TextSelect label={t.kind} options={kinds} value={kind} onChange={setKind} />
        <TextSelect label={t.period} options={dayOptions} value={String(days)} onChange={(v) => setDays(Number(v))} />
        <PersonSelect inline label={t.person} clearable placeholder={t.everyone} value={userId} onChange={setUserId} />
      </div>
      {q.isPending ? <Loading /> : q.error ? <ErrorNotice error={q.error} /> : <DataTable id="audit" rows={q.data.entries} columns={isMobile ? phoneColumns : columns} rowKey={(e) => e.id} noun={t.count} exportName="audit-log" selectable={false} empty={<p className="muted">{t.empty}</p>} />}
    </>
  );
}

/** Settings > Data and privacy (DPDP Act 2023): take all the firm's data, and how person requests work. */
export function DataPrivacy() {
  const [busy, setBusy] = useState(false);
  const { can, role } = useSession();
  const save = async (path: string, name: string) => {
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}${path}`, { credentials: 'include', headers: { 'x-workspace-id': activeWorkspace.get() ?? '' } });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? t.exportFailed);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? name;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast((e as Error).message, { kind: 'error' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.privacyTitle} />
      <div className="lgrid lgrid-2">
        <Panel title={t.exportTitle}>
          <div className="stack">
            <p>{t.exportBody}</p>
            <div>
              <Button iconBefore={DownloadIcon} isLoading={busy} onClick={() => void save('/api/privacy/export', 'archcrm-export.json')}>{t.exportButton}</Button>
            </div>
          </div>
        </Panel>
        <Panel title={t.requestsTitle}>
          <div className="stack">
            <p>{t.requestsBody}</p>
            <p className="muted">{t.retention}</p>
          </div>
        </Panel>
      </div>
      {can('data.export') && role?.recordAccess === 'all' && (
        <div className="stack consent-settings">
          <ConsentSettings download={save} />
        </div>
      )}
    </>
  );
}
