import EmptyState from '@atlaskit/empty-state';
import Lozenge from '@atlaskit/lozenge';
import { PageHeader } from '../components/common';
import { labels } from '../labels';
import type { NavItem } from '../shell/nav';

/** Placeholder for a module that is planned but not built yet. */
export function ModulePage({ item }: { item: NavItem }) {
  return (
    <>
      <PageHeader title={item.label} actions={<Lozenge appearance="new">{labels.common.comingSoon}</Lozenge>} />
      <EmptyState header={`${item.label} is not available yet`} description={item.summary} headingLevel={2} />
    </>
  );
}
