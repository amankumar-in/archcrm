import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { RadioGroup } from '@atlaskit/radio';
import { useState } from 'react';
import { labels } from '../labels';
import { api } from '../lib/api';
import { useSession } from '../session/SessionProvider';
import { ErrorNotice } from './common';
import type { SavedView } from './DataTable';
import { TextField } from './fields';
import { PeopleField } from './People';
import { toast } from './Toast';

const t = labels.table;
type Who = 'me' | 'some' | 'everyone';

/** Name a view and choose who sees it: only me, chosen teams and people, or everyone (HubSpot's and Zoho CRM's views). */
export function ViewDialog({ module, view, query, onClose, onSaved }: { module: string; view?: SavedView; query: string; onClose: () => void; onSaved: (v: SavedView) => Promise<unknown> }) {
  const { can, user } = useSession();
  const [name, setName] = useState(view?.name ?? '');
  const [who, setWho] = useState<Who>(view?.shared ? 'everyone' : view?.sharedWith.length ? 'some' : 'me');
  const [people, setPeople] = useState(view?.sharedWith ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const everyone = can('settings.workspace') || Boolean(view?.shared);
  return (
    <ModalDialog onClose={onClose} width="small">
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (who === 'some' && !people.length) return setError(new Error(t.shareNobody));
          setBusy(true);
          setError(null);
          try {
            const json = { name: name.trim(), shared: who === 'everyone', sharedWith: who === 'some' ? people : [] };
            const res = view ? await api<{ view: SavedView }>(`/api/views/${view.id}`, { method: 'PATCH', json }) : await api<{ view: SavedView }>('/api/views', { method: 'POST', json: { ...json, module, query } });
            await onSaved(res.view);
            toast(t.viewSaved(json.name), { kind: 'success' });
            onClose();
          } catch (err) {
            setError(err as Error);
            setBusy(false);
          }
        }}
      >
        <ModalHeader>
          <ModalTitle>{view ? t.editViewTitle(view.name) : t.newViewTitle}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <div className="stack">
            <TextField id="view-name" label={t.viewName} required value={name} onChange={setName} />
            <fieldset className="field">
              <legend className="field-legend">{t.whoSees}</legend>
              <RadioGroup
                name="view-who"
                value={who}
                options={[
                  { name: 'view-who', value: 'me', label: view && !view.mine ? t.onlyThem(view.by ?? t.someoneLeft) : t.onlyMe },
                  { name: 'view-who', value: 'some', label: t.chosenPeople },
                  { name: 'view-who', value: 'everyone', label: t.everyone, isDisabled: !everyone },
                ]}
                onChange={(e) => setWho(e.currentTarget.value as Who)}
              />
              {!everyone && <span className="cell-sub">{t.everyoneNeeds}</span>}
            </fieldset>
            {who === 'some' && <PeopleField id="view-people" label={t.teamsAndPeople} teams except={user ? [user.id] : undefined} value={people} onChange={setPeople} />}
            <p className="muted">{t.shareHelp}</p>
            <ErrorNotice error={error} />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button appearance="subtle" onClick={onClose}>
            {labels.common.cancel}
          </Button>
          <Button type="submit" appearance="primary" isLoading={busy}>
            {labels.common.save}
          </Button>
        </ModalFooter>
      </form>
    </ModalDialog>
  );
}
