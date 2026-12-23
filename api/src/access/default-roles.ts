// Roles every new workspace starts with. Firms can edit these (except Owner) or add their own.
import { allPermissions, type Permission, type RecordAccess } from './permissions.js';

export interface RoleTemplate {
  key: string;
  name: string;
  description: string;
  recordAccess: RecordAccess;
  permissions: Permission[];
}

const all = (module: string, actions = ['view', 'create', 'edit', 'delete']) =>
  actions.map((a) => `${module}.${a}` as Permission);
const noDelete = (module: string) => all(module, ['view', 'create', 'edit']);
const viewOnly = (module: string) => all(module, ['view']);

export const OWNER_ROLE_KEY = 'owner';

export const defaultRoles: RoleTemplate[] = [
  {
    key: OWNER_ROLE_KEY,
    name: 'Owner',
    description: 'Full access. Every organization keeps at least one owner. This role cannot be edited.',
    recordAccess: 'all',
    permissions: [...allPermissions],
  },
  {
    key: 'admin',
    name: 'Admin',
    description: 'Full access to all records and settings.',
    recordAccess: 'all',
    permissions: [...allPermissions],
  },
  {
    key: 'sales',
    name: 'Sales',
    description: 'Works leads from enquiry to booking: calls, site visits and quotations.',
    recordAccess: 'own',
    permissions: [
      ...noDelete('leads'),
      ...noDelete('contacts'),
      // Sending to many people at once is the owner's or an admin's call; sales sees what went out and who answered.
      ...viewOnly('campaigns'),
      ...noDelete('deals'),
      ...all('site_visits'),
      ...noDelete('quotations'),
      ...viewOnly('projects'),
      ...all('tasks'),
      ...all('calendar'),
      ...noDelete('documents'),
      'reports.view',
    ],
  },
  {
    key: 'designer',
    name: 'Designer',
    description: 'Prepares designs, selections and quotations for leads and projects.',
    recordAccess: 'own',
    permissions: [
      ...viewOnly('leads'),
      ...viewOnly('contacts'),
      ...viewOnly('deals'),
      ...noDelete('site_visits'),
      ...noDelete('quotations'),
      ...noDelete('projects'),
      ...all('tasks'),
      ...all('calendar'),
      ...noDelete('documents'),
    ],
  },
  {
    key: 'site_supervisor',
    name: 'Site supervisor',
    description: 'Runs work on site: measurements, daily progress reports and deliveries.',
    recordAccess: 'own',
    permissions: [
      ...viewOnly('contacts'),
      ...noDelete('site_visits'),
      // Supervisors write the daily progress report and update stages.
      ...noDelete('projects'),
      ...all('tasks'),
      ...all('calendar'),
      ...noDelete('documents'),
      // Material requests, and goods received on site (without cost prices).
      'purchase.view',
      'purchase.create',
      'purchase.edit',
    ],
  },
  {
    key: 'accounts',
    name: 'Accounts',
    description: 'Handles client payments and purchase orders.',
    recordAccess: 'all',
    permissions: [
      ...viewOnly('contacts'),
      ...viewOnly('deals'),
      ...viewOnly('projects'),
      ...viewOnly('quotations'),
      ...all('purchase'),
      ...all('invoices'),
      ...all('tasks'),
      ...all('calendar'),
      ...noDelete('documents'),
      'reports.view',
      'costs.view',
      'data.export',
    ],
  },
];
