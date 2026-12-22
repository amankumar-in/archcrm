// On a contact or vendor: their page's link (create, send, copy, look, turn off), when they last opened it, and messages.
import Button from '@atlaskit/button/new';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { HsCard } from '../../components/HsRecord';
import { PortalThread, type PortalMessage } from '../../components/PortalThread';
import { MoreActions } from '../../components/Record';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.portal;

export function PortalLinkCard({ contactId, vendor }: { contactId: string; vendor: boolean }) {
  const { can, workspace } = useSession();
  const [error, setError] = useState<Error | null>(null);
  const [confirm, confirmUi] = useConfirm();
  const q = useQuery({ queryKey: ['contact-portal-messages', contactId], queryFn: () => api<{ messages: PortalMessage[]; portal: { enabled: boolean; token: string; lastSeenAt: string | null } | null }>(`/api/contacts/${contactId}/portal-messages`) });
  const portal = q.data?.portal ?? null;
  const list = q.data?.messages ?? [];
  const may = vendor ? can('purchase.view') && can('costs.view') : can('invoices.view');
  if (!q.data || (!may && !portal && !list.length)) return null;
  const unread = list.filter((m) => m.from === 'client' && !m.readAt).length;
  const url = (token: string) => `${window.location.origin}/portal/${token}`;
  const set = async (enabled: boolean) => {
    setError(null);
    const res = await api<{ token: string; phone: string | null }>(`/api/contacts/${contactId}/portal`, { method: 'POST', json: { enabled }, quiet: true });
    await q.refetch();
    return res;
  };
  const run = (work: () => Promise<unknown>) => void work().catch((e: Error) => setError(e));
  const whatsapp = async () => {
    // Open the window on the tap itself, or the browser blocks it.
    const win = window.open('', '_blank');
    try {
      const res = await set(true);
      const firm = workspace?.legalName || workspace?.name || '';
      const target = `https://wa.me/${res.phone ? res.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent((vendor ? t.textVendor : t.textClient)(firm, url(res.token)))}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
    } catch (e) {
      win?.close();
      throw e;
    }
  };
  return (
    <>
      <HsCard
        title={t.card}
        action={
          may && portal?.enabled ? (
            <MoreActions
              label={t.card}
              items={[
                { label: t.openPage, onClick: () => window.open(`${url(portal.token)}?preview=1`, '_blank', 'noopener') },
                {
                  label: t.turnOff,
                  onClick: () =>
                    run(async () => {
                      if (await confirm({ title: `${t.turnOff}?`, body: t.turnOffBody, action: t.turnOff })) await set(false);
                    }),
                },
              ]}
            />
          ) : undefined
        }
      >
        <ErrorNotice error={error ?? q.error} />
        <div className="stack-sm">
          <p className="muted">{portal && !portal.enabled ? t.isOff : portal ? (portal.lastSeenAt ? t.seen(formatDateTime(portal.lastSeenAt)) : t.notSeen) : vendor ? t.cardVendor : t.cardClient}</p>
          {may && (
            <span className="quick-actions">
              {!portal && <Button onClick={() => run(() => set(true))}>{t.create}</Button>}
              {portal && !portal.enabled && <Button onClick={() => run(() => set(true))}>{t.turnOn}</Button>}
              {portal?.enabled && (
                <>
                  <Button onClick={() => run(whatsapp)}>{t.whatsapp}</Button>
                  <Button
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(url(portal.token));
                        toast(t.copied);
                      })
                    }
                  >
                    {t.copy}
                  </Button>
                </>
              )}
            </span>
          )}
        </div>
        {confirmUi}
      </HsCard>
      {(portal || list.length > 0) && (
        <HsCard title={labels.portalMessages.firmTitle} count={unread || undefined}>
          {!portal?.enabled && <p className="muted">{labels.portalMessages.off}</p>}
          <PortalThread
            messages={list}
            side="firm"
            onSend={
              portal?.enabled && can('contacts.edit')
                ? async (body) => {
                    await api(`/api/contacts/${contactId}/portal-messages`, { method: 'POST', json: { body } });
                    await q.refetch();
                  }
                : undefined
            }
          />
        </HsCard>
      )}
    </>
  );
}
