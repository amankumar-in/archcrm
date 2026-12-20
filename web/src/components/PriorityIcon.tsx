import PriorityHighIcon from '@atlaskit/icon/core/priority-high';
import PriorityHighestIcon from '@atlaskit/icon/core/priority-highest';
import PriorityLowIcon from '@atlaskit/icon/core/priority-low';
import PriorityMediumIcon from '@atlaskit/icon/core/priority-medium';

/** Jira's priority arrows: red for urgent, orange for high, yellow for normal, blue for low. */
export function PriorityIcon({ priority, label }: { priority: string; label: string }) {
  if (priority === 'urgent') return <PriorityHighestIcon label={label} color="var(--ds-icon-danger)" />;
  if (priority === 'high') return <PriorityHighIcon label={label} color="var(--ds-icon-accent-orange)" />;
  if (priority === 'low') return <PriorityLowIcon label={label} color="var(--ds-icon-accent-blue)" />;
  return <PriorityMediumIcon label={label} color="var(--ds-icon-warning)" />;
}
