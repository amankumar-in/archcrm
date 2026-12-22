import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useBranches } from '../lib/branches';
import { labels } from '../labels';
import { SelectField } from './fields';
import { toast } from './Toast';

const t = labels.branches;

/** The open branches to choose from, with the one already chosen even after it closed. */
const choices = (branches: ReturnType<typeof useBranches>['branches'], value: string | null | undefined) => branches.filter((b) => !b.closedAt || b.id === value).map((b) => ({ key: b.id, label: b.name }));

/** The branch in a form. Not shown while the organization has one office. */
export function BranchField({ id, value, onChange, hint, placeholder, clearable }: { id: string; value: string | null | undefined; onChange: (v: string | null) => void; hint?: string; placeholder?: string; clearable?: boolean }) {
  const { branches, several } = useBranches();
  if (!several) return null;
  return <SelectField id={id} label={t.one} options={choices(branches, value)} value={value ?? null} onChange={onChange} hint={hint} placeholder={placeholder} clearable={clearable} />;
}

type Kind = 'lead' | 'deal' | 'project' | 'quotation' | 'invoice' | 'order' | 'bill';

/**
 * The branch of a record, changed where it is shown: a line among other details, or a field in a document that is being
 * written. Quotations, invoices and orders can only move as drafts, because their tax and number come from the branch.
 */
export function RecordBranch({ kind, id, value, canEdit, field }: { kind: Kind; id: string; value: string | null | undefined; canEdit: boolean; field?: boolean }) {
  const queryClient = useQueryClient();
  const { branches, several, nameOf } = useBranches();
  if (!several) return null;
  const move = async (branchId: string | null) => {
    if (!branchId || branchId === value) return;
    await api(`/api/branches/of/${kind}/${id}`, { method: 'PUT', json: { branchId } });
    await queryClient.invalidateQueries();
    toast(t.moved(nameOf(branchId)), { kind: 'success' });
  };
  if (field) return <SelectField id={`branch-${kind}`} label={t.one} options={choices(branches, value)} value={value ?? null} onChange={(v) => void move(v)} />;
  return (
    <>
      <dt>{t.one}</dt>
      <dd>
        {canEdit ? (
          <select className="hs-inline-select" aria-label={t.one} value={value ?? ''} onChange={(e) => void move(e.currentTarget.value)}>
            {choices(branches, value).map((b) => (
              <option key={b.key} value={b.key}>{b.label}</option>
            ))}
          </select>
        ) : (
          nameOf(value) || '—'
        )}
      </dd>
    </>
  );
}
