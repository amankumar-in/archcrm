import type { ComponentType } from 'react';
import type { BoardData, BoardLabel, BoardTask, TaskIcon } from '../../lib/taskboard';
import { labels } from '../../labels';
import { DiscussionIcon, EditIcon, LocationIcon, MeetingIcon, PhoneIcon, ReminderIcon, RupeeIcon, BoxIcon, type NewCoreIconProps } from '../../ui/icons';
import { isCall } from './CallModal';

export const kindIcons: Record<TaskIcon, ComponentType<NewCoreIconProps>> = { call: PhoneIcon, meeting: MeetingIcon, discussion: DiscussionIcon, visit: LocationIcon, reminder: ReminderIcon, purchase: BoxIcon, money: RupeeIcon, design: EditIcon };

/** One tag of a task, the same on the board, in the lists and in the window: a kind of task has its picture, the rest their words. */
export function TaskTag({ tag }: { tag: Pick<BoardLabel, 'name' | 'color' | 'icon'> }) {
  const Icon = tag.icon ? kindIcons[tag.icon] : null;
  return (
    <span className={`tlabel tlabel-${tag.color}`}>
      {Icon && <Icon label="" size="small" />}
      {tag.name}
    </span>
  );
}

/** A task's tags. A planned follow-up is a call whether or not anyone tagged it. */
export function tagsOf(x: Pick<BoardTask, 'labels' | 'kind' | 'dealId' | 'call'>, data: Pick<BoardData, 'labels'>): BoardLabel[] {
  const own = x.labels.map((id) => data.labels.find((l) => l.id === id)).filter((l): l is BoardLabel => Boolean(l));
  if (!isCall(x) || own.some((l) => l.icon === 'call')) return own;
  return [data.labels.find((l) => l.icon === 'call') ?? { id: 'call', name: labels.tasks.board.workKinds.call, color: 'green', icon: 'call' }, ...own];
}
