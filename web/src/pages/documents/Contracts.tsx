// Contracts from a template (PandaDoc): pick one, it fills from the project, deal or lead, check the wording, and it
// becomes a PDF in Documents, ready to send for approval or signature.
import { ChevronDownIcon } from '../../ui/icons';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { Tabs } from '../../ui/Tabs';
import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.contracts;

interface Template { id: string; name: string; body: string; updatedAt: string | null; starter: boolean }
interface Fields { group: string; fields: Array<[string, string]> }
export const useContractTemplates = () => useQuery({ queryKey: ['contract-templates'], queryFn: () => api<{ templates: Template[]; fields: Fields[] }>('/api/contract-templates') });

const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <strong key={i}>{x.slice(2, -2)}</strong> : x));

/** The contract as it will read: the same # headings, - bullets and **bold** the PDF uses. */
export function ContractPreview({ text }: { text: string }) {
  const parts = text.split('\n').reduce<string[][]>((all, line) => {
    if (!line.trim()) all.push([]);
    else if (/^(#|##|-)\s/.test(line.trim())) all.push([line.trim()], []);
    else (all[all.length - 1] ?? (all.push([]), all[0]!)).push(line);
    return all;
  }, []);
  return (
    <div className="contract-paper">
      {parts.filter((p) => p.length).map((p, i) => {
        const line = p.join('\n');
        if (line.startsWith('## ')) return <h4 key={i}>{bold(line.slice(3))}</h4>;
        if (line.startsWith('# ')) return <h3 key={i}>{bold(line.slice(2))}</h3>;
        if (line.startsWith('- ')) return <p key={i} className="contract-bullet">{bold(line.slice(2))}</p>;
        return <p key={i} className="prewrap-inline">{bold(line)}</p>;
      })}
    </div>
  );
}

/** The wording with Write and Preview; fields are put in at the cursor from the list, so names are never mistyped. */
function ContractEditor({ value, onChange, fields }: { value: string; onChange: (v: string) => void; fields?: Fields[] }) {
  const [view, setView] = useState<'write' | 'preview'>('write');
  const area = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const el = area.current;
    const at = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : at;
    const tag = `{{${key}}}`;
    onChange(value.slice(0, at) + tag + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + tag.length, at + tag.length);
    });
  };
  return (
    <div className="stack-sm">
      <div className="contract-bar">
        <Tabs label={t.wording} value={view} onChange={setView} tabs={(['write', 'preview'] as const).map((key) => ({ key, label: t[key] }))} />
        {fields && view === 'write' && (
          <DropdownMenu<HTMLButtonElement> shouldRenderToParent={false} trigger={({ triggerRef, ...props }) => <Button {...props} ref={triggerRef} appearance="subtle" spacing="compact" iconAfter={ChevronDownIcon}>{t.insert}</Button>}>
            {fields.map((g) => (
              <DropdownItemGroup key={g.group} title={g.group}>
                {g.fields.map(([k, label]) => <DropdownItem key={k} onClick={() => insert(k)}>{label}</DropdownItem>)}
              </DropdownItemGroup>
            ))}
          </DropdownMenu>
        )}
      </div>
      {view === 'write' ? (
        <>
          <textarea ref={area} className="contract-text" aria-label={t.wording} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
          <p className="muted">{t.format}</p>
        </>
      ) : (
        <ContractPreview text={value} />
      )}
    </div>
  );
}

/** Make a contract for a record; opened from Documents, it asks which project or lead first. */
export function ContractModal({ projectId, dealId, leadId, onClose }: { projectId?: string; dealId?: string; leadId?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const templates = useContractTemplates();
  const given = Boolean(projectId || dealId || leadId);
  const [record, setRecord] = useState<{ value: string; label: string } | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; text: string; missing: Array<{ key: string; label: string }> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [kind, id] = (record?.value ?? '').split(':');
  const target = given ? { projectId, dealId, leadId } : kind === 'project' ? { projectId: id } : { leadId: id };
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
                  <p>{t.missing(draft.missing.map((m) => m.label).join(', '))}</p>
                </SectionMessage>
              )}
              <TextField id="ct-title" label={labels.documents.docTitle} required value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
              <ContractEditor value={draft.text} onChange={(text) => setDraft({ ...draft, text })} />
            </>
          ) : (
            <>
              {!given && (
                <div className="field">
                  <label htmlFor="ct-record" className="field-legend">{t.record}</label>
                  <AsyncSelect className="is-search"
                    inputId="ct-record"
                    cacheOptions
                    defaultOptions
                    placeholder={t.recordHint}
                    noOptionsMessage={() => t.noRecord}
                    loadOptions={async (q: string) => {
                      const [p, l] = await Promise.all([
                        api<{ projects: Array<{ id: string; name: string; clientName: string }> }>('/api/projects').catch(() => ({ projects: [] })),
                        api<{ leads: Array<{ id: string; name: string }> }>(`/api/leads?pageSize=15&q=${encodeURIComponent(q)}`).catch(() => ({ leads: [] })),
                      ]);
                      const s = q.trim().toLowerCase();
                      return [
                        { label: labels.nav.projects, options: p.projects.filter((x) => !s || `${x.name} ${x.clientName}`.toLowerCase().includes(s)).slice(0, 15).map((x) => ({ value: `project:${x.id}`, label: `${x.name} · ${x.clientName}` })) },
                        { label: labels.nav.leads, options: l.leads.map((x) => ({ value: `lead:${x.id}`, label: x.name })) },
                      ];
                    }}
                    value={record}
                    onChange={(o) => setRecord(o as { value: string; label: string } | null)}
                    menuPosition="fixed"
                    menuPortalTarget={document.body}
                    classNamePrefix="modal-select"
                  />
                </div>
              )}
              <SelectField id="ct-template" label={t.template} options={(templates.data?.templates ?? []).map((x) => ({ key: x.id, label: x.starter ? t.starterName(x.name) : x.name }))} value={templateId} onChange={setTemplateId} />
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
        <ContractEditor value={v} onChange={setV} />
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
        <PageHeader crumbs={[{ label: t.settingsTitle, to: '/app/settings/contracts' }]} title={editing.id ? t.editTemplate : t.newTemplate} />
        <Panel>
          <div className="form">
            <ErrorNotice error={error} />
            <TextField id="tpl-name" label={t.name} required value={editing.name} onChange={(name) => setEditing({ ...editing, name })} />
            <ContractEditor value={editing.body} onChange={(body) => setEditing({ ...editing, body })} fields={q.data?.fields} />
            <div className="form-actions form-actions-sticky">
              <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
              <Button appearance="subtle" onClick={() => { setEditing(null); setError(null); }}>{labels.common.cancel}</Button>
            </div>
          </div>
        </Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader title={t.settingsTitle} actions={<Button appearance="primary" onClick={() => setEditing({ id: null, name: '', body: '' })}>{t.newTemplate}</Button>} />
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
                    <button type="button" className="link-button strong" onClick={() => setEditing(x)}>{x.name}</button>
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
                <Button spacing="compact" onClick={() => setEditing({ id: null, name: x.name, body: x.body })}>{t.copyStarter}</Button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {confirmUi}
    </>
  );
}
