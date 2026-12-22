import { ChevronDownIcon } from '../ui/icons';
import { PeopleGroupIcon } from '../ui/icons';
import { PersonAvatarIcon } from '../ui/icons';
import Popup from '@atlaskit/popup';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useMemo, useState, type ReactNode } from 'react';
import { labels } from '../labels';
import { useBranches } from '../lib/branches';
import { usePeople, type PeopleGroup } from '../lib/people';
import { wideMenu, Wrap, type FieldProps } from './fields';
import { Initials } from './Initials';

const t = labels.people;

interface Choice {
  value: string;
  label: string;
  /** Role and manager, or how many people a team stands for. */
  sub?: string;
  image?: string | null;
  kind: 'person' | 'team' | 'plain';
  depth: number;
  find: string;
}
interface Group {
  label: string;
  options: Choice[];
}

export interface Extra {
  value: string;
  label: string;
}
interface Scope {
  /** Choices above the people, such as Me, Unassigned or "The owner". */
  extra?: Extra[];
  /** For filters: also offer each team and "a manager and everyone under them". */
  teams?: boolean;
  /** Only these people (the members of a project). */
  only?: string[];
  except?: string[];
  /** Use the person's name as the value (lists that filter on the shown name). */
  byName?: boolean;
}

function useChoices({ extra, teams: withTeams, only, except, byName }: Scope, keep: string[]): Group[] {
  const { groups, managers, teams, members, expand } = usePeople();
  const { branches, several: hasBranches } = useBranches();
  const lists = JSON.stringify([extra, only, except, keep]);
  return useMemo(() => {
    const out: Group[] = [];
    if (extra?.length) out.push({ label: '', options: extra.map((e) => ({ ...e, kind: 'plain', depth: 0, find: e.label })) });
    const allowed = (id: string) => (!only || only.includes(id)) && !except?.includes(id);
    const person = (g: PeopleGroup) =>
      g.rows
        .filter((r) => allowed(r.member.userId))
        .map(({ member: m, depth, managerName }): Choice => ({
          value: byName ? m.name : m.userId,
          label: m.name,
          sub: g.team?.leadId === m.userId ? t.leads(g.team.name) : m.roleName,
          image: m.image,
          kind: 'person',
          depth,
          find: [m.name, m.email, m.roleName, managerName, g.path].filter(Boolean).join(' '),
        }));
    if (withTeams && teams.length)
      out.push({ label: t.teams, options: groups.filter((g) => g.team).map((g) => ({ value: `team:${g.team!.id}`, label: g.team!.name, sub: t.people(expand(`team:${g.team!.id}`).length), kind: 'team', depth: g.depth, find: g.path })) });
    if (withTeams && hasBranches)
      out.push({ label: labels.branches.title, options: branches.map((b) => ({ value: `branch:${b.id}`, label: b.name, sub: t.people(b.people), kind: 'team', depth: 0, find: [b.name, b.city].filter(Boolean).join(' ') })) });
    if (withTeams && managers.length)
      out.push({ label: t.withPeople, options: managers.map((m) => ({ value: `under:${m.userId}`, label: t.under(m.name), sub: t.people(expand(`under:${m.userId}`).length), kind: 'team', depth: 0, find: m.name })) });
    const several = groups.length > 1;
    for (const g of groups) {
      const options = person(g);
      if (options.length) out.push({ label: g.team ? g.path : several ? t.noTeam : withTeams && out.length ? t.everyone : '', options });
    }
    // Someone who has left stays readable where they were already chosen.
    for (const id of keep) {
      const gone = members.find((m) => (byName ? m.name : m.userId) === id && m.status !== 'active');
      if (gone && !out.some((g) => g.options.some((o) => o.value === id))) out.push({ label: t.left, options: [{ value: id, label: gone.name, sub: t.hasLeft, image: gone.image, kind: 'person', depth: 0, find: gone.name }] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, managers, teams, members, expand, branches, withTeams, byName, lists]);
}

function Face({ o }: { o: Choice }) {
  if (o.kind === 'person') return <Initials name={o.label} image={o.image} small title={false} />;
  const Icon = o.kind === 'team' ? PeopleGroupIcon : PersonAvatarIcon;
  return (
    <span className="person-icon" aria-hidden="true">
      <Icon label="" color="currentColor" />
    </span>
  );
}

function PersonLabel({ o, brief }: { o: Choice; brief?: boolean }) {
  return (
    <span className={brief ? 'person-opt is-brief' : `person-opt person-in-${Math.min(o.depth, 5)}`}>
      <Face o={o} />
      <span className="person-opt-text">
        <span className="person-opt-name">{o.label}</span>
        {!brief && o.sub && <span className="person-opt-sub">{o.sub}</span>}
      </span>
    </span>
  );
}

const shared = {
  spacing: 'compact' as const,
  menuPlacement: 'auto' as const,
  // Menus render on <body> so a dialog, panel or the phone tab bar never covers them.
  menuPosition: 'fixed' as const,
  menuPortalTarget: typeof document === 'undefined' ? undefined : document.body,
  classNamePrefix: 'modal-select',
  styles: wideMenu,
  closeMenuOnScroll: (e: Event) => !(e.target instanceof Element && e.target.closest('.modal-select__menu')),
  formatGroupLabel: (g: { label?: string }) => g.label ?? '',
  noOptionsMessage: () => t.none,
  filterOption: (c: { data: unknown }, input: string) => input.toLowerCase().split(/\s+/).every((w) => (c.data as Choice).find.toLowerCase().includes(w)),
};

type OneProps = Scope & { id?: string; label?: string; value: string | null | undefined; onChange: (v: string | null) => void; clearable?: boolean; placeholder?: string; invalid?: boolean; disabled?: boolean; /** Open at once, for editing in place. */ open?: boolean; /** Without a box, for a value shown among other details. */ inline?: boolean; onBlur?: () => void };

/** The one people picker: teams, managers and the people under them, with photo or initials, role and search. */
export function PersonSelect({ id, label, value, onChange, clearable, placeholder = t.choose, invalid, disabled, open, inline, onBlur, ...scope }: OneProps) {
  // Without a box there is no room for a clear button beside the name, so "no one" is an answer in the list.
  const noOne = inline && clearable;
  const groups = useChoices(noOne ? { ...scope, extra: [{ value: '', label: placeholder }, ...(scope.extra ?? [])] } : scope, value ? [value] : []);
  const select = (
    <Select<Choice>
      {...shared}
      inputId={id}
      aria-label={label}
      options={groups}
      value={groups.flatMap((g) => g.options).find((o) => o.value === (value ?? '')) ?? null}
      onChange={(o) => onChange(noOne ? o?.value || null : (o?.value ?? null))}
      formatOptionLabel={(o, meta) => <PersonLabel o={o} brief={meta.context === 'value'} />}
      isClearable={clearable && !inline}
      placeholder={placeholder}
      isInvalid={invalid}
      isDisabled={disabled}
      appearance={inline ? 'subtle' : 'default'}
      autoFocus={open}
      defaultMenuIsOpen={open}
      onBlur={onBlur}
    />
  );
  return inline ? <span className="person-inline">{select}</span> : select;
}

export function PeopleSelect({ id, label, value, onChange, placeholder = t.chooseMany, invalid, ...scope }: Scope & { id?: string; label?: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; invalid?: boolean }) {
  const groups = useChoices(scope, value);
  const all = groups.flatMap((g) => g.options);
  return (
    <Select<Choice, true>
      {...shared}
      isMulti
      inputId={id}
      aria-label={label}
      options={groups}
      value={value.map((v) => all.find((o) => o.value === v)).filter((o): o is Choice => Boolean(o))}
      onChange={(list) => onChange(list.map((o) => o.value))}
      formatOptionLabel={(o, meta) => <PersonLabel o={o} brief={meta.context === 'value'} />}
      closeMenuOnSelect={false}
      placeholder={placeholder}
      isInvalid={invalid}
    />
  );
}

/** The picker as a form field, with the label, hint and error every other field has. */
export function PersonField({ id, label, required, error, hint, hideLabel, ...rest }: FieldProps & Omit<OneProps, 'id' | 'label' | 'invalid'>) {
  return (
    <Wrap {...{ id, label, required, error, hint, hideLabel }}>
      <PersonSelect id={id} invalid={Boolean(error)} {...rest} />
    </Wrap>
  );
}
export function PeopleField({ id, label, required, error, hint, hideLabel, ...rest }: FieldProps & Scope & { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <Wrap {...{ id, label, required, error, hint, hideLabel }}>
      <PeopleSelect id={id} invalid={Boolean(error)} {...rest} />
    </Wrap>
  );
}

/** The same list inside a popup or a sheet, for filters and bulk actions: tick several, or pick one and close. */
export function PeopleList({ value, onToggle, multi = true, ...scope }: Scope & { value: string[]; onToggle: (v: string) => void; multi?: boolean }) {
  const [q, setQ] = useState('');
  const groups = useChoices(scope, value);
  const words = q.toLowerCase().split(/\s+/);
  const shown = groups.map((g) => ({ ...g, options: g.options.filter((o) => words.every((w) => o.find.toLowerCase().includes(w))) })).filter((g) => g.options.length);
  return (
    <div className="people-list">
      {groups.reduce((n, g) => n + g.options.length, 0) > 7 && <Textfield isCompact aria-label={t.search} placeholder={t.search} value={q} onChange={(e) => setQ(e.currentTarget.value)} />}
      <div className="people-list-scroll">
        {shown.map((g, i) => (
          <div key={`${g.label}${i}`} role="group" aria-label={g.label || undefined}>
            {g.label && <p className="people-list-head">{g.label}</p>}
            {g.options.map((o) => {
              const on = value.includes(o.value);
              return (
                <button key={o.value} type="button" role={multi ? 'checkbox' : undefined} aria-checked={multi ? on : undefined} className={on ? 'people-row is-on' : 'people-row'} onClick={() => onToggle(o.value)}>
                  <PersonLabel o={o} />
                </button>
              );
            })}
          </div>
        ))}
        {!shown.length && <p className="muted">{t.none}</p>}
      </div>
    </div>
  );
}

/**
 * The picker inside a phone sheet: the choice on one line, and the list opens in the sheet itself. A floating menu
 * would close as soon as the keyboard moves the page.
 */
export function PeopleChoices({ title, value, onChange, ...scope }: Scope & { title: string; value: string | null | undefined; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(!title);
  const text = usePeopleText();
  return (
    <fieldset className="ph-choices">
      {title && <legend>{title}</legend>}
      {title && (
        <button type="button" className={value ? 'ph-choice is-on' : 'ph-choice'} aria-expanded={open} aria-label={`${title}: ${value ? text(value) : t.choose}`} onClick={() => setOpen(!open)}>
          {value ? text(value) : t.choose}
        </button>
      )}
      {open && (
        <PeopleList
          {...scope}
          multi={false}
          value={value ? [value] : []}
          onToggle={(v) => {
            onChange(v === value ? null : v);
            if (title) setOpen(false);
          }}
        />
      )}
    </fieldset>
  );
}

/** Me and Unassigned, above the people in an owner filter. */
export const mineOrNone: Extra[] = [{ value: 'me', label: labels.leads.me }, { value: 'unassigned', label: labels.leads.unassigned }];

/** A button that opens the people list. */
export function PeopleMenu({ text, className = 'dt-quick-btn', disabled, onClear, closeOnPick, ...list }: Parameters<typeof PeopleList>[0] & { text: ReactNode; className?: string; disabled?: boolean; onClear?: () => void; closeOnPick?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-start"
      shouldRenderToParent={false}
      zIndex={600}
      content={() => (
        <div className="people-pop">
          <PeopleList
            {...list}
            onToggle={(v) => {
              list.onToggle(v);
              if (closeOnPick) setOpen(false);
            }}
          />
          {onClear && list.value.length > 0 && (
            <button type="button" className="link-button" onClick={() => { onClear(); setOpen(false); }}>
              {t.clear}
            </button>
          )}
        </div>
      )}
      trigger={(props) => (
        <button {...props} type="button" disabled={disabled} className={list.value.length ? `${className} is-on` : className} onClick={() => setOpen(!open)}>
          {text}
          <ChevronDownIcon label="" size="small" color="currentColor" />
        </button>
      )}
    />
  );
}

/** The words for a filter value: a person, a team, or a manager and everyone under them. */
export function usePeopleText() {
  const { nameOf, teams } = usePeople();
  const { nameOf: branchName } = useBranches();
  return (value: string) => (value.startsWith('team:') ? (teams.find((x) => x.id === value.slice(5))?.name ?? t.team) : value.startsWith('branch:') ? branchName(value.slice(7)) : value.startsWith('under:') ? t.under(nameOf(value.slice(6))) : value === 'me' ? labels.leads.me : value === 'unassigned' || value === 'none' ? labels.leads.unassigned : nameOf(value) || value);
}
