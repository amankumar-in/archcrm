import type { ComponentType } from 'react';
import BoardIcon from '@atlaskit/icon/core/board';
import CommentIcon from '@atlaskit/icon/core/comment';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import ChartBarIcon from '@atlaskit/icon/core/chart-bar';
import ClipboardIcon from '@atlaskit/icon/core/clipboard';
import FileIcon from '@atlaskit/icon/core/file';
import FolderClosedIcon from '@atlaskit/icon/core/folder-closed';
import HomeIcon from '@atlaskit/icon/core/home';
import LocationIcon from '@atlaskit/icon/core/location';
import MapIcon from '@atlaskit/icon/core/globe';
import MegaphoneIcon from '@atlaskit/icon/core/megaphone';
import OfficeBuildingIcon from '@atlaskit/icon/core/office-building';
import PageIcon from '@atlaskit/icon/core/page';
import PeopleGroupIcon from '@atlaskit/icon/core/people-group';
import PersonAddIcon from '@atlaskit/icon/core/person-add';
import SettingsIcon from '@atlaskit/icon/core/settings';
import TaskIcon from '@atlaskit/icon/core/task';
import type { NewCoreIconProps } from '@atlaskit/icon';
import { labels } from '../labels';

export interface NavItem {
  /** Not built yet: kept out of the menu so trial users don't hit dead ends. */
  planned?: boolean;
  key: string;
  label: string;
  path: string;
  icon: ComponentType<NewCoreIconProps>;
  /** Permission needed to see the item. Undefined means everyone. */
  permission?: string;
  /** Or any one of these. */
  anyOf?: string[];
  /** One-line summary shown on the module's page until it is built. */
  summary?: string;
  /** Colour of the module's icon tile in page headers (Salesforce-style object icons). */
  tone?: string;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

const n = labels.nav;

const item = {
  dashboard: { tone: 'blue', key: 'home', label: n.dashboard, path: '/app', icon: HomeIcon },
  inbox: { tone: 'green', key: 'inbox', label: n.inbox, path: '/app/inbox', icon: CommentIcon, permission: 'leads.view',
    summary: 'Every client’s WhatsApp conversation in one place.' },
  leads: { tone: 'teal', key: 'leads', label: n.leads, path: '/app/leads', icon: PersonAddIcon, permission: 'leads.view',
    summary: 'Enquiries from ads, your website, WhatsApp, walk-ins and referrals, in one list.' },
  pipeline: { tone: 'orange', key: 'pipeline', label: n.pipeline, path: '/app/pipeline', icon: BoardIcon, permission: 'deals.view',
    summary: 'Deals by stage, from first enquiry to booking advance.' },
  contacts: { tone: 'yellow', key: 'contacts', label: n.contacts, path: '/app/contacts', icon: PeopleGroupIcon, permission: 'contacts.view',
    summary: 'Clients, builders, channel partners, vendors and referrers.' },
  campaigns: { tone: 'red', key: 'campaigns', label: n.campaigns, path: '/app/campaigns', icon: MegaphoneIcon, permission: 'campaigns.view',
    summary: 'One message to many leads and contacts, with who read it and replied.' },
  projects: { tone: 'green', key: 'projects', label: n.projects, path: '/app/projects', icon: OfficeBuildingIcon, permission: 'projects.view',
    summary: 'Booked projects from design to handover, with milestones and daily progress.' },
  tasks: { tone: 'blue', key: 'tasks', label: n.tasks, path: '/app/tasks', icon: TaskIcon, permission: 'tasks.view',
    summary: 'Your tasks and your team’s, with due dates and reminders.' },
  calendar: { tone: 'red', key: 'calendar', label: n.calendar, path: '/app/calendar', icon: CalendarIcon, permission: 'calendar.view',
    summary: 'Meetings, site visits, installations and deliveries in one calendar.' },
  siteVisits: { tone: 'teal', key: 'site-visits', label: n.siteVisits, path: '/app/site-visits', icon: LocationIcon, permission: 'site_visits.view',
    summary: 'Scheduled visits, check-ins, measurements, photos and videos.' },
  map: { tone: 'blue', key: 'map', label: n.map, path: '/app/map', icon: MapIcon, anyOf: ['leads.view', 'site_visits.view', 'projects.view'],
    summary: 'Leads, site visits and projects on one map.' },
  quotations: { tone: 'lime', key: 'quotations', label: n.quotations, path: '/app/quotations', icon: FileIcon, permission: 'quotations.view',
    summary: 'Room-wise BOQ and quotations with GST, versions and online acceptance.' },
  purchase: { tone: 'orange', key: 'purchase', label: n.purchase, path: '/app/purchase', icon: ClipboardIcon, permission: 'purchase.view',
    summary: 'Vendors, purchase orders and deliveries.' },
  documents: { tone: 'gray', key: 'documents', label: n.documents, path: '/app/documents', icon: FolderClosedIcon, permission: 'documents.view',
    summary: 'Drawings, contracts and files for every lead and project.' },
  invoices: { tone: 'green', key: 'invoices', label: n.invoices, path: '/app/invoices', icon: PageIcon, permission: 'invoices.view',
    summary: 'Proforma and tax invoices, receipts and payment links.' },
  reports: { tone: 'blue', key: 'reports', label: n.reports, path: '/app/reports', icon: ChartBarIcon, permission: 'reports.view',
    summary: 'Lead sources, conversion, sales performance and collections.' },
} satisfies Record<string, NavItem>;

/**
 * The menu grouped by the spine (spec step 4): your day first, then Sales (Lead → Deal → Quote), then Projects with
 * the work that happens on them, then Money. Recent projects are added under Projects by the shell.
 */
export const navSections: NavSection[] = [
  { items: [item.dashboard, item.inbox, item.tasks, item.calendar] },
  { title: labels.navGroups.sales, items: [item.leads, item.pipeline, item.quotations, item.contacts, item.campaigns] },
  { title: labels.navGroups.projects, items: [item.projects, item.siteVisits, item.map, item.purchase, item.documents] },
  { title: labels.navGroups.money, items: [item.invoices, item.reports] },
];

/** Whether a person with these permissions sees the item. */
export const seesItem = (i: Pick<NavItem, 'permission' | 'anyOf'>, can: (p: string) => boolean) => (!i.permission || can(i.permission)) && (!i.anyOf || i.anyOf.some(can));

export const settingsItem: NavItem = { key: 'settings', label: n.settings, path: '/app/settings', icon: SettingsIcon };

export const allNavItems = navSections.flatMap((s) => s.items);

/** The four phone tabs for each role (spec step 4); "More" opens the full menu. */
const tabsByRole: Record<string, string[]> = {
  owner: ['home', 'leads', 'projects', 'tasks'],
  admin: ['home', 'leads', 'projects', 'tasks'],
  sales: ['home', 'leads', 'site-visits', 'tasks'],
  designer: ['home', 'pipeline', 'projects', 'tasks'],
  site_supervisor: ['home', 'projects', 'site-visits', 'tasks'],
  accounts: ['home', 'invoices', 'purchase', 'projects'],
};
export const mobileTabKeys = ['home', 'leads', 'site-visits', 'tasks'] as const;
export const mobileTabsFor = (roleKey: string | undefined) => tabsByRole[roleKey ?? ''] ?? [...mobileTabKeys];

/** The module a page belongs to, for its header icon. Longest matching path wins. */
export function moduleFor(pathname: string): NavItem | undefined {
  const all = Object.values(item) as NavItem[];
  return all
    .filter((i) => (i.path === '/app' ? pathname === '/app' : pathname === i.path || pathname.startsWith(`${i.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
