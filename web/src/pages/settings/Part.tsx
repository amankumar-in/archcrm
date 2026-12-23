import { Fragment, type ReactNode } from 'react';
import { useUnsaved } from '../../components/Unsaved';
import { ErrorNotice } from '../../components/common';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import { Card } from '../../ui/Card';

/** One part of a settings page: read first, Edit opens it with its own Save and Cancel. */
export function Part({
  title,
  open,
  editable = true,
  edit = labels.common.edit,
  onOpen,
  onClose,
  onSave,
  saving,
  error,
  rows,
  top,
  children,
  dirty = false,
}: {
  title: string;
  open: boolean;
  editable?: boolean;
  /** The words that open it, where "Edit" is not what the person means to do. */
  edit?: string;
  onOpen: () => void;
  onClose: () => void;
  onSave: () => void;
  saving?: boolean;
  error?: Error | null;
  /** What is saved now: a name and its value. A value left out reads "Not added". */
  rows: Array<[string, ReactNode]>;
  top?: ReactNode;
  /** The form. */
  children: ReactNode;
  /** Something in the open form differs from what is saved. */
  dirty?: boolean;
}) {
  const unsaved = useUnsaved(open && dirty && !saving);
  return (
    <Card title={title} actions={editable && !open && <Button spacing="compact" aria-label={`${edit}: ${title}`} onClick={onOpen}>{edit}</Button>}>
      {top}
      {open ? (
        <form
          className="stack-sm"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
        >
          <ErrorNotice error={error ?? null} />
          {children}
          <div className="form-actions">
            <Button appearance="subtle" onClick={() => void unsaved.leave(onClose)}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
          </div>
        </form>
      ) : (
        rows.length > 0 && (
          <dl className="lines firm-lines">
            {rows.map(([label, value]) => (
              <Fragment key={label}>
                <dt>{label}</dt>
                <dd>{value ? <span className="prewrap-inline">{value}</span> : <span className="muted">{labels.firm.notAdded}</span>}</dd>
              </Fragment>
            ))}
          </dl>
        )
      )}
    </Card>
  );
}
