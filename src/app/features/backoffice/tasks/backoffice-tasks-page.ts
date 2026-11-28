import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';

import { ApiError } from '../../../core/http/api-error';
import { SpanishPaginatorIntl } from '../../../core/i18n/paginator-intl';
import { SearchableList } from '../../../core/lists/searchable-list';
import {
  STATUS_LABELS,
  SYNC_TASK,
  TASK_LABELS,
  TRIGGER_LABELS,
  TaskRun,
  formatDuration,
  summarizeCounts,
} from './task-run.model';
import { TaskRunsService } from './task-runs.service';

/**
 * The runs of the scheduled tasks, from the newest, and a button to launch the task by hand. Each
 * row opens the books the run went through. Only the pagination is used of the list base: there is
 * no search.
 */
@Component({
  selector: 'app-backoffice-tasks-page',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  templateUrl: './backoffice-tasks-page.html',
  styleUrls: ['../shared/backoffice-page.scss', './backoffice-tasks-page.scss'],
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackofficeTasksPage extends SearchableList<TaskRun> {
  private readonly taskRuns = inject(TaskRunsService);
  private readonly navigation = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly task = TASK_LABELS[SYNC_TASK];
  protected readonly starting = signal(false);

  protected readonly rows = computed(() =>
    this.items().map((run) => ({
      run,
      status: STATUS_LABELS[run.status],
      trigger: TRIGGER_LABELS[run.trigger],
      summary: summarizeCounts(run.counts),
      duration: formatDuration(run),
    })),
  );

  protected fetch(options: { skip: number; limit: number }) {
    return this.taskRuns.list(options);
  }

  /** Opens the new run, which follows its progress. */
  protected start(): void {
    this.starting.set(true);
    this.taskRuns.start(SYNC_TASK).subscribe({
      next: (run) => {
        this.starting.set(false);
        this.navigation.navigate(['/backoffice/tasks', run.id]);
      },
      error: (error: unknown) => {
        this.starting.set(false);
        const running = error instanceof ApiError && error.statusCode === 409;
        this.snackBar.open(
          running
            ? 'La tarea ya se está ejecutando. Espera a que termine.'
            : 'No se ha podido lanzar la tarea.',
          undefined,
          { duration: 5000 },
        );
        if (running) {
          this.load({ quiet: true });
        }
      },
    });
  }
}
