import { useUnsaved } from '../../components/Unsaved';
import Button from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { AddIcon, ArrowRightIcon } from '../../ui/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { statusAppearance, useLeadSources, type CaptureKind, type LeadSource } from '../../lib/lead-sources';
import { labels } from '../../labels';
import { AdLabels } from './AdLabels';
import { BackToSettings } from './SettingsHome';

const c = labels.capture;
const groupOrder: CaptureKind['group'][] = ['ads', 'website', 'marketplace', 'other'];

function SourceRow({ source }: { source: LeadSource }) {
  return (
    <li>
      <Link to={`/app/settings/lead-sources/${source.id}`} className="source-row">
        <span className="source-row-main">
          <span className="source-row-name">{source.name}</span>
          <span className="source-row-meta">
            <Lozenge appearance={statusAppearance[source.status]}>{c.status[source.status]}</Lozenge>
            <span>{c.leadsReceived(source.leadCount)}</span>
            {source.lastLeadAt && <span>{`${c.lastLead} ${formatDateTime(source.lastLeadAt)}`}</span>}
          </span>
        </span>
        <ArrowRightIcon label="" color="currentColor" />
      </Link>
    </li>
  );
}

export function LeadSources() {
  const query = useLeadSources();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  // Name a source before it is saved, so cancelling leaves nothing behind.
  const [naming, setNaming] = useState<{ kind: CaptureKind; name: string } | null>(null);

  const unsaved = useUnsaved(naming !== null && naming.name !== naming.kind.label);
  const cancel = () => void unsaved.leave(() => setNaming(null));
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorNotice error={query.error} />;
  const { kinds, sources, hasAssignmentRules } = query.data;

  const add = async (kind: CaptureKind, name?: string) => {
    setAdding(kind.key);
    setError(null);
    try {
      const res = await api<{ source: LeadSource; apiKey: string | null }>('/api/lead-sources', { method: 'POST', json: { kind: kind.key, ...(name ? { name } : {}) } });
      await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
      // The API key is shown once, on the next screen.
      navigate(`/app/settings/lead-sources/${res.source.id}`, { state: res.apiKey ? { apiKey: res.apiKey } : null });
    } catch (err) {
      setError(err as Error);
    } finally {
      setAdding(null);
    }
  };

  return (
    <>
      <BackToSettings />
      <PageHeader title={c.title} />
      <div className="stack">
        <ErrorNotice error={error} />
        {sources.length > 0 && !hasAssignmentRules && (
          <p className="text-warning">
            {`${c.noAssignment} `}
            <Link to="/app/settings/lead-assignment">{c.setUpAssignment}</Link>
          </p>
        )}
        {/* What the firm has comes first; what it could add is a list of names. Each source's own page explains it. */}
        {sources.length > 0 && (
          <Panel title={c.yours}>
            <ul className="source-rows">
              {sources.map((s) => (
                <SourceRow key={s.id} source={s} />
              ))}
            </ul>
          </Panel>
        )}
        <Panel title={c.addSource}>
          {groupOrder.map((group) => {
            const open = kinds.filter((k) => k.group === group && !(k.single && sources.some((s) => s.kind === k.key)));
            if (!open.length) return null;
            return (
              <div key={group} className="source-kind">
                <h3 className="source-kind-name">{c.groups[group]}</h3>
                <span className="quick-actions">
                  {open.map((kind) => (
                    <Button key={kind.key} iconBefore={AddIcon} onClick={() => (kind.single ? void add(kind) : setNaming({ kind, name: kind.label }))} isLoading={adding === kind.key}>
                      {kind.label}
                    </Button>
                  ))}
                </span>
              </div>
            );
          })}
        </Panel>
        <AdLabels />
      </div>
      {naming && (
        <ModalDialog onClose={cancel} width="small">
          <ModalHeader>
            <ModalTitle>{c.nameTitle(naming.kind.label)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="form">
              <TextField id="ls-name" label={c.nameLabel} required value={naming.name} onChange={(name) => setNaming({ ...naming, name })} hint={c.nameHint} />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={cancel}>
              {labels.common.cancel}
            </Button>
            <Button
              appearance="primary"
              isDisabled={!naming.name.trim()}
              isLoading={adding === naming.kind.key}
              onClick={() => {
                const { kind, name } = naming;
                unsaved.release();
                setNaming(null);
                void add(kind, name.trim());
              }}
            >
              {c.addSource}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}
