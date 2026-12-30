import Button from '../../ui/Button';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { PAPER, usePaperTheme } from '../../components/paper';
import { api } from '../../lib/api';
import { formatSize, revLabel } from '../../lib/documents';
import { formatFullDate } from '../../lib/leads';
import { formatTime } from '../../lib/calendar';
import { labels } from '../../labels';

const t = labels.documents.certificate;
// A record needs the full date, never "Today".
const stamp = (iso: string) => `${formatFullDate(iso)}, ${formatTime(iso)}`;

interface Cert {
  firm: { name: string; gstin: string | null; address: string | null };
  document: { id: string; title: string; category: string };
  revision: { revision: number; label: string | null; fileName: string; sizeBytes: number; uploadedAt: string; uploadedBy: string | null; sha256: string | null };
  response: { id: string; decision: 'approved' | 'changes_requested'; name: string; note: string | null; confirmationText: string | null; verifiedBy: 'phone_digits' | 'none'; ip: string | null; userAgent: string | null; at: string };
  client: { name: string; phoneEnd: string } | null;
  issuedAt: string;
}

/** Certificate of approval (PandaDoc's and DocuSign's certificate of completion), printable as a PDF. */
export function CertificatePage() {
  usePaperTheme();
  const { id, responseId } = useParams();
  const q = useQuery({ queryKey: ['certificate', id, responseId], queryFn: () => api<Cert>(`/api/documents/${id}/certificate/${responseId}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const c = q.data;
  const rows: Array<[string, string]> = [
    [t.document, c.document.title],
    [t.revision, revLabel(c.revision.revision, c.revision.label)],
    [t.file, c.revision.fileName],
    [t.size, formatSize(c.revision.sizeBytes)],
    [t.uploaded, [stamp(c.revision.uploadedAt), c.revision.uploadedBy].filter(Boolean).join(' · ')],
    [t.decision, c.response.decision === 'approved' ? t.approved : t.changes],
    [t.by, c.response.name],
    ...(c.client ? ([[t.client, c.client.name]] as Array<[string, string]>) : []),
    [t.check, c.response.verifiedBy === 'phone_digits' && c.client ? t.checkDigits(c.client.phoneEnd) : t.checkNone],
    [t.at, stamp(c.response.at)],
    ...(c.response.ip ? ([[t.from, c.response.ip]] as Array<[string, string]>) : []),
    ...(c.response.userAgent ? ([[t.device, c.response.userAgent]] as Array<[string, string]>) : []),
    ...(c.response.confirmationText ? ([[t.words, c.response.confirmationText]] as Array<[string, string]>) : []),
    ...(c.response.note ? ([[t.note, c.response.note]] as Array<[string, string]>) : []),
  ];
  return (
    <div className="print-page">
      <div className="print-toolbar">
        <Link to={`/app/documents/${c.document.id}`}>{t.back}</Link>
        <Button appearance="primary" onClick={() => window.print()}>{t.print}</Button>
      </div>
      <article className="print-sheet cert-sheet" {...PAPER}>
        <header className="cert-head">
          <p className="cert-firm">{c.firm.name}</p>
          {(c.firm.address || c.firm.gstin) && <p className="cert-firm-sub">{[c.firm.address, c.firm.gstin ? `GSTIN ${c.firm.gstin}` : null].filter(Boolean).join(' · ')}</p>}
          <h1 className="cert-title">{t.title}</h1>
          <p className="cert-intro">{t.intro}</p>
        </header>
        <dl className="cert-rows">
          {rows.map(([k, v]) => (
            <div key={k} className="cert-row">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {c.revision.sha256 && (
          <section className="cert-hash">
            <h2>{t.fingerprint}</h2>
            <p className="cert-hash-value">{c.revision.sha256}</p>
            <p className="cert-hash-hint">{t.fingerprintHint}</p>
          </section>
        )}
        <footer className="cert-foot">{t.issued(stamp(c.issuedAt))}</footer>
      </article>
    </div>
  );
}
