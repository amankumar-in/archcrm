import { useChanged } from '../../components/Unsaved';
import Button, { LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CreatePanel } from '../../components/CreatePanel';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { useCustomObjects, type CustomObject } from '../../lib/custom-objects';
import { labels } from '../../labels';

const t = labels.customObjects;
const linkKinds = ['project', 'contact', 'deal', 'lead'] as const;

/** Settings, Custom objects (Salesforce Object Manager, HubSpot custom objects): add, rename, link and remove. */
export function CustomObjectsSettings() {
  const q = useCustomObjects();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<CustomObject | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['custom-objects'] });
  const objects = q.data?.objects ?? [];
  return (
    <>
      <PageHeader title={t.settingsTitle} description={t.settingsIntro} actions={<Button appearance="primary" onClick={() => setEditing('new')}>{t.create}</Button>} />
      <ErrorNotice error={error ?? q.error} />
      {q.isPending ? (
        <Loading />
      ) : objects.length === 0 ? (
        <p className="muted">{t.none}</p>
      ) : (
        <ul className="tool-list">
          {objects.map((o) => (
            <li key={o.id} className="tool-row">
              <span className="tool-main">
                <button type="button" className="link-button strong" onClick={() => setEditing(o)}>
                  {o.labelPlural}
                </button>
                <span className="muted">{[t.records(o.count), o.links.length ? `${t.links}: ${o.links.map((l) => t.linkNames[l]).join(', ')}` : null, o.description].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="quick-actions">
                <LinkButton href={`/app/settings/fields?object=${o.key}`}>{t.fields}</LinkButton>
                <Button
                  onClick={async () => {
                    if (!(await confirm({ title: t.archiveTitle(o.labelPlural), body: t.archiveBody, action: t.archive, danger: true }))) return;
                    try {
                      await api(`/api/custom-objects/${o.key}`, { method: 'DELETE' });
                      await refresh();
                    } catch (e) {
                      setError(e as Error);
                    }
                  }}
                >
                  {t.archive}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {editing && <ObjectPanel object={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      {confirmUi}
    </>
  );
}

function ObjectPanel({ object, onClose, onSaved }: { object: CustomObject | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [v, setV] = useState({ label: object?.label ?? '', labelPlural: object?.labelPlural ?? '', description: object?.description ?? '', links: object?.links ?? (['project'] as CustomObject['links']) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { changed } = useChanged(v);
  return (
    <CreatePanel title={object ? t.editTitle(object.labelPlural) : t.createTitle} onClose={onClose} dirty={changed && !busy}>
      {(_round, _another, close) => (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const json = { ...v, description: v.description || null };
              if (object) await api(`/api/custom-objects/${object.key}`, { method: 'PUT', json });
              else await api('/api/custom-objects', { method: 'POST', json });
              await onSaved();
              toast(t.saved, { kind: 'success' });
              onClose();
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="co-label" label={t.label} hint={t.labelHint} required value={v.label} onChange={(label) => setV({ ...v, label })} />
          <TextField id="co-plural" label={t.labelPlural} hint={t.labelPluralHint} required value={v.labelPlural} onChange={(labelPlural) => setV({ ...v, labelPlural })} />
          <TextAreaField id="co-desc" label={t.description} value={v.description} onChange={(description) => setV({ ...v, description })} rows={2} />
          <fieldset className="fieldset">
            <legend className="field-legend">{t.links}</legend>
            {linkKinds.map((k) => (
              <Checkbox key={k} label={t.linkNames[k]} isChecked={v.links.includes(k)} onChange={(e) => setV({ ...v, links: e.currentTarget.checked ? [...v.links, k] : v.links.filter((x) => x !== k) })} />
            ))}
          </fieldset>
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={busy}>
              {labels.common.save}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
