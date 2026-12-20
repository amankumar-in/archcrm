import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { toast } from '../components/Toast';
import { api } from '../lib/api';
import type { BoardData } from '../lib/taskboard';
import { labels } from '../labels';
import { NewTask } from '../pages/tasks/TaskPanel';
import { useSession } from '../session/SessionProvider';

type Kind = 'task' | null;
let current: Kind = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Opens a create form over the page you are on, as Jira's Create does, instead of leaving it. */
export function openCreate(kind: Exclude<Kind, null>) {
  current = kind;
  emit();
}
const close = () => {
  current = null;
  emit();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function GlobalCreate() {
  const kind = useSyncExternalStore(subscribe, () => current);
  return kind === 'task' ? <CreateTask /> : null;
}

function CreateTask() {
  const navigate = useNavigate();
  const { user } = useSession();
  const board = useQuery({ queryKey: ['task-board', 'create-defaults'], queryFn: () => api<BoardData>('/api/task-board?scope=mine') });
  if (!board.data) return null;
  return (
    <NewTask
      board={board.data}
      defaults={{ assignedTo: user?.id ?? null, projectId: null }}
      onClose={close}
      onCreated={(id) => {
        close();
        toast(labels.tasks.board.created, { actions: [{ label: labels.tasks.board.openTask, run: () => navigate(`/app/tasks?scope=all&task=${id}`) }] });
      }}
    />
  );
}
