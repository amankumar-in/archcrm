import { AsyncSelect } from '@atlaskit/select';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { labels } from '../labels';
import { FolderClosedIcon, OfficeBuildingIcon, PersonIcon, UserFocusIcon } from '../ui/icons';
import { wideMenu, Wrap, type FieldProps } from './fields';

export type RecordType = 'leads' | 'projects' | 'contacts' | 'quotations';
export interface FoundRecord {
  type: RecordType;
  id: string;
  name: string;
  sub?: string;
  /** A lead in the pipeline is also a row there; its tasks and visits hang on that row. */
  leadId?: string | null;
  dealId?: string | null;
}
type Option = FoundRecord & { value: string; label: string };

const t = labels.recordSearch;
const icons = { leads: UserFocusIcon, projects: OfficeBuildingIcon, contacts: PersonIcon, quotations: FolderClosedIcon };

/** What a record is called, when a form is opened from its page and only its id is known. */
export function useRecord(ids: { projectId?: string | null; leadId?: string | null; dealId?: string | null; contactId?: string | null }): FoundRecord | null {
  const [type, id]: [RecordType, string | null | undefined] = ids.projectId ? ['projects', ids.projectId] : (ids.dealId ?? ids.leadId) ? ['leads', ids.dealId ?? ids.leadId] : ['contacts', ids.contactId];
  const q = useQuery({
    queryKey: ['record-name', type, id],
    enabled: Boolean(id),
    queryFn: () => api<{ groups: Array<{ hits: Array<{ id: string; title: string; sub: string; leadId?: string | null; dealId?: string | null }> }> }>(`/api/search?types=${type}&id=${id}&limit=1`),
  });
  const hit = q.data?.groups[0]?.hits[0];
  return hit ? { type, id: hit.id, name: hit.title, sub: hit.sub, leadId: hit.leadId, dealId: hit.dealId } : null;
}

/** The ids to save for a chosen record. A lead in the pipeline carries its row there. */
export const recordIds = (r: FoundRecord | null) => ({
  projectId: r?.type === 'projects' ? r.id : null,
  dealId: r?.type === 'leads' ? (r.dealId ?? null) : null,
  leadId: r?.type === 'leads' && !r.dealId ? (r.leadId ?? r.id) : null,
  contactId: r?.type === 'contacts' ? r.id : null,
});

function Row({ o, brief }: { o: FoundRecord; brief: boolean }) {
  const Icon = icons[o.type];
  return (
    <span className="rs-row">
      {!brief && <span className="rs-icon" aria-hidden="true"><Icon label="" /></span>}
      <span className="rs-text">
        <span className="rs-name">{brief ? t.chosen(t.one[o.type]!, o.name) : o.name}</span>
        {!brief && o.sub && <span className="rs-sub">{o.sub}</span>}
      </span>
    </span>
  );
}

/**
 * The one way to choose a lead, project or contact: type a name, a number or a phone. Before anything is typed it lists
 * the latest of each. The server searches, so it is as quick with ten thousand records as with ten.
 */
export function RecordSearch({ id, label, types, value, onChange, placeholder, invalid, disabled }: { id: string; label?: string; types: RecordType[]; value: FoundRecord | null; onChange: (r: FoundRecord | null) => void; placeholder?: string; invalid?: boolean; disabled?: boolean }) {
  const [above, setAbove] = useState(false);
  const load = async (text: string) => {
    const q = text.trim();
    const res = await api<{ groups: Array<{ type: RecordType; hits: Array<{ id: string; title: string; sub: string; phone?: string | null; leadId?: string | null; dealId?: string | null }> }> }>(`/api/search?types=${types.join(',')}&limit=${q ? 8 : 4}&q=${encodeURIComponent(q)}`);
    return types.flatMap((type) => {
      const hits = res.groups.find((g) => g.type === type)?.hits ?? [];
      return hits.length ? [{ label: q ? t.many[type]! : t.latest[type]!, options: hits.map((h): Option => ({ type, id: h.id, name: h.title, sub: h.sub, leadId: h.leadId, dealId: h.dealId, value: `${type}:${h.id}`, label: h.title })) }] : [];
    });
  };
  return (
    <AsyncSelect<Option>
      className={value ? 'is-search has-value' : 'is-search'}
      inputId={id}
      aria-label={label}
      cacheOptions
      defaultOptions
      isClearable
      isDisabled={disabled}
      isInvalid={invalid}
      placeholder={placeholder ?? t.hint(types.map((x) => t.one[x]!.toLowerCase()))}
      noOptionsMessage={({ inputValue }) => (inputValue ? t.none(inputValue) : t.empty)}
      loadingMessage={() => t.looking}
      loadOptions={load}
      value={value ? { ...value, value: `${value.type}:${value.id}`, label: value.name } : null}
      onChange={(o) => onChange(o)}
      formatOptionLabel={(o, meta) => <Row o={o} brief={meta.context === 'value'} />}
      menuPosition="fixed"
      menuPlacement={above ? 'top' : 'bottom'}
      onMenuOpen={() => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        setAbove(!!box && window.innerHeight - box.bottom < 320 && box.top > window.innerHeight - box.bottom);
      }}
      menuPortalTarget={document.body}
      classNamePrefix="modal-select"
      styles={wideMenu}
    />
  );
}

export function RecordField({ id, label, required, error, hint, hideLabel, ...rest }: FieldProps & Omit<Parameters<typeof RecordSearch>[0], 'id' | 'label' | 'invalid'>) {
  return (
    <Wrap {...{ id, label, required, error, hint, hideLabel }}>
      <RecordSearch id={id} invalid={Boolean(error)} {...rest} />
    </Wrap>
  );
}
