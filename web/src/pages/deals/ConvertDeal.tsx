import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { usePipelines } from '../../lib/deals';
import { formatDateTime, labelOf, useLeadOptions, type Lead } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';

const d = labels.deals;
const c = labels.convertDeal;

/**
 * Convert a lead to a deal, from the lead or from its finished site visit. The stages are shown as choices before the
 * deal exists, the value can be typed as "12 lakh" and is said back, and the lead's planned follow-up is carried to
 * the deal as a task instead of being lost.
 */
export function ConvertDeal({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  const lead = useQuery({ queryKey: ['lead', leadId], queryFn: () => api<{ lead: Lead }>(`/api/leads/${leadId}`) });
  const options = useLeadOptions().data;
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader hasCloseButton>
        <ModalTitle>{d.convertTitle}</ModalTitle>
      </ModalHeader>
      {lead.data && options ? <Form lead={lead.data.lead} onClose={onClose} /> : <ModalBody>{lead.error ? <ErrorNotice error={lead.error} /> : <Loading />}</ModalBody>}
    </ModalDialog>
  );
}

function Form({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { workspace } = useSession();
  const options = useLeadOptions().data!;
  const pipelines = usePipelines().data?.pipelines ?? [];
  const detail = [labelOf(options.configurations, lead.configuration), labelOf(options.services, lead.service)].filter(Boolean).join(' ');
  const [name, setName] = useState(detail ? `${lead.name}, ${detail}` : lead.name);
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [stageId, setStageId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const pipeline = pipelines.find((p) => p.id === pipelineId) ?? pipelines[0];
  const openStages = (pipeline?.stages ?? []).filter((s) => s.kind === 'open');
  const stage = openStages.find((s) => s.id === stageId) ?? openStages[0];
  const budget = labelOf(options.budgets, lead.budget);
  return (
    <>
      <ModalBody>
        <div className="create-form">
          <p className="t-detail">{c.body}</p>
          <ErrorNotice error={error} />
          <TextField id="cv-name" label={d.name} required value={name} onChange={setName} hint={d.nameHint} />
          {pipelines.length > 1 && <SelectField id="cv-pipeline" label={d.pipeline} options={pipelines.map((p) => ({ key: p.id, label: p.name }))} value={pipeline?.id ?? null} onChange={(v) => { setPipelineId(v); setStageId(null); }} inModal />}
          <div className="field" role="group" aria-labelledby="cv-stage">
            <span className="field-label" id="cv-stage">{d.stage}</span>
            <span className="chips">
              {openStages.map((s) => (
                <button key={s.id} type="button" className="chip" aria-pressed={stage?.id === s.id} onClick={() => setStageId(s.id)}>{s.name}</button>
              ))}
            </span>
          </div>
          <div className="cv-value">
            <MoneyField id="cv-value" label={workspace?.dealValueIncludesGst ? c.valueWithGst : c.valueBeforeGst} value={value} onChange={setValue} hint={budget ? `${labels.leads.budget}: ${budget}. ${c.valueHint}` : c.valueHint} />
          </div>
          <p className="t-detail cv-follow">{lead.nextFollowUpAt ? c.followKept(formatDateTime(lead.nextFollowUpAt)) : c.followNone}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!name.trim() || !stage}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const res = await api<{ deal: { id: string } }>(`/api/leads/${lead.id}/convert`, { method: 'POST', quiet: true, json: { name: name.trim(), stageId: stage!.id, value: value ? Number(value) || null : null } });
              await Promise.all(['leads', 'deals', 'dashboard', 'journey', 'menu-counts', 'task-board'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
              navigate(`/app/pipeline/${res.deal.id}`);
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {c.submit}
        </Button>
      </ModalFooter>
    </>
  );
}
