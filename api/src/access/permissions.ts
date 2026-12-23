// The permission catalog. Every check in the API uses one of these keys.
// Keys are stable identifiers stored on roles; labels are what users see.

export const recordActions = ['view', 'create', 'edit', 'delete'] as const;
export type RecordAction = (typeof recordActions)[number];

export const modules = [
  { key: 'leads', label: 'Leads', actions: recordActions },
  { key: 'contacts', label: 'Contacts', actions: recordActions },
  { key: 'campaigns', label: 'Campaigns', actions: recordActions },
  { key: 'deals', label: 'Leads in the pipeline', actions: recordActions },
  { key: 'site_visits', label: 'Site visits', actions: recordActions },
  { key: 'projects', label: 'Projects', actions: recordActions },
  { key: 'tasks', label: 'Tasks', actions: recordActions },
  { key: 'calendar', label: 'Calendar', actions: recordActions },
  { key: 'quotations', label: 'Quotations', actions: recordActions },
  { key: 'documents', label: 'Documents', actions: recordActions },
  { key: 'purchase', label: 'Purchase', actions: recordActions },
  { key: 'invoices', label: 'Invoices and payments', actions: recordActions },
  { key: 'reports', label: 'Reports', actions: ['view'] as const },
] as const;

export const adminPermissions = [
  { key: 'costs.view', label: 'See prices and money: cost prices, margins, contract values and client payments' },
  { key: 'data.import', label: 'Import data' },
  { key: 'data.export', label: 'Export data' },
  { key: 'settings.workspace', label: 'Manage organization settings' },
  { key: 'settings.users', label: 'Manage users' },
  { key: 'settings.roles', label: 'Manage roles' },
] as const;

export type ModuleKey = (typeof modules)[number]['key'];
export type Permission =
  | {
      [M in (typeof modules)[number] as M['key']]: `${M['key']}.${M['actions'][number]}`;
    }[ModuleKey]
  | (typeof adminPermissions)[number]['key'];

export const allPermissions: Permission[] = [
  ...modules.flatMap((m) => m.actions.map((a) => `${m.key}.${a}` as Permission)),
  ...adminPermissions.map((p) => p.key),
];

const permissionSet = new Set<string>(allPermissions);

export function isPermission(value: string): value is Permission {
  return permissionSet.has(value);
}

export const recordAccessLevels = [
  { key: 'own', label: 'Own records', description: 'Records they own or are assigned to, and those of everyone who reports to them' },
  { key: 'team', label: 'Team records', description: 'Also the records of everyone on their teams and the teams under them' },
  { key: 'branch', label: 'Branch records', description: 'Also the records of everyone who works from their branch' },
  { key: 'all', label: 'All records', description: 'Every record in the organization' },
] as const;
export type RecordAccess = (typeof recordAccessLevels)[number]['key'];

/** Modules not built yet: their keys stay valid on roles, but the roles screen does not offer them. */
const notBuiltYet = new Set<string>([]);

/** The catalog as sent to the web app for the roles screen. */
export const permissionCatalog = {
  actions: recordActions,
  modules: modules.filter((m) => !notBuiltYet.has(m.key)).map((m) => ({ key: m.key, label: m.label, actions: [...m.actions] })),
  admin: adminPermissions.map((p) => ({ ...p })),
  recordAccess: recordAccessLevels.map((r) => ({ ...r })),
};
