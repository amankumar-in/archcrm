import EmptyState from '@atlaskit/empty-state';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { labels } from '../labels';
import { useNextStep, useSetup } from '../lib/setup';
import { useSession } from '../session/SessionProvider';
import { openCreate } from '../shell/GlobalCreate';
import Button, { LinkButton } from '../ui/Button';
import { Loading, PageHeader } from './common';

const t = labels.firstVisit;
type Press = { label: string; run?: () => unknown; href?: string } | null | false;
type Section = 'leads' | 'contacts' | 'quotations' | 'projects' | 'visits' | 'purchase' | 'invoices' | 'documents' | 'tasks' | 'reports' | 'campaigns' | 'inbox';

function Go({ press, primary }: { press: Exclude<Press, null | false>; primary?: boolean }) {
  const look = primary ? 'primary' : 'default';
  return press.href ? <LinkButton appearance={look} href={press.href}>{press.label}</LinkButton> : <Button appearance={look} onClick={() => void press.run!()}>{press.label}</Button>;
}

/**
 * A page of the menu before the organization has put anything in it: its name, what belongs there, and the press that
 * starts it, or the step that comes before. No tabs, filters or noughts. An address that asks for something (?new=1)
 * goes to the page itself.
 */
export function FirstVisit({ of, title, children }: { of: Section; title: string; children: ReactNode }) {
  const { search } = useLocation();
  const { can } = useSession();
  const setup = useSetup();
  const next = useNextStep();
  if (search) return children;
  if (setup.isPending) return <Loading />;
  const s = setup.data;
  if (!s?.empty.includes(of)) return children;
  const none = (x: Section) => s.empty.includes(x);

  const newLead: Press = can('leads.create') && { label: labels.leads.newTitle, run: () => openCreate('lead') };
  const newQuote: Press = can('quotations.create') && { label: labels.quotes.newQuote, href: '/app/quotations/new' };
  const newProject: Press = can('projects.create') && { label: t.newProject, href: '/app/projects/new' };
  // What is already owed to a shop is put in as its bill, with no order before it.
  const newBill: Press = can('purchase.create') && { label: labels.pay.newBill, href: '/app/purchase/bills/new' };
  const words = t[of] as { title: string; body: string; before?: string };
  // [the press, a quieter second one, whether something else comes first]
  const plan: Record<Section, [Press, Press, boolean?]> = {
    leads: [newLead, newLead && can('data.import') && { label: labels.home.first.import, href: '/app/leads?import=1' }],
    contacts: [can('contacts.create') && { label: labels.contacts.add, run: () => openCreate('contact') }, can('contacts.create') && can('data.import') && { label: labels.home.first.importContacts, href: '/app/contacts?import=1' }],
    quotations: none('leads') && newLead ? [newLead, newQuote, true] : [s.toQuote ? next : newQuote, null],
    projects: [next ?? newProject, next && newProject && { ...newProject, label: labels.home.first.running }],
    visits: [can('site_visits.create') && { label: labels.visits.schedule, run: () => openCreate('visit') }, null],
    purchase: none('projects') && newProject ? [newProject, newBill, true] : [can('purchase.create') && { label: labels.purchase.add, href: '/app/purchase/new' }, newBill],
    invoices: none('projects') && newProject ? [newProject, can('invoices.create') && { label: labels.invoices.new, href: '/app/invoices?new=tax' }, true] : [can('invoices.create') && { label: labels.invoices.new, href: '/app/invoices?new=tax' }, null],
    documents: [can('documents.create') && { label: labels.documents.upload, run: () => openCreate('document') }, null],
    tasks: [can('tasks.create') && { label: labels.home.t.addTask, run: () => openCreate('task') }, null],
    reports: [next, null],
    campaigns: none('contacts') && can('contacts.create') ? [{ label: labels.contacts.add, run: () => openCreate('contact') }, newLead && can('data.import') && { label: labels.home.first.import, href: '/app/leads?import=1' }, true] : [can('campaigns.create') && { label: labels.campaigns.create, href: '/app/campaigns/new' }, null],
    inbox: [can('settings.workspace') && { label: t.connect, href: '/app/settings/whatsapp' }, null],
  };
  const [press, second, waits] = plan[of];
  return (
    <>
      <PageHeader title={title} />
      <div className="card first-visit">
        <EmptyState
          header={words.title}
          headingLevel={2}
          description={(waits && words.before) || words.body}
          primaryAction={press ? <Go press={press} primary /> : undefined}
          secondaryAction={second ? <Go press={second} /> : undefined}
        />
      </div>
    </>
  );
}
