import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextField } from '../../components/fields';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import Button from '../../ui/Button';

const t = labels.pipelineView;

/** A new pipeline needs only a name; it starts with the usual stages. */
export function NewPipeline({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <Window onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.newPipeline}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="new-pipeline" label={t.newPipelineName} required value={name} onChange={setName} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isDisabled={!name.trim()}
          onClick={async () => {
            try {
              const res = await api<{ pipeline: { id: string } }>('/api/pipelines', { method: 'POST', json: { name: name.trim() } });
              await Promise.all([queryClient.invalidateQueries({ queryKey: ['lead-path'] }), queryClient.invalidateQueries({ queryKey: ['pipelines'] })]);
              onCreated(res.pipeline.id);
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </Window>
  );
}
