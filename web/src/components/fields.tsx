import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import type { ReactNode } from 'react';
import type { Option } from '../lib/leads';

interface Common {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
}

function Wrap({ id, label, required, error, hint, children }: Common & { children: ReactNode }) {
  return (
    <div className="field">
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
  ...common
}: Common & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric' | 'decimal';
  autoComplete?: string;
}) {
  return (
    <Wrap {...common}>
      <Textfield
        id={common.id}
        value={value}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        isInvalid={Boolean(common.error)}
        isRequired={common.required}
        isCompact
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </Wrap>
  );
}

export function TextAreaField({ value, onChange, rows = 3, ...common }: Common & { value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <Wrap {...common}>
      <TextArea id={common.id} value={value} minimumRows={rows} resize={rows === 1 ? 'smart' : 'vertical'} isInvalid={Boolean(common.error)} onChange={(e) => onChange(e.currentTarget.value)} />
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
}: Common & {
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
}: Common & { value: string[]; onChange: (v: string[]) => void; options: Option[]; placeholder?: string }) {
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
