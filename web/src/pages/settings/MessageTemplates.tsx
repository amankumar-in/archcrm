import Button, { IconButton } from '@atlaskit/button/new';
import AddIcon from '@atlaskit/icon/core/add';
import DeleteIcon from '@atlaskit/icon/core/delete';
import Lozenge from '@atlaskit/lozenge';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useMessageTemplates, type MessageTemplate } from '../../lib/messages';
import { labels } from '../../labels';

const t = labels.messages;

/** Settings > Messages: the firm's saved WhatsApp and e-mail messages, next to the ready-made ones. */
export function MessageTemplatesSettings() {
  const q = useMessageTemplates();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<MessageTemplate | 'new' | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['message-templates'] });
  const columns: Array<Column<MessageTemplate>> = [
    { key: 'name', label: t.colName, fixed: true, render: (m) => <span className="cell-main">{m.name} {m.starter && <Lozenge>{t.starter}</Lozenge>}</span>, value: (m) => m.name, filter: 'text' },
    { key: 'channel', label: t.colChannel, render: (m) => t.channels[m.channel], value: (m) => t.channels[m.channel] ?? m.channel },
    { key: 'body', label: t.body, render: (m) => <span className="muted">{m.body.slice(0, 90)}</span> },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} actions={<Button appearance="primary" iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.create}</Button>} />
      <ErrorNotice error={q.error} />
      <DataTable
        id="message-templates"
        rows={q.data?.templates ?? []}
        columns={columns}
        rowKey={(m) => m.id}
        onRowClick={(m) => setEditing(m.starter ? { ...m, id: '', starter: false } : m)}
        noun={(n) => `${n} ${t.count}`}
        empty={<p className="muted">{t.empty}</p>}
        rowActions={(m) =>
          m.starter ? null : (
            <IconButton
              appearance="subtle"
              spacing="compact"
              icon={DeleteIcon}
              label={t.remove(m.name)}
              onClick={async () => {
                if (!(await confirm({ title: t.removeTitle(m.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
                await api(`/api/message-templates/${m.id}`, { method: 'DELETE' });
                await refresh();
              }}
            />
          )
        }
      />
      {confirmUi}
      {editing && <TemplatePanel tpl={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

/** A ready-made message opens as a copy (no id), so the firm saves its own version. */
function TemplatePanel({ tpl, onClose, onSaved }: { tpl: MessageTemplate | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [v, setV] = useState({ name: tpl?.name ?? '', channel: tpl?.channel ?? 'whatsapp', subject: tpl?.subject ?? '', body: tpl?.body ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const json = { ...v, subject: v.channel === 'email' ? v.subject : null };
      if (tpl?.id) await api(`/api/message-templates/${tpl.id}`, { method: 'PATCH', json });
      else await api('/api/message-templates', { method: 'POST', json });
      await onSaved();
      toast(t.saved(v.name), { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e : new Error(t.failed));
    } finally {
      setSaving(false);
    }
  };
  return (
    <CreatePanel title={tpl?.id ? t.editTitle(tpl.name) : t.create} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="mt-name" label={t.name} value={v.name} hint={t.namePlaceholder} onChange={(name) => setV({ ...v, name })} />
          <SelectField id="mt-channel" label={t.channel} options={Object.entries(t.channels).map(([key, label]) => ({ key, label }))} value={v.channel} onChange={(channel) => setV({ ...v, channel: (channel as 'whatsapp' | 'email') ?? 'whatsapp' })} />
          {v.channel === 'email' && <TextField id="mt-subject" label={t.subject} value={v.subject} onChange={(subject) => setV({ ...v, subject })} />}
          <TextAreaField id="mt-body" label={t.body} rows={8} value={v.body} onChange={(body) => setV({ ...v, body })} hint={t.intro} />
          <div className="form-actions">
            <Button appearance="subtle" onClick={onClose}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" type="submit" isLoading={saving} isDisabled={!v.name.trim() || !v.body.trim()}>
              {labels.common.save}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
