import Popup from '@atlaskit/popup';
import { useState, type ReactNode } from 'react';
import { MoneyField, TextField } from '../../components/fields';
import { labels } from '../../labels';
import Button, { IconButton } from '../../ui/Button';
import { EditIcon } from '../../ui/icons';

const t = labels.dealList;

/** Pipedrive's pencil on a list cell: shows on row hover, opens a small editor for that one value. */
export function InlineEdit({ label, display, type = 'text', initial, onSave }: { label: string; display: ReactNode; type?: 'text' | 'date' | 'money'; initial: string; onSave: (v: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <span className="ie-cell">
      <span className="ie-value">{display}</span>
      <Popup
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="bottom-start"
        content={() => (
          <form
            className="ie-form"
            // React passes clicks from this popup up to the table row, which would open the deal.
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onSave(v);
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {type === 'money' ? <MoneyField id={`ie-${label}`} label={label} value={v} onChange={setV} /> : <TextField id={`ie-${label}`} label={label} type={type} value={v} onChange={setV} />}
            <span className="ie-actions">
              <Button appearance="subtle" spacing="compact" onClick={() => setOpen(false)}>{labels.common.cancel}</Button>
              <Button appearance="primary" spacing="compact" type="submit" isLoading={busy}>{labels.common.save}</Button>
            </span>
          </form>
        )}
        trigger={(props) => (
          <IconButton
            {...props}
            appearance="subtle"
            spacing="compact"
            icon={EditIcon}
            label={t.editField(label)}
            onClick={(e) => {
              e.stopPropagation();
              setV(initial);
              setOpen(!open);
            }}
          />
        )}
      />
    </span>
  );
}
