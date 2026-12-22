import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import DatePicker from '@atlaskit/datetime-picker/date-picker';
import DateTimePicker from '@atlaskit/datetime-picker/date-time-picker';
import TimePicker from '@atlaskit/datetime-picker/time-picker';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useState, type ReactNode } from 'react';
import { amountInWords, parseAmount } from '../lib/money';
import type { Option } from '../lib/leads';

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

/** Every quarter hour of the day, "00:00" to "23:45". */
const QUARTER_HOURS = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);

export function TextField({
  value,
  onChange,
  type = 'text',
  inputMode,
  autoComplete,
  onBlur,
  autoFocus,
  ...common
}: FieldProps & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric' | 'decimal';
  autoComplete?: string;
  onBlur?: () => void;
  autoFocus?: boolean;
}) {
  // Dates use the ADS pickers (calendar and time list, Indian date order) instead of the browser's dd/mm/yyyy box.
  if (type === 'date') {
    return (
      <Wrap {...common}>
        <DatePicker
          id={common.id}
          value={value}
          onChange={(v) => onChange(v)}
          locale="en-IN"
          dateFormat="D MMM YYYY"
          weekStartDay={1}
          placeholder="Pick a date"
          spacing="compact"
          isInvalid={Boolean(common.error)}
          isRequired={common.required}
          shouldShowCalendarButton
          clearControlLabel={`Clear ${common.label}`}
          openCalendarLabel={`Open calendar for ${common.label}`}
        />
      </Wrap>
    );
  }
  // Times use the ADS time list in 15-minute steps and read "9:30 am", as the calendar grid does.
  if (type === 'time') {
    return (
      <Wrap {...common}>
        <TimePicker
          id={common.id}
          value={value}
          onChange={(v) => onChange(v)}
          locale="en-IN"
          timeFormat="h:mm a"
          times={QUARTER_HOURS}
          timeIsEditable
          spacing="compact"
          isInvalid={Boolean(common.error)}
          isRequired={common.required}
          placeholder="Time"
          clearControlLabel={`Clear ${common.label}`}
        />
      </Wrap>
    );
  }
  if (type === 'datetime-local') {
    return (
      <Wrap {...common}>
        <DateTimePicker
          id={common.id}
          value={value}
          onChange={(v) => onChange(v ? v.slice(0, 16) : '')}
          locale="en-IN"
          spacing="compact"
          isInvalid={Boolean(common.error)}
          isRequired={common.required}
          clearControlLabel={`Clear ${common.label}`}
          datePickerProps={{ dateFormat: 'D MMM YYYY', weekStartDay: 1, placeholder: 'Date', shouldShowCalendarButton: true, label: common.label }}
          timePickerProps={{ placeholder: 'Time', label: `${common.label} time`, timeIsEditable: true }}
        />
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
        isInvalid={Boolean(common.error)}
        isRequired={common.required}
        isCompact
        onChange={(e) => onChange(e.currentTarget.value)}
      />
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
  const said = value && Number.isFinite(n) && n >= 1000 ? `= ₹${n.toLocaleString('en-IN')}${amountInWords(n) ? `, ${amountInWords(n)}` : ''}` : undefined;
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

