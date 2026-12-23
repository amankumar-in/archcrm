import { useChanged, useUnsaved } from '../../components/Unsaved';
import Button, { IconButton } from '../../ui/Button';
import { EditIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { api } from '../../lib/api';
import { labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';

const a = labels.adLabels;

interface AdLabel {
  kind: 'campaign' | 'ad' | 'form';
  name: string;
  leads: number;
  service: string | null;
}

/** Every campaign, ad and form that has sent a lead, with the organization's own name and service for each. */
export function AdLabels() {
  const q = useQuery({ queryKey: ['ad-labels'], queryFn: () => api<{ items: AdLabel[] }>('/api/ad-labels') });
  const options = useLeadOptions().data;
  const [editing, setEditing] = useState<AdLabel | null>(null);
  const items = q.data?.items ?? [];
  if (!q.isError && !items.length) return null;
  return (
    <Panel title={a.title}>
      <p className="muted">{a.intro}</p>
      <ErrorNotice error={q.error} />
      <ul className="source-rows">
        {items.map((x) => (
          <li key={`${x.kind}:${x.name}`} className="source-row">
            <span className="source-row-main">
              <span className="source-row-name">{x.name}</span>
              <span className="source-row-meta">
                <Lozenge>{a.kinds[x.kind]}</Lozenge>
                <span>{labels.capture.leadsReceived(x.leads)}</span>
                <span>{x.service ? labelOf(options?.services, x.service) : a.noService}</span>
              </span>
            </span>
            <IconButton appearance="subtle" icon={EditIcon} label={a.edit(x.name)} onClick={() => setEditing(x)} />
          </li>
        ))}
      </ul>
      <ModalTransition>{editing && <EditDialog item={editing} onClose={() => setEditing(null)} />}</ModalTransition>
    </Panel>
  );
}

function EditDialog({ item, onClose }: { item: AdLabel; onClose: () => void }) {
  const queryClient = useQueryClient();
  const options = useLeadOptions().data;
  const [name, setName] = useState(item.name);
  const [service, setService] = useState(item.service);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { changed } = useChanged([name, service]);
  const unsaved = useUnsaved(changed && !busy);
  const cancel = () => void unsaved.leave(onClose);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/ad-labels', { method: 'PUT', json: { kind: item.kind, current: item.name, name, service } });
      await Promise.all(['ad-labels', 'leads', 'lead'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
      onClose();
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={cancel} width="small">
      <ModalHeader hasCloseButton>
        <ModalTitle>{a.dialog[item.kind]}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="ad-name" label={a.name} required value={name} onChange={setName} hint={a.nameHint} />
          <SelectField id="ad-service" label={a.service} options={options?.offered.services ?? []} value={service} onChange={setService} clearable hint={a.serviceHint} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={cancel}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isLoading={busy} isDisabled={!name.trim()} onClick={save}>
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
