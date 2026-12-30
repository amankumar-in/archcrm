import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Button, { LinkButton } from '../../ui/Button';
import { WhatsappIcon } from '../../ui/icons';
import { formatFullDate, whatsappUrl } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import type { ProjectDetail } from '../../lib/projects';

type Payment = ProjectDetail['payments'][number];
const t = labels.moneyDone;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** A payment's own number and page: its receipt, where it is printed and emailed. */
export const receiptNumber = (x: Pick<Payment, 'src' | 'number'>) => (x.number ? `${x.src === 'a' ? 'ADV' : 'PR'}-${String(x.number).padStart(4, '0')}` : null);
export const receiptPath = (x: Pick<Payment, 'src' | 'id'>) => (x.src === 'a' ? `/app/invoices/advances/${x.id}` : `/app/invoices/payments/${x.src}/${x.id}`);

/** Said once money has been written down: where the receipt is, and what is still to be billed. */
export function PaymentRecorded({ data, payment, onRaise, onClose }: { data: ProjectDetail; payment: Payment; onRaise: (milestoneId: string) => void; onClose: () => void }) {
  const { can } = useSession();
  const number = receiptNumber(payment);
  const step = data.milestones.find((m) => m.id === payment.milestoneId) ?? data.milestones.find((m) => m.canBill);
  const invoice = step?.invoice;
  const project = data.project;
  const message = t.message(inr(payment.amount), formatFullDate(payment.receivedOn), project.name, number);
  return (
    <Window onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.title(inr(payment.amount))}</ModalTitle>
        <p className="t-detail create-intro">{[formatFullDate(payment.receivedOn), labels.invoices.modes[payment.mode] ?? payment.mode, project.clientName].filter(Boolean).join(' · ')}</p>
      </ModalHeader>
      <ModalBody>
        <dl className="details">
          <dt>{t.receipt}</dt>
          <dd>{can('invoices.view') ? <LinkButton spacing="compact" href={receiptPath(payment)}>{number ? t.openReceipt(number) : t.open}</LinkButton> : (number ?? '')}</dd>
          <dt>{t.invoice}</dt>
          <dd className="quick-actions">
            {invoice ? (
              <LinkButton spacing="compact" href={`/app/invoices/${invoice.id}`}>{invoice.number ?? labels.invoices.draftNumber}</LinkButton>
            ) : step?.canBill && can('invoices.create') ? (
              <>
                <span>{t.notBilled}</span>
                <Button spacing="compact" onClick={() => onRaise(step.id)}>{labels.hub.raiseInvoice}</Button>
              </>
            ) : (
              <span>{t.notBilled}</span>
            )}
          </dd>
        </dl>
      </ModalBody>
      <ModalFooter>
        {project.clientPhone && (
          <LinkButton iconBefore={WhatsappIcon} href={`${whatsappUrl(project.clientPhone)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{t.share}</LinkButton>
        )}
        <Button appearance="primary" onClick={onClose}>{t.done}</Button>
      </ModalFooter>
    </Window>
  );
}
