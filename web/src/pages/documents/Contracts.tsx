// Contracts from a template (PandaDoc): pick one, it fills from the project, deal or lead, check the wording, and it
// becomes a PDF in Documents, ready to send for approval or signature.
import { ChevronLeftIcon } from '../../ui/icons';
import { useUnsaved } from '../../components/Unsaved';
import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { ContractText, type FieldGroup } from '../../components/ContractText';
import { api } from '../../lib/api';
import { clientIds, searchClients } from './client-search';
import { formatDate } from '../../lib/leads';
import { labels } from '../../labels';
import { projectChoice } from '../../lib/projects';

const t = labels.contracts;

interface Template { id: string; name: string; body: string; updatedAt: string | null; starter: boolean }
export const useContractTemplates = () => useQuery({ queryKey: ['contract-templates'], queryFn: () => api<{ templates: Template[]; fields: FieldGroup[] }>('/api/contract-templates') });

/** Make a contract for a record; opened from Documents, it asks which project or lead first. */
export function ContractModal({ projectId, dealId, leadId, contactId, onClose }: { projectId?: string; dealId?: string; leadId?: string; contactId?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const templates = useContractTemplates();
  const given = Boolean(projectId || dealId || leadId || contactId);
  const [record, setRecord] = useState<{ value: string; label: string } | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; text: string; missing: Array<{ key: string; label: string }> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [kind, id] = (record?.value ?? '').split(':');
  const target = given ? { projectId, dealId, leadId, contactId } : kind === 'project' ? { projectId: id } : clientIds(record?.value ?? null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width={draft ? 'large' : 'medium'} shouldCloseOnOverlayClick={!draft}>
      <ModalHeader>
        <ModalTitle>{t.create}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error ?? templates.error} />
          {draft ? (
            <>
              {draft.missing.length > 0 && (
                <SectionMessage appearance="warning" title={t.missingTitle}>
                  <p>{t.missing(draft.missing.map((m) => m.label).join(', '))}{draft.missing.some((m) => m.key === 'scope') ? ` ${t.scopeIs}` : ''}</p>
                </SectionMessage>
              )}
              <TextField id="ct-title" label={labels.documents.docTitle} required value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
              <ContractText value={draft.text} onChange={(text) => setDraft({ ...draft, text })} fields={templates.data?.fields} />
            </>
          ) : (
            <>
              {!given && (
                <div className="field">
                  <label htmlFor="ct-record" className="field-legend">{t.record}<span className="required" aria-hidden="true"> *</span></label>
                  <AsyncSelect className="is-search"
                    inputId="ct-record"
                    cacheOptions
                    defaultOptions
                    placeholder={t.recordHint}
                    noOptionsMessage={() => t.noRecord}
                    loadOptions={async (q: string) => {
                      const [p, clients] = await Promise.all([api<{ projects: Array<{ id: string; name: string; clientName: string }> }>('/api/projects').catch(() => ({ projects: [] })), searchClients(q)]);
                      const s = q.trim().toLowerCase();
                      const projects = p.projects.filter((x) => !s || `${x.name} ${x.clientName}`.toLowerCase().includes(s)).slice(0, 15).map((x) => ({ value: `project:${x.id}`, label: projectChoice(x) }));
                      return [...(projects.length ? [{ label: labels.nav.projects, options: projects }] : []), ...clients];
                    }}
                    value={record}
                    onChange={(o) => setRecord(o as { value: string; label: string } | null)}
                    menuPosition="fixed"
                    menuPortalTarget={document.body}
                    classNamePrefix="modal-select"
                  />
                </div>
              )}
              <SelectField id="ct-template" label={t.template} required options={(templates.data?.templates ?? []).map((x) => ({ key: x.id, label: x.starter ? t.starterName(x.name) : x.name }))} value={templateId} onChange={setTemplateId} />
              <p className="muted">{t.lawyer}</p>
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={draft ? () => setDraft(null) : onClose}>{draft ? t.back : labels.common.cancel}</Button>
        {draft ? (
          <Button
            appearance="primary"
            isLoading={busy}
            onClick={() => void run(async () => {
              const r = await api<{ document: { id: string } }>('/api/contracts', { method: 'POST', json: { ...target, title: draft.title, text: draft.text } });
              await queryClient.invalidateQueries({ queryKey: ['documents'] });
              onClose();
              navigate(`/app/documents/${r.document.id}`);
            })}
          >
            {t.make}
          </Button>
        ) : (
          <Button appearance="primary" isLoading={busy} isDisabled={!templateId || (!given && !record)} onClick={() => void run(async () => setDraft(await api('/api/contracts/fill', { method: 'POST', quiet: true, json: { ...target, templateId } })))}>{t.next}</Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

/** Change the wording of a contract made here; saving makes the next revision. */
export function ContractEditModal({ docId, text, onClose, onSaved }: { docId: string; text: string; onClose: () => void; onSaved: (revision: number) => Promise<unknown> }) {
  const [v, setV] = useState(text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="large" shouldCloseOnOverlayClick={false}>
      <ModalHeader>
        <ModalTitle>{t.edit}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <ContractText value={v} onChange={setV} />
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={v === text}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const r = await api<{ revision: number }>(`/api/contracts/${docId}`, { method: 'PUT', json: { text: v } });
              await onSaved(r.revision);
              onClose();
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {t.saveRevision}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Settings > Contract templates. */
export function ContractTemplatesSettings() {
  const q = useContractTemplates();
  const [editing, setEditing] = useState<{ id: string | null; name: string; body: string } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, confirmUi] = useConfirm();
  // The template as it was opened; what differs from it is not saved.
  const [opened, setOpened] = useState('');
  const open = (next: { id: string | null; name: string; body: string }) => {
    setOpened(JSON.stringify([next.name, next.body]));
    setEditing(next);
  };
  const unsaved = useUnsaved(Boolean(editing) && !busy && JSON.stringify([editing?.name, editing?.body]) !== opened);
  const back = () => void unsaved.leave(() => { setEditing(null); setError(null); });
  if (q.isPending) return <Loading />;
  const list = q.data?.templates ?? [];
  const own = list.filter((x) => !x.starter);
  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      await api(editing.id ? `/api/contract-templates/${editing.id}` : '/api/contract-templates', { method: editing.id ? 'PUT' : 'POST', json: { name: editing.name, body: editing.body } });
      await q.refetch();
      toast(t.saved);
      setEditing(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  if (editing) {
    return (
      <>
        <div><Button appearance="subtle" spacing="compact" iconBefore={ChevronLeftIcon} onClick={back}>{t.settingsTitle}</Button></div>
        <PageHeader title={editing.id ? t.editTemplate : t.newTemplate} />
        <Panel>
          <div className="form">
            <ErrorNotice error={error} />
            <TextField id="tpl-name" label={t.name} required value={editing.name} onChange={(name) => setEditing({ ...editing, name })} />
            <ContractText value={editing.body} onChange={(body) => setEditing({ ...editing, body })} fields={q.data?.fields} canInsert />
            <div className="form-actions form-actions-sticky">
              <Button appearance="subtle" onClick={back}>{labels.common.cancel}</Button>
              <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
            </div>
          </div>
        </Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader title={t.settingsTitle} actions={<Button appearance="primary" onClick={() => open({ id: null, name: '', body: '' })}>{t.newTemplate}</Button>} />
      <ErrorNotice error={error ?? q.error} />
      <div className="stack">
        <Panel title={t.own}>
          {own.length === 0 ? (
            <EmptyState header={t.noneTitle} description={t.noneBody} />
          ) : (
            <ul className="tool-list">
              {own.map((x) => (
                <li key={x.id} className="tool-row">
                  <span className="tool-main">
                    <button type="button" className="link-button strong" onClick={() => open(x)}>{x.name}</button>
                    {x.updatedAt && <span className="muted">{t.changed(formatDate(x.updatedAt))}</span>}
                  </span>
                  <Button
                    spacing="compact"
                    appearance="subtle"
                    onClick={async () => {
                      if (!(await ask({ title: t.deleteTitle(x.name), body: t.deleteBody, action: labels.common.delete, danger: true }))) return;
                      await api(`/api/contract-templates/${x.id}`, { method: 'DELETE' }).catch((e: Error) => setError(e));
                      await q.refetch();
                    }}
                  >
                    {labels.common.delete}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={t.starters}>
          <p className="muted">{t.lawyer}</p>
          <ul className="tool-list">
            {list.filter((x) => x.starter).map((x) => (
              <li key={x.id} className="tool-row">
                <span className="tool-main strong">{x.name}</span>
                <Button spacing="compact" onClick={() => open({ id: null, name: x.name, body: x.body })}>{t.copyStarter}</Button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {confirmUi}
    </>
  );
}
