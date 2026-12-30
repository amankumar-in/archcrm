// A quotation once it has gone to the client (Zoho Books' quote page): the document as the client has it, with the
// client's answer as the main button. A draft opens in QuoteDocument instead.
import { RecordBranch } from '../../components/Branch';
import { Journey } from '../../components/Journey';
import { SendQuote } from './SendQuote';
import { ChevronDownIcon } from '../../ui/icons';
import { HsRecord } from '../../components/HsRecord';
import Button, { LinkButton } from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, useConfirm } from '../../components/common';
import { MoreActions } from '../../components/Record';
import { EmailQuoteModal, QuoteActivity, QuoteApprovalBanner, QuoteFiles } from './QuoteExtras';
import { QuoteVisuals } from './QuoteVisuals';
import { useIsMobile } from '../../shell/use-is-mobile';
import { API_URL } from '../../config';
import { QuoteSheet } from './QuotationPrint';
import { QuoteDocument } from './QuoteDocument';
import { VersionsPanel } from './QuoteVersions';
import { BookingDialog } from '../deals/BookingDialog';
import { activeWorkspace, api, openUnsaved } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/leads';
import { displayStatus, inrFull, quoteNumber, statusAppearance, type QuoteDetail } from '../../lib/quotations';
import { toast } from '../../components/Toast';
import { SaveTemplateDialog } from './QuoteParts';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';

const t = labels.quotes;
const s2 = labels.quoteSent;

export function QuotationEditor() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`), refetchOnMount: 'always' });
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [rev, setRev] = useState(0);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  // A draft is a document you type into (Zoho Books, PandaDoc); a sent quotation is shown as the client sees it.
  if (query.data.quotation.status === 'draft' && can('quotations.edit')) {
    // The editor starts from the server's copy, never the one kept in this browser: autosaving from an older copy
    // would undo newer changes. Offline, the kept copy is all there is.
    if (!query.isFetchedAfterMount && query.fetchStatus === 'fetching') return <Loading />;
    return (
      <QuoteDocument
        key={`${id}-${rev}`}
        data={query.data}
        onReload={async () => {
          await query.refetch();
          // Sent, held or replaced: the strip, the lead and the lists say so at once, not after a reload.
          for (const k of ['journey', 'quotations', 'quote-activity', 'deal', 'lead', 'lead-path', 'tasks']) void queryClient.invalidateQueries({ queryKey: [k] });
          setRev((r) => r + 1);
          window.scrollTo(0, 0);
        }}
      />
    );
  }
  return <SentQuotation key={`${id}-${query.data.quotation.status}`} data={query.data} />;
}

type Confirm = 'rejected' | 'revise' | null;

function SentQuotation({ data }: { data: QuoteDetail }) {
  const [askConfirm, confirmDialog] = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const isMobile = useIsMobile();
  const q = data.quotation;
  const [templateOpen, setTemplateOpen] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [booking, setBooking] = useState<'accept' | 'start' | null>(null);
  const [emailing, setEmailing] = useState(false);
  const [sendAgain, setSendAgain] = useState(false);
  const shown = displayStatus(q);
  const states = useFirmTypes().data?.states ?? [];
  const stateName = (k: string) => states.find((x) => x.key === k)?.label ?? k;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['quotation'] });
    await queryClient.invalidateQueries({ queryKey: ['quotations'] });
    await queryClient.invalidateQueries({ queryKey: ['quote-activity', q.id] });
    await queryClient.invalidateQueries({ queryKey: ['deal'] });
    await queryClient.invalidateQueries({ queryKey: ['journey'] });
  };
  /** Runs one action on the quotation; what went wrong shows above the document. */
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e as Error);
    }
  };
  /** New version and clone: both make a draft and open it. */
  const copyAs = (how: 'revise' | 'clone') =>
    run(async () => {
      if (how === 'clone') return navigate(`/app/quotations/${await openUnsaved('quotations', `/api/quotations/${q.id}/clone`)}`);
      const res = await api<{ quotation: { id: string } }>(`/api/quotations/${q.id}/revise`, { method: 'POST' });
      await refresh();
      navigate(`/app/quotations/${res.quotation.id}`);
    });
  /** A new version replaces this one with a draft, so it asks first. */
  const askRevise = async () => {
    if (q.status === 'accepted') return setConfirm('revise');
    if (await askConfirm({ title: s2.reviseTitle(quoteNumber(q.number, q.version)), body: s2.reviseBody, action: t.newVersion })) await copyAs('revise');
  };
  const toInvoice = () =>
    run(async () => {
      navigate(`/app/invoices/${await openUnsaved('invoices', `/api/quotations/${q.id}/invoice`)}`);
    });

  const shareLink = async () => {
    const res = await api<{ token: string; phone: string | null }>(`/api/quotations/${q.id}/share`, { method: 'POST' });
    // Sharing an approved quotation sends it.
    if (q.status === 'approved') void refresh();
    return { url: `${window.location.origin}/q/${res.token}`, phone: res.phone };
  };
  const shareOnWhatsApp = async (message: string) => {
    // Open the window first so phone browsers don't block it as a pop-up.
    const win = window.open('', '_blank');
    try {
      const { url, phone } = await shareLink();
      const text = `${message.trim()}\n${url}`.trim();
      const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const copyLink = async () => {
    try {
      const { url } = await shareLink();
      await navigator.clipboard.writeText(url);
      toast(t.linkCopied);
    } catch (e) {
      setError(e as Error);
    }
  };

  const withClient = !['draft', 'pending_approval', 'superseded'].includes(q.status);
  const canSend = withClient && can('quotations.edit');
  const canRevise = !['draft', 'superseded', 'pending_approval'].includes(q.status) && can('quotations.create');
  // Once there is a project its payment schedule raises the invoices, and a quotation becomes an invoice only once.
  const canInvoice = (q.status === 'accepted' || q.status === 'sent') && (!q.projectId || data.extra) && !q.invoicedAt && can('invoices.create');
  const answer = q.status === 'sent' && can('quotations.edit');
  // Out of date or declined: the next thing is a new version. Otherwise the client's answer, then the project.
  const reviseFirst = canRevise && (shown === 'expired' || shown === 'rejected');
  const primary = reviseFirst ? (
    <Button appearance="primary" onClick={() => void askRevise()}>{t.newVersion}</Button>
  ) : q.status === 'approved' && canSend ? (
    <Button appearance="primary" onClick={() => setSendAgain(true)}>{labels.quoteEdit.send}</Button>
  ) : q.status === 'accepted' && data.extra && canInvoice ? (
    <Button appearance="primary" onClick={() => void toInvoice()}>{labels.quoteX.toInvoice}</Button>
  ) : q.status === 'accepted' ? (
    q.projectId ? (
      <LinkButton appearance="primary" href={`/app/projects/${q.projectId}`}>{t.openProject}</LinkButton>
    ) : can('projects.create') ? (
      <Button appearance="primary" onClick={() => setBooking('start')}>{t.startProjectBtn}</Button>
    ) : null
  ) : answer ? (
    <Button appearance="primary" onClick={() => setBooking('accept')}>{t.markAccepted}</Button>
  ) : null;
  const pdf = `/app/quotations/${q.id}/print?pdf=1`;
  const again = canSend && q.status !== 'approved' && { label: s2.sendAgain, onClick: () => setSendAgain(true) };

  return (
    <>
      <HsRecord
        back={{ to: '/app/quotations', label: t.title }}
        highlight={
          <>
            <h1 className="hs-name">{quoteNumber(q.number, q.version)}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[shown] ?? 'default'}>{t.status[shown] ?? t.status2[shown]}</Lozenge>
            </span>
            <span className="hs-sub">
              {q.contactId ? <Link className="lk" to={`/app/contacts/${q.contactId}`}>{q.clientName}</Link> : q.clientName}
              {q.title !== t.printTitle && q.title !== q.clientName && ` · ${q.title}`}
              {` · ${inrFull(Number(q.total))}`}
            </span>
          </>
        }
        buttons={[]}
        primary={
          <>
            {!isMobile && <LinkButton href={pdf}>{t.print}</LinkButton>}
            {!isMobile && again && <Button onClick={again.onClick}>{again.label}</Button>}
            {!isMobile && answer && <Button onClick={() => setConfirm('rejected')}>{t.markRejected}</Button>}
            {primary}
            <MoreActions
              label={labels.quoteX.more}
              items={[
                isMobile && answer && { label: t.markRejected, onClick: () => setConfirm('rejected') },
                reviseFirst && answer && { label: t.markAccepted, onClick: () => setBooking('accept') },
                isMobile && again,
                isMobile && { label: t.print, onClick: () => navigate(pdf) },
                !reviseFirst && canRevise && { label: t.newVersion, onClick: () => void askRevise() },
                canInvoice && !(data.extra && q.status === 'accepted') && { label: labels.quoteX.toInvoice, onClick: () => void toInvoice() },
                can('quotations.create') && { label: t.clone, onClick: () => void copyAs('clone') },
                can('quotations.create') && { label: t.saveAsTemplate, onClick: () => setTemplateOpen(true) },
                can('quotations.edit') &&
                  q.shared && {
                    label: labels.quoteX.disableLink,
                    onClick: () =>
                      void run(async () => {
                        await api(`/api/quotations/${q.id}/link`, { method: 'POST', json: { disable: true } });
                        toast(labels.quoteX.linkOff);
                        await refresh();
                      }),
                  },
              ]}
            />
          </>
        }
        strip={<Journey from="quotation" id={q.id} here="quotation" />}
        about={
          <>
            <section className="card side-card">
              <h2 className="card-title">{labels.quoteEdit.details}</h2>
              <dl className="side-kv">
                <dt>{t.quoteDate}</dt>
                <dd>{formatDate(q.quoteDate)}</dd>
                {q.validUntil && (
                  <>
                    <dt>{t.validUntil}</dt>
                    <dd className={shown === 'expired' ? 'text-danger' : undefined}>{formatDate(q.validUntil)}</dd>
                  </>
                )}
                {q.sentAt && (
                  <>
                    <dt>{t.histSent}</dt>
                    <dd>{formatDateTime(q.sentAt)}</dd>
                  </>
                )}
                {withClient && (q.viewedAt || q.status === 'sent') && (
                  <>
                    <dt>{t.histViewed}</dt>
                    <dd>{q.viewedAt ? formatDateTime(q.viewedAt) : s2.notOpened}</dd>
                  </>
                )}
                {q.placeOfSupply && (
                  <>
                    <dt>{t.placeOfSupply}</dt>
                    <dd>
                      {stateName(q.placeOfSupply)}
                      {data.site && data.site !== q.placeOfSupply && <span className="field-hint text-warning">{t.placeDiffers(stateName(data.site))}</span>}
                    </dd>
                  </>
                )}
                {q.workTypeName && (
                  <>
                    <dt>{t.workType}</dt>
                    <dd>{[q.workTypeName, q.tierName].filter(Boolean).join(' · ')}</dd>
                  </>
                )}
                {q.area ? (
                  <>
                    <dt>{t.areaBasis[q.areaBasis ?? 'built_up']}</dt>
                    <dd>{`${Number(q.area).toLocaleString('en-IN')} sq ft`}</dd>
                  </>
                ) : null}
                {q.referenceNumber && (
                  <>
                    <dt>{t.reference}</dt>
                    <dd>{q.referenceNumber}</dd>
                  </>
                )}
                {q.salespersonName && (
                  <>
                    <dt>{t.salesperson}</dt>
                    <dd>{q.salespersonName}</dd>
                  </>
                )}
                <RecordBranch kind="quotation" id={q.id} value={q.branchId} canEdit={false} />
              </dl>
            </section>
            <VersionsPanel data={data} />
            <QuoteActivity id={q.id} />
            <section className="card side-card">
              <div className="folds side-folds">
                <details className="fold">
                  <summary>
                    <span className="fold-title">{labels.quoteEdit.files}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <QuoteFiles id={q.id} canEdit={can('quotations.edit')} />
                </details>
                <details className="fold">
                  <summary>
                    <span className="fold-title">{labels.quoteEdit.designs}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <QuoteVisuals quoteId={q.id} canEdit={can('quotations.edit')} />
                </details>
              </div>
            </section>
          </>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
            <ErrorNotice error={error} />
            <QuoteApprovalBanner id={q.id} status={q.status} canApprove={data.canApprove} onChange={refresh} />
            {/* Once accepted, the next step and where the billing happens are said on the page, not left to be found. */}
            {q.status === 'accepted' && !data.extra && (
              <section className="card whats-next">
                <span className="item-main">
                  <span className="item-title">{q.projectId ? labels.quoteNext.billedOnProject : labels.quoteNext.startProject}</span>
                  <span className="item-detail">{q.projectId ? labels.quoteNext.billedDetail : labels.quoteNext.startDetail}</span>
                </span>
                {q.projectId && can('projects.view') && <span className="item-acts"><LinkButton href={`/app/projects/${q.projectId}/money`}>{labels.quoteNext.openMoney}</LinkButton></span>}
              </section>
            )}
            <QuoteSheet data={data} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} embedded />
          </div>
        }
        right={null}
      />

      {confirm && (
        <ConfirmStatus
          kind={confirm}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            if (confirm === 'revise') await copyAs('revise');
            else
              await run(async () => {
                await api(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status: 'rejected' } });
                await refresh();
              });
            setConfirm(null);
          }}
        />
      )}
      {templateOpen && (
        <SaveTemplateDialog
          quoteId={q.id}
          defaultName={q.title}
          hasArea={Boolean(q.area)}
          onClose={() => setTemplateOpen(false)}
          onSaved={async () => {
            setTemplateOpen(false);
            await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
            toast(t.templateSaved);
          }}
        />
      )}
      {booking && <BookingDialog quote={q} accept={booking === 'accept'} onClose={() => setBooking(null)} />}
      {emailing && <EmailQuoteModal id={q.id} number={quoteNumber(q.number, q.version)} clientEmail={q.clientEmail ?? null} clientName={q.clientName} onClose={() => setEmailing(false)} onDone={refresh} />}
      {sendAgain && (
        <SendQuote
          again={q.status !== 'approved'}
          number={quoteNumber(q.number, q.version)}
          client={q.clientName}
          phone={q.clientPhone ?? ''}
          email={q.clientEmail ?? ''}
          total={inrFull(Number(q.total))}
          validUntil={q.validUntil ?? ''}
          firm={data.firm.legalName || data.firm.name}
          onClose={() => setSendAgain(false)}
          onWhatsApp={(message) => {
            setSendAgain(false);
            void shareOnWhatsApp(message);
          }}
          onCopy={() => {
            setSendAgain(false);
            void copyLink();
          }}
          onEmail={() => {
            setSendAgain(false);
            setEmailing(true);
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

function ConfirmStatus({
  kind,
  onClose,
  onConfirm,
}: {
  kind: Exclude<Confirm, null>;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const text = {
    rejected: { title: t.rejectTitle, body: t.rejectBody, action: t.markRejected },
    revise: { title: t.reviseAcceptedTitle, body: t.reviseAcceptedBody, action: t.newVersion },
  }[kind];
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{text.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <p>{text.body}</p>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance={kind === 'rejected' ? 'danger' : 'primary'}
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {text.action}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
