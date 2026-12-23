// Help: short answers, each a few steps. A word between asterisks is a button or a place in ArchCRM, taken from the
// same labels as the screens, so renaming a button renames it here too.
import { labels as l } from '../../labels';

export type HelpGroup = 'start' | 'leads' | 'money' | 'site' | 'purchase';
export interface Article {
  key: string;
  group: HelpGroup;
  title: string;
  /** Other words people search with. */
  words: string;
  /** What is needed first, or who can do it. */
  before?: string;
  steps: string[];
  /** The one or two things people get wrong. */
  notes?: string[];
  /** The page in ArchCRM where it starts. */
  open: { label: string; to: string };
  more?: string[];
}

const b = (text: string) => `*${text}*`;
const leads = { label: l.nav.leads, to: '/app/leads' };
const projects = { label: l.nav.projects, to: '/app/projects' };
const quotations = { label: l.nav.quotations, to: '/app/quotations' };
const invoices = { label: l.nav.invoices, to: '/app/invoices' };
const purchase = { label: l.nav.purchase, to: '/app/purchase' };
const settings = b(l.nav.settings);

export const groups: Array<{ key: HelpGroup; title: string }> = [
  { key: 'start', title: 'Setting up' },
  { key: 'leads', title: 'Leads and quotations' },
  { key: 'money', title: 'Payments and GST' },
  { key: 'site', title: 'Projects and site' },
  { key: 'purchase', title: 'Materials and vendors' },
];

export const articles: Article[] = [
  {
    key: 'first-project',
    group: 'start',
    title: 'From a new lead to a project',
    words: 'start begin first how it works flow enquiry booking convert deal new client',
    steps: [
      `Open ${b(l.nav.leads)} and press ${b(l.leads.newTitle)}. Enter the name, phone number and lead source, then press ${b(l.leadNew.createOpen)}.`,
      `Press ${b(l.visits.schedule)}. Choose the date, time and who will go, then press ${b(l.bookVisit.book)}.`,
      `After the visit, open the lead’s ${b(l.nav.quotations)} tab and press ${b(l.quotes.newQuote)}. Add the items and rates.`,
      `Press ${b(l.quoteEdit.send)} and choose ${b(l.quoteEdit.whatsapp)}, ${b(l.quoteEdit.email)} or ${b(l.quoteEdit.copy)}.`,
      `When the client agrees, open the quotation and press ${b(l.quotes.markAccepted)}. Say whether the advance has come, keep ${b(l.quotes.startProject)} ticked, and press ${b(l.quotes.markAccepted)}.`,
    ],
    notes: ['The project opens with its stages, dates and payment schedule. The lead moves to Booked by itself.'],
    open: leads,
    more: ['send-quotation', 'advance', 'site-report'],
  },
  {
    key: 'organization-details',
    group: 'start',
    title: 'Add your logo, GSTIN and bank details',
    words: 'company profile letterhead address upi account ifsc pan print quotation header firm name',
    before: 'They are printed on quotations, invoices and purchase orders.',
    steps: [
      `Open ${settings}, then ${b(l.settings.firm)}.`,
      `Beside ${b(l.firm.sectionTax)}, press ${b(l.common.edit)}, enter the GSTIN and PAN, and press ${b(l.common.save)}.`,
      `Do the same for ${b(l.firm.sectionAddress)} and ${b(l.firm.sectionBank)}.`,
      `Under Logo, press ${b(l.firm.uploadLogo)}.`,
    ],
    notes: ['Without a GSTIN, a tax invoice with GST cannot be issued.', 'The state in the registered address decides whether an invoice has CGST and SGST, or IGST.'],
    open: { label: l.settings.firm, to: '/app/settings/firm' },
    more: ['gst'],
  },
  {
    key: 'import',
    group: 'start',
    title: 'Import leads, contacts or vendors from Excel',
    words: 'upload csv xlsx google sheets spreadsheet bulk old data list paste undo duplicate',
    before: `Your role needs the “Import data” permission.`,
    steps: [
      `Open ${b(l.nav.leads)}, press the ⋯ menu, then ${b(l.leadBoard.importLeads)}. For contacts or vendors, press ${b(l.bulkTasks.importBtn)} on that page. On a phone, press ${b(l.nav.more)}, then ${b(l.home.first.import)} or ${b(l.home.first.importContacts)}.`,
      'Choose the Excel or CSV file, or copy the rows in Excel and paste them.',
      `Look at ${b(l.importWizard.check)}: words that match none of the choices, and people who are already in ArchCRM. Press any value in the list to change it.`,
      'Fill in what is marked in red. A row without a name, or without a phone number and email, is left out.',
      'Press the Import button at the bottom right. It says how many will be imported.',
    ],
    notes: [
      'Words that fit no field are kept in Requirements (Notes for a contact), so nothing in your file is lost.',
      `To take an import back, open the import screen again and press ${b(l.importWizard.undo)} under ${b(l.importWizard.recent)}. This works for 30 days.`,
      'An old .xls file has to be saved as .xlsx in Excel first.',
    ],
    open: leads,
  },
  {
    key: 'add-staff',
    group: 'start',
    title: 'Add staff',
    words: 'user team member employee invite login designer supervisor accountant remove password reset',
    before: 'An owner or admin does this.',
    steps: [
      `Open ${settings}, then ${b(l.settings.users)}, and press ${b(l.settings.inviteUser)}.`,
      'Enter their email and choose their role.',
      `Press ${b(l.settings.inviteUser)}. Then press ${b(l.settings.shareWhatsApp)} or ${b(l.common.copy)} to give them the link.`,
      `They open the link, enter their name and a password, and press ${b(l.auth.acceptInvite)}.`,
    ],
    notes: ['ArchCRM does not send the link by itself. It works for 7 days.', `If someone forgets their password, open their name in ${b(l.settings.users)} and press ${b(l.settings.resetPassword)}.`],
    open: { label: l.settings.users, to: '/app/settings/users' },
    more: ['roles'],
  },
  {
    key: 'roles',
    group: 'start',
    title: 'What each person can see',
    words: 'permission access role hide price cost money private admin owner sales designer site supervisor accounts restrict',
    before: 'Each user has one role. The roles you start with:',
    steps: [
      '**Owner** and **Admin**: everything, including settings.',
      '**Sales**: their own leads, contacts, site visits and quotations. They see projects but cannot change them, and do not see costs.',
      '**Designer**: the leads and projects they work on, with quotations and drawings. No costs.',
      '**Site supervisor**: their own projects, site visits, daily reports and deliveries. No quotations, invoices or prices.',
      '**Accounts**: all invoices, payments, purchase and costs, and all projects and quotations to read.',
    ],
    notes: [
      `To change one, open ${settings}, ${b(l.settings.roles)}, choose the role, and set each line. ${b(l.settings.recordAccess)} decides between their own records, their team’s, their branch’s or all.`,
      'A manager also sees the records of the people who report to them.',
      'Someone given a task or a site visit can open the lead or project it is on.',
    ],
    open: { label: l.settings.roles, to: '/app/settings/roles' },
    more: ['add-staff'],
  },
  {
    key: 'whatsapp',
    group: 'start',
    title: 'Connect WhatsApp',
    words: 'whats app business api meta facebook number inbox template 24 hours chat message',
    before: 'Without this, WhatsApp buttons open WhatsApp on your phone or computer with the message ready. Connect a number to send and receive inside ArchCRM.',
    steps: [
      `Open ${settings}, then ${b(l.whatsapp.title)}, and press ${b(l.whatsapp.connect)}.`,
      'In the window Meta opens, log in with Facebook and choose or create your business.',
      'Add the phone number and enter the code Meta sends to it.',
      `Press ${b(l.whatsapp.paymentLink)} and add a payment method there. Meta charges for template messages.`,
    ],
    notes: [
      `Replies from clients come to ${b(l.nav.inbox)}.`,
      'More than 24 hours after a client’s last message, WhatsApp allows only templates that Meta has approved.',
    ],
    open: { label: l.whatsapp.title, to: '/app/settings/whatsapp' },
  },
  {
    key: 'send-quotation',
    group: 'leads',
    title: 'Send a quotation',
    words: 'quote estimate boq proposal price pdf share client link draft whatsapp email',
    steps: [
      `Open the lead and its ${b(l.nav.quotations)} tab, then press ${b(l.quotes.newQuote)}.`,
      `Type each item with its quantity and rate. ${b(l.quotes.startFromTemplate)} fills in a ready list.`,
      `Check ${b(l.quoteEdit.plan)}, ${b(l.quotes.validUntil)} and ${b(l.quotes.placeOfSupply)}.`,
      `Press ${b(l.quoteEdit.send)}, then ${b(l.quoteEdit.whatsapp)}, ${b(l.quoteEdit.email)} or ${b(l.quoteEdit.copy)}.`,
      `If you have already given it on paper or as a PDF, press ${b(l.quoteEdit.markSent)} instead.`,
    ],
    notes: ['A quotation above your approval limit goes to the owner first.', 'The sent quotation shows when the client opened the link.'],
    open: quotations,
    more: ['accepted', 'gst'],
  },
  {
    key: 'accepted',
    group: 'leads',
    title: 'When the client accepts or refuses a quotation',
    words: 'accept approve sign reject decline lost won booked book project start revise new version change discount negotiate',
    steps: [
      `Open the quotation. The client can press Accept on the link you sent, or you press ${b(l.quotes.markAccepted)}.`,
      `Say whether the advance was received. Keep ${b(l.quotes.startProject)} ticked to start the project now.`,
      `Press ${b(l.quotes.markAccepted)}.`,
      `If they say no, press ${b(l.quoteSent.declined)}.`,
    ],
    open: quotations,
    more: ['advance', 'first-project'],
  },
  {
    key: 'advance',
    group: 'money',
    title: 'Record an advance',
    words: 'booking amount token retainer deposit received money payment upi cheque cash receipt',
    steps: [
      `If the quotation is not accepted yet: open it, press ${b(l.quotes.markAccepted)}, and choose Received under Advance. Enter the date, mode and UTR or cheque number.`,
      `If the project has started: open the project, then ${b(l.hub.tabs.money)}, and press ${b(l.projects.recordPayment)}.`,
      `Choose the advance under ${b(l.payment.step)}, enter the amount, date and mode, and press ${b(l.payment.record)}.`,
    ],
    notes: [
      `The money shows in the project’s payment schedule. Press ${b(l.hub.raiseInvoice)} beside it to bill it.`,
      'Record a payment once: a payment recorded on the invoice shows on the project, and the other way round.',
      `If the client deducted TDS, open ${b(l.payment.less)} and enter it there.`,
    ],
    open: projects,
    more: ['invoice', 'gst'],
  },
  {
    key: 'invoice',
    group: 'money',
    title: 'Raise an invoice and record its payment',
    words: 'bill tax invoice instalment stage payment due reminder outstanding receivable credit note wrong invoice cancel',
    steps: [
      `Open the project, then ${b(l.hub.tabs.money)}. Press ${b(l.hub.raiseInvoice)} beside the payment that is due.`,
      `Check the items, dates and GST, and press ${b(l.quoteEdit.send)}.`,
      `Choose ${b(l.quoteEdit.whatsapp)}, ${b(l.quoteEdit.email)}, ${b(l.quoteEdit.copy)} or ${b(l.quoteEdit.markSent)}. The invoice gets its number now.`,
      `When the money comes, open the invoice and press ${b(l.invoices.recordPayment)}.`,
    ],
    notes: [`A sent invoice cannot be deleted, because GST needs every number accounted for. To correct one, open ${b(l.invoices.more)} on the invoice and press ${b(l.invoices.newCreditNote)}.`],
    open: invoices,
    more: ['advance', 'gst'],
  },
  {
    key: 'gst',
    group: 'money',
    title: 'GST and place of supply',
    words: 'cgst sgst igst tax state gstin hsn sac 18% rate other state interstate',
    before: 'Work on a building is taxed in the state where the building is, not where the client lives.',
    steps: [
      `Add your own state and GSTIN in ${settings}, ${b(l.settings.firm)}.`,
      `Enter the site address on the lead or quotation. ArchCRM reads ${b(l.quotes.placeOfSupply)} from it.`,
      `Check ${b(l.quotes.placeOfSupply)} on the quotation or invoice, and change it there if it is wrong.`,
      'Same state as yours: the tax is split into CGST and SGST. Another state: it is IGST.',
      'The GST rate is set on each item.',
    ],
    notes: [`For a client with a GSTIN, enter it under ${b(l.quoteEdit.address)} so that it is printed and they can claim the credit.`, 'If you are not sure which rate applies to your work, ask your accountant.'],
    open: { label: l.settings.firm, to: '/app/settings/firm' },
    more: ['organization-details', 'invoice'],
  },
  {
    key: 'site-report',
    group: 'site',
    title: 'Write a daily site report',
    words: 'dpr daily progress photos site update supervisor labour workers attendance client update share',
    steps: [
      `Open the project and press ${b(l.projects.addReport)}.`,
      `Choose the stage and write ${b(l.projects.workDone)}.`,
      `Add photos and the number of ${b(l.projects.manpower)}, then press ${b(l.common.save)}.`,
      `To send it, open ${b(l.hub.tabs.reports)} and press ${b(l.projects.shareReport)}.`,
    ],
    notes: [`The client sees the report on their project page only if ${b(l.projects.shareWithClient)} is ticked.`, `For a day you missed, press ${b(l.projects.reportOtherDay)} in ${b(l.hub.tabs.reports)}.`],
    open: projects,
    more: ['stages', 'ask-material'],
  },
  {
    key: 'stages',
    group: 'site',
    title: 'Start and finish the stages of a project',
    words: 'schedule progress percent delay late date handover complete task gantt timeline',
    steps: [
      `Open the project, then ${b(l.hub.tabs.schedule)}.`,
      `Press ${b(l.projectView.start)} beside a stage when work begins, and ${b(l.projectView.markDone)} when it is finished.`,
      'Press the name of a stage to change its dates.',
    ],
    notes: ['A payment tied to a stage falls due when the stage is marked done.'],
    open: projects,
    more: ['invoice', 'site-report'],
  },
  {
    key: 'ask-material',
    group: 'site',
    title: 'Ask for material from site',
    words: 'indent request requirement material cement plywood supervisor',
    steps: [
      `Open the project. Beside its tabs, press ${b(l.hub.moreTabs)}, then ${b(l.hub.tabs.materials)}.`,
      `Press ${b(l.siteOps.ask)}. Enter the material, quantity and the date it is needed.`,
      `Press ${b(l.siteOps.send)}. The office makes the purchase order from it.`,
    ],
    open: projects,
    more: ['order-material'],
  },
  {
    key: 'order-material',
    group: 'purchase',
    title: 'Order material from a vendor',
    words: 'purchase order po supplier vendor buy shop plywood hardware rate',
    steps: [
      `Open ${b(l.nav.purchase)} and press ${b(l.purchase.add)}.`,
      `Type the vendor’s name. If it is new, choose Use and the name. Then choose the project.`,
      'Add each item with its quantity, rate and GST.',
      `Press ${b(l.poView.sendVendor)}, then ${b(l.quoteEdit.whatsapp)} or ${b(l.purchase.copyLink)}. If you ordered on the phone, press ${b(l.quoteEdit.markSent)}.`,
    ],
    open: purchase,
    more: ['delivery'],
  },
  {
    key: 'delivery',
    group: 'purchase',
    title: 'Record a delivery, the vendor’s bill and its payment',
    words: 'grn challan goods received rejected short material bill pay vendor payable due',
    steps: [
      `Open the purchase order and press ${b(l.purchase.receive)}.`,
      `Press ${b(l.poView.allArrived)}, or enter what was accepted and rejected for each item. Add a photo of the challan and press ${b(l.poView.saveDelivery)}.`,
      `When the bill comes, press ${b(l.pay.newBill)} on the purchase order, check it against the vendor’s bill and save it.`,
      `To pay it, open ${b(l.nav.purchase)}, ${b(l.pay.tabs.bills)}, and press ${b(l.pay.recordPayment)} beside the bill.`,
    ],
    open: purchase,
    more: ['order-material'],
  },
];
