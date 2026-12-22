import Button from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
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
      <PageHeader title={c.title} description={c.intro} />
      <div className="stack">
        <ErrorNotice error={error} />
        {sources.length > 0 && !hasAssignmentRules && (
          <SectionMessage appearance="information">
            <p>{c.noAssignment}</p>
            <p>
              <Link to="/app/settings/lead-assignment">{c.setUpAssignment}</Link>
            </p>
          </SectionMessage>
        )}
        {groupOrder.map((group) => (
          <Panel key={group} title={c.groups[group]}>
            <ul className="source-kinds">
              {kinds
                .filter((k) => k.group === group)
                .map((kind) => {
                  const mine = sources.filter((s) => s.kind === kind.key);
                  const canAdd = !(kind.single && mine.length);
                  return (
                    <li key={kind.key} className="source-kind">
                      <div className="source-kind-head">
                        <span className="source-kind-text">
                          <span className="source-kind-name">{kind.label}</span>
                          <span className="source-kind-body">{kind.api}</span>
                        </span>
                        {canAdd && (
                          <Button onClick={() => (kind.single ? void add(kind) : setNaming({ kind, name: kind.label }))} isLoading={adding === kind.key}>
                            {mine.length ? c.addAnother : c.add}
                          </Button>
                        )}
                      </div>
                      {mine.length > 0 && (
                        <ul className="source-rows">
                          {mine.map((s) => (
                            <SourceRow key={s.id} source={s} />
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
            </ul>
          </Panel>
        ))}
        <AdLabels />
      </div>
      {naming && (
        <ModalDialog onClose={() => setNaming(null)} width="small">
          <ModalHeader>
            <ModalTitle>{c.nameTitle(naming.kind.label)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="form">
              <TextField id="ls-name" label={c.nameLabel} required value={naming.name} onChange={(name) => setNaming({ ...naming, name })} hint={c.nameHint} />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setNaming(null)}>
              {labels.common.cancel}
            </Button>
            <Button
              appearance="primary"
              isDisabled={!naming.name.trim()}
              isLoading={adding === naming.kind.key}
              onClick={() => {
                const { kind, name } = naming;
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
