import { Fragment, type ReactNode } from 'react';
import { useFields } from '../lib/fields';
import { arrange, customKey, sectionTitle, useLayout, type LayoutObject } from '../lib/layouts';
import { useCustomFieldRows, type CustomFieldsProps } from './CustomFields';
import { HsCard } from './HsRecord';

/**
 * The details cards at the side of a lead, contact, deal or project, arranged as the firm set them in Settings, Page
 * layouts: standard fields and the firm's own in any card and order.
 */
export function LayoutCards({
  object,
  pipelineId,
  standard,
  before,
  extra,
  footer,
  body,
  action,
  after,
  ...custom
}: Omit<CustomFieldsProps, 'object'> & {
  object: LayoutObject;
  pipelineId?: string | null;
  /** Each standard field as its <dt> and <dd>, or nothing when this record has no use for it. */
  standard: Record<string, ReactNode>;
  /** Rows at the top of the first card. */
  before?: ReactNode;
  /** Rows of the first card that a layout can't move, such as the branch. */
  extra?: ReactNode;
  footer?: ReactNode;
  /** Takes the place of the first card's rows while it is edited. */
  body?: ReactNode;
  /** The Edit button of the first card. */
  action?: ReactNode;
  /** Cards that follow the first one. */
  after?: ReactNode;
}) {
  const fields = useFields(object);
  const { layout, waiting } = useLayout(object, pipelineId);
  const { sections } = arrange(object, layout, fields);
  const row = useCustomFieldRows({ object, ...custom });
  // A field that is off the page must not show for a moment first.
  if (waiting) return null;
  return (
    <>
      {sections.map((s) => {
        const about = s.id === 'about';
        const rows = s.fields
          .map((key) => {
            const own = fields.find((f) => customKey(f) === key);
            return { key, node: own ? row(own) : standard[key] };
          })
          .filter((x) => x.node);
        if (!rows.length && !about) return null;
        return (
          <Fragment key={s.id}>
            <HsCard title={sectionTitle(s, object)} action={about ? action : undefined}>
              {(about && body) || (
                <dl className="details hs-props">
                  {about && before}
                  {rows.map((x) => (
                    <Fragment key={x.key}>{x.node}</Fragment>
                  ))}
                  {about && extra}
                </dl>
              )}
              {about && !body && footer}
            </HsCard>
            {about && after}
          </Fragment>
        );
      })}
    </>
  );
}
