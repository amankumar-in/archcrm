import type { ComponentType } from 'react';
import BoardIcon from '@atlaskit/icon/core/board';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import ChartBarIcon from '@atlaskit/icon/core/chart-bar';
import ClipboardIcon from '@atlaskit/icon/core/clipboard';
import FileIcon from '@atlaskit/icon/core/file';
import FolderClosedIcon from '@atlaskit/icon/core/folder-closed';
import HomeIcon from '@atlaskit/icon/core/home';
import LocationIcon from '@atlaskit/icon/core/location';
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
  /** One-line summary shown on the module's page until it is built. */
  summary?: string;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

const n = labels.nav;

export const navSections: NavSection[] = [
  { items: [{ key: 'home', label: n.home, path: '/app', icon: HomeIcon }] },
  {
    title: n.sectionSales,
    items: [
      { key: 'leads', label: n.leads, path: '/app/leads', icon: PersonAddIcon, permission: 'leads.view',
        summary: 'Enquiries from ads, your website, WhatsApp, walk-ins and referrals, in one list.' },
      { key: 'pipeline', label: n.pipeline, path: '/app/pipeline', icon: BoardIcon, permission: 'deals.view',
        summary: 'Deals by stage, from first enquiry to booking advance.' },
      { key: 'contacts', planned: true, label: n.contacts, path: '/app/contacts', icon: PeopleGroupIcon, permission: 'contacts.view',
        summary: 'Clients, builders, channel partners and referrers.' },
      { key: 'site-visits', label: n.siteVisits, path: '/app/site-visits', icon: LocationIcon, permission: 'site_visits.view',
        summary: 'Scheduled visits, check-ins, measurements, photos and videos.' },
      { key: 'quotations', planned: true, label: n.quotations, path: '/app/quotations', icon: FileIcon, permission: 'quotations.view',
        summary: 'Room-wise BOQ and quotations with GST, versions and online acceptance.' },
    ],
  },
  {
    title: n.sectionWork,
    items: [
      { key: 'projects', planned: true, label: n.projects, path: '/app/projects', icon: OfficeBuildingIcon, permission: 'projects.view',
        summary: 'Booked projects from design to handover, with milestones and daily progress.' },
      { key: 'tasks', label: n.tasks, path: '/app/tasks', icon: TaskIcon, permission: 'tasks.view',
        summary: 'Your tasks and your team’s, with due dates and reminders.' },
      { key: 'calendar', planned: true, label: n.calendar, path: '/app/calendar', icon: CalendarIcon, permission: 'calendar.view',
        summary: 'Meetings, site visits, installations and deliveries in one calendar.' },
      { key: 'documents', planned: true, label: n.documents, path: '/app/documents', icon: FolderClosedIcon, permission: 'documents.view',
        summary: 'Drawings, contracts and files for every lead and project.' },
    ],
  },
  {
    title: n.sectionFinance,
    items: [
      { key: 'purchase', planned: true, label: n.purchase, path: '/app/purchase', icon: ClipboardIcon, permission: 'purchase.view',
        summary: 'Vendors, purchase orders, material receipts and vendor bills.' },
      { key: 'invoices', planned: true, label: n.invoices, path: '/app/invoices', icon: PageIcon, permission: 'invoices.view',
        summary: 'Proforma and tax invoices, receipts and payment links.' },
      { key: 'reports', planned: true, label: n.reports, path: '/app/reports', icon: ChartBarIcon, permission: 'reports.view',
        summary: 'Lead sources, conversion, sales performance and collections.' },
    ],
  },
];

export const settingsItem: NavItem = { key: 'settings', label: n.settings, path: '/app/settings', icon: SettingsIcon };

export const allNavItems = navSections.flatMap((s) => s.items);

/** The four main destinations on the phone tab bar; "More" opens the full menu. */
export const mobileTabKeys = ['home', 'leads', 'site-visits', 'tasks'] as const;
