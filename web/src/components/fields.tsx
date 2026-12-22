import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useState, type ReactNode } from 'react';
import { amountInWords, parseAmount } from '../lib/money';
import { labels } from '../labels';
import type { Option } from '../lib/leads';
import { IconButton } from '../ui/Button';
import { CrossIcon } from '../ui/icons';
import { DayPick, TimePick } from './DayPick';

/** A menu is as wide as its longest answer, never cut to the width of the box it opens from. On a phone it wraps instead. */
export const wideMenu = {
  // Near the right edge it opens leftwards, from under the end of what was pressed, so nothing runs off the screen.
  menuPortal: (base: object, { rect }: { rect?: { left: number } }) => (rect && rect.left + 330 > globalThis.innerWidth ? { ...base, display: 'flex', justifyContent: 'flex-end' } : base),
  menu: (base: object) => ({ ...base, width: 'max-content', minWidth: 'min(100%, calc(100vw - 2rem))', maxWidth: globalThis.innerWidth < 768 ? 'calc(100vw - 9rem)' : 'min(32rem, calc(100vw - 2rem))' }),
};

export interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  /** Keep the label for screen readers but do not show it (a unit next to a number, for example). */
  hideLabel?: boolean;
}

export function Wrap({ id, label, required, error, hint, hideLabel, children }: FieldProps & { children: ReactNode }) {
  return (
    <div className={hideLabel ? 'field is-label-hidden' : 'field'}>
      <Label htmlFor={id}>
        {label}
        {required && <span className="required" aria-hidden="true"> *</span>}
      </Label>
      {children}
      {hint && !error && <HelperMessage>{hint}</HelperMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </div>
  );
}

export function TextField({
  value,
  onChange,
  type = 'text',
  inputMode,
  autoComplete,
  onBlur,
  autoFocus,
  placeholder,
  suggestions,
  selectOnFocus,
  ...common
}: FieldProps & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric' | 'decimal';
  autoComplete?: string;
  onBlur?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
  /** Offered while typing; anything else can still be typed. */
  suggestions?: readonly string[];
  /** Typing replaces what is there, as for a number. */
  selectOnFocus?: boolean;
}) {
  // A date or a time is a choice, not typing: words that open the calendar or the list in one press.
  if (type === 'date' || type === 'time' || type === 'datetime-local') {
    const w = labels.when;
    const [day = '', time = ''] = type === 'time' ? ['', value] : value.split('T');
    return (
      <Wrap {...common}>
        <span className="line-picks">
          {type !== 'time' && <DayPick id={common.id} label={common.label} value={day} empty={w.pick} onChange={(d) => onChange(type === 'date' ? d : `${d}T${time.slice(0, 5) || '11:00'}`)} />}
          {(type === 'time' || (type === 'datetime-local' && day)) && <TimePick quarters label={type === 'time' ? common.label : w.time} value={time.slice(0, 5)} none={value ? undefined : w.time} onChange={(x) => onChange(type === 'time' ? x : `${day}T${x}`)} />}
          {type !== 'time' && value && !common.required && <IconButton spacing="compact" appearance="subtle" icon={CrossIcon} label={w.clear} isTooltipDisabled onClick={() => onChange('')} />}
        </span>
      </Wrap>
    );
  }
  return (
    <Wrap {...common}>
      <Textfield
        id={common.id}
        value={value}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onBlur={onBlur}
        autoFocus={autoFocus}
        placeholder={placeholder}
        isInvalid={Boolean(common.error)}
        isRequired={common.required}
        isCompact
        list={suggestions && `${common.id}-list`}
        onChange={(e) => onChange(e.currentTarget.value)}
        onFocus={selectOnFocus ? (e) => e.currentTarget.select() : undefined}
      />
      {suggestions && <datalist id={`${common.id}-list`}>{suggestions.map((x) => <option key={x} value={x} />)}</datalist>}
    </Wrap>
  );
}

export function TextAreaField({ value, onChange, rows = 3, autoFocus, ...common }: FieldProps & { value: string; onChange: (v: string) => void; rows?: number; autoFocus?: boolean }) {
  return (
    <Wrap {...common}>
      <TextArea id={common.id} autoFocus={autoFocus} value={value} minimumRows={rows} resize={rows === 1 ? 'smart' : 'vertical'} isInvalid={Boolean(common.error)} onChange={(e) => onChange(e.currentTarget.value)} />
    </Wrap>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  clearable,
  placeholder = 'Choose',
  inModal: _inModal,
  ...common
}: FieldProps & {
  value: string | null;
  onChange: (v: string | null) => void;
  options: Option[];
  clearable?: boolean;
  placeholder?: string;
  /** Kept for call sites; every menu now opens above dialogs and the tab bar. */
  inModal?: boolean;
}) {
  const opts = options.map((o) => ({ label: o.label, value: o.key }));
  return (
    <Wrap {...common}>
      <Select
        inputId={common.id}
        options={opts}
        value={opts.find((o) => o.value === value) ?? null}
        onChange={(o) => onChange(o?.value ?? null)}
        isClearable={clearable}
        spacing="compact"
        placeholder={placeholder}
        isInvalid={Boolean(common.error)}
        menuPlacement="auto"
        isSearchable={opts.length > 8}
        // Menus render on <body> so a dialog, panel or the phone tab bar never covers them.
        menuPosition="fixed"
        menuPortalTarget={document.body}
        classNamePrefix="modal-select"
        styles={wideMenu}
        closeMenuOnScroll={(e) => !(e.target instanceof Element && e.target.closest('.modal-select__menu'))}
      />
    </Wrap>
  );
}

export function MultiSelectField({
  value,
  onChange,
  options,
  placeholder = 'Choose',
  ...common
}: FieldProps & { value: string[]; onChange: (v: string[]) => void; options: Option[]; placeholder?: string }) {
  const opts = options.map((o) => ({ label: o.label, value: o.key }));
  return (
    <Wrap {...common}>
      <Select
        inputId={common.id}
        isMulti
        spacing="compact"
        options={opts}
        value={opts.filter((o) => value.includes(o.value))}
        onChange={(list) => onChange(list.map((o) => o.value))}
        placeholder={placeholder}
        isInvalid={Boolean(common.error)}
        menuPlacement="auto"
        menuPosition="fixed"
        menuPortalTarget={document.body}
        classNamePrefix="modal-select"
        styles={wideMenu}
        closeMenuOnScroll={(e) => !(e.target instanceof Element && e.target.closest('.modal-select__menu'))}
      />
    </Wrap>
  );
}

/** Indian grouping for what has been typed so far: 212400 shows as 2,12,400. */
function groupIn(raw: string) {
  if (!raw) return '';
  const [int = '', dec] = raw.split('.');
  const grouped = int ? Number(int).toLocaleString('en-IN') : '0';
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

/** A rupee amount: ₹ in front, Indian commas while typing; the value handed back has digits and a dot only. */
/**
 * Every rupee amount in the app is typed here. It takes "12 lakh", "1.5 cr" or "85k" as well as digits, and says the
 * amount back under the box ("= ₹12,00,000, 12 lakh") so a slipped zero is seen before saving.
 */
export function MoneyField({ value, onChange, ...common }: FieldProps & { value: string; onChange: (v: string) => void }) {
  // While words are being typed ("12 la") the box shows them as typed; the value given back is always digits.
  const [words, setWords] = useState<string | null>(null);
  const n = Number(value);
  // Round sums are said in words, to catch a missing zero; words typed in are said in digits. The same digits again say nothing.
  const said = value && Number.isFinite(n) && n >= 1000 ? (words ? `₹${n.toLocaleString('en-IN')}` : n % 1000 === 0 ? amountInWords(n) || undefined : undefined) : undefined;
  return (
    <Wrap {...common} hint={said ?? common.hint}>
      <Textfield
        id={common.id}
        value={words ?? groupIn(value)}
        inputMode="text"
        isCompact
        isInvalid={Boolean(common.error)}
        isRequired={common.required}
        elemBeforeInput={<span className="input-prefix">₹</span>}
        onBlur={() => setWords(null)}
        onChange={(e) => {
          const raw = e.currentTarget.value;
          if (/[a-z]/i.test(raw)) {
            setWords(raw);
            const amount = parseAmount(raw);
            if (amount !== null) onChange(String(amount));
            return;
          }
          setWords(null);
          const clean = raw.replace(/[^\d.]/g, '');
          const [int = '', ...rest] = clean.split('.');
          onChange(rest.length ? `${int}.${rest.join('').slice(0, 2)}` : int);
        }}
      />
    </Wrap>
  );
}

