import { wideMenu } from './fields';
import { AsyncSelect } from '@atlaskit/select';
import { useState } from 'react';
import { api } from '../lib/api';
import { labels } from '../labels';
import type { CustomObject } from '../lib/custom-objects';

export type PickedRecord = { id: string; label: string };
const searchType: Record<string, string> = { project: 'projects', contact: 'contacts', deal: 'leads', lead: 'leads' };

/** Find one record by typing its name, number or phone: a lead, contact, deal, project or the firm's own object. */
export function RecordPicker({ object, id, value, onChange, placeholder, invalid, label }: { object: string; id: string; value: PickedRecord | null; onChange: (v: PickedRecord | null) => void; placeholder: string; invalid?: boolean; label?: string }) {
  // The list is short when it opens and grows as results arrive, so the side with room is chosen up front.
  const [above, setAbove] = useState(false);
  return (
    <AsyncSelect className="is-search"
      key={object}
      inputId={id}
      aria-label={label}
      cacheOptions
      defaultOptions
      isClearable
      isInvalid={invalid}
      placeholder={placeholder}
      noOptionsMessage={({ inputValue }) => (inputValue ? labels.fields.noRecordFound : labels.fields.typeToFind)}
      loadOptions={async (s: string) => {
        if (!(object in searchType)) {
          const res = await api<{ records: Array<{ id: string; name: string; number: number }>; object: CustomObject }>(`/api/custom-objects/${object}/records?q=${encodeURIComponent(s.trim())}`);
          return res.records.slice(0, 50).map((r) => ({ value: r.id, label: `${r.name} · #${r.number}`, name: r.name }));
        }
        const res = await api<{ groups: Array<{ hits: Array<{ id: string; title: string; sub: string; leadId?: string | null; dealId?: string | null }> }> }>(`/api/search?types=${searchType[object]}&limit=20&q=${encodeURIComponent(s)}`);
        // The pipeline and the leads are searched as one; what is linked is the row the field asks for.
        const idOf = (h: { id: string; leadId?: string | null; dealId?: string | null }) => (object === 'deal' ? h.dealId : object === 'lead' ? h.leadId : h.id);
        return (res.groups[0]?.hits ?? []).flatMap((h) => { const id = idOf(h); return id ? [{ ...h, id }] : []; }).map((h) => ({ value: h.id, label: h.sub ? `${h.title} · ${h.sub}` : h.title, name: h.title }));
      }}
      value={value ? { value: value.id, label: value.label, name: value.label } : null}
      onChange={(o) => onChange(o ? { id: o.value, label: o.name } : null)}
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
