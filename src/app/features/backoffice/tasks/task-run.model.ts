import { CoverCandidate } from '../books/catalog-book.model';

/** The runs of the scheduled tasks (see docs/api/task-runs.md in the backend). */
export type TaskName = 'sync-books-from-sources';
export type TaskRunTrigger = 'cron' | 'manual';
export type TaskRunStatus = 'running' | 'completed' | 'failed' | 'interrupted';
export type TaskRunItemOutcome = 'updated' | 'skipped' | 'failed';
export type TaskRunItemReason = 'no_isbn' | 'no_useful_data' | 'not_found_in_sources' | 'error';

export interface TaskRunCounts {
  total: number;
  updated: number;
  skipped: number;
  failed: number;
  userBooksModified: number;
}

export interface TaskRun {
  id: string;
  taskName: TaskName;
  trigger: TaskRunTrigger;
  status: TaskRunStatus;
  counts: TaskRunCounts;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
}

export interface TaskRunItem {
  id: string;
  runId: string;
  bookId: string;
  isbn: string | null;
  bookTitle: string;
  outcome: TaskRunItemOutcome;
  reason: TaskRunItemReason | null;
  /** What the run filled in the book; null for a field it did not change. */
  changes: { authors: string[] | null; cover: CoverCandidate | null };
  userBooksModified: number;
  errorMessage: string | null;
  createdAt: string;
}

/** The only task for now: the one launched by the button of the page. */
export const SYNC_TASK: TaskName = 'sync-books-from-sources';

export const TASK_LABELS: Record<TaskName, { name: string; description: string }> = {
  'sync-books-from-sources': {
    name: 'Completar libros desde las fuentes',
    description:
      'Cada sábado a las 3:00 busca en las fuentes los libros del catálogo sin autores o sin portada y rellena solo lo que les falta.',
  },
};

export const TRIGGER_LABELS: Record<TaskRunTrigger, string> = {
  cron: 'Programada',
  manual: 'Manual',
};

export const STATUS_LABELS: Record<TaskRunStatus, { label: string; icon: string }> = {
  running: { label: 'En curso', icon: 'progress_activity' },
  completed: { label: 'Completada', icon: 'check_circle' },
  failed: { label: 'Fallida', icon: 'error' },
  interrupted: { label: 'Interrumpida', icon: 'cancel' },
};

export const OUTCOME_LABELS: Record<TaskRunItemOutcome, string> = {
  updated: 'Actualizado',
  skipped: 'Sin completar',
  failed: 'Error',
};

export const REASON_LABELS: Record<TaskRunItemReason, string> = {
  no_isbn: 'El libro no tiene ISBN',
  no_useful_data: 'Las fuentes no tienen lo que le falta',
  not_found_in_sources: 'Ninguna fuente conoce el ISBN',
  error: 'Error inesperado',
};

/** «4 min», «35 s»; empty while the run is in progress. */
export function formatDuration(run: Pick<TaskRun, 'startedAt' | 'finishedAt'>): string {
  if (!run.finishedAt) {
    return '';
  }
  const seconds = Math.max(
    0,
    Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000),
  );
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** «12 libros revisados · 5 actualizados · 6 sin completar · 1 con error» */
export function summarizeCounts(counts: TaskRunCounts): string {
  const parts = [`${counts.total} ${counts.total === 1 ? 'libro revisado' : 'libros revisados'}`];
  if (counts.updated > 0) {
    parts.push(`${counts.updated} ${counts.updated === 1 ? 'actualizado' : 'actualizados'}`);
  }
  if (counts.skipped > 0) {
    parts.push(`${counts.skipped} sin completar`);
  }
  if (counts.failed > 0) {
    parts.push(`${counts.failed} con error`);
  }
  return parts.join(' · ');
}
