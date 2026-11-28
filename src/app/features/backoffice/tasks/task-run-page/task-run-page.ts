import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Subscription, exhaustMap, takeWhile, timer } from 'rxjs';

import { ApiError } from '../../../../core/http/api-error';
import { SpanishPaginatorIntl } from '../../../../core/i18n/paginator-intl';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../../../core/pagination/pagination';
import { COVER_SOURCE_LABELS, CatalogBook } from '../../books/catalog-book.model';
import { CatalogBooksService } from '../../books/catalog-books.service';
import { EditBookDialog, EditBookDialogData } from '../../books/edit-book-dialog/edit-book-dialog';
import {
  OUTCOME_LABELS,
  REASON_LABELS,
  STATUS_LABELS,
  TASK_LABELS,
  TRIGGER_LABELS,
  TaskRun,
  TaskRunItem,
  TaskRunItemOutcome,
  formatDuration,
} from '../task-run.model';
import { TaskRunsService } from '../task-runs.service';

type LoadState = 'loading' | 'loaded' | 'not-found' | 'error';

/** How often a run in progress is checked. */
export const TASK_RUN_POLL_INTERVAL_MS = 3000;

const DIALOG_SIZE = { width: '560px', maxWidth: 'calc(100vw - 32px)' };

/** What the run did with a book, in one line. */
function describeItem(item: TaskRunItem): string {
  if (item.outcome === 'failed') {
    return item.errorMessage ? `Error: ${item.errorMessage}` : REASON_LABELS.error;
  }
  if (item.outcome === 'skipped') {
    return item.reason ? REASON_LABELS[item.reason] : OUTCOME_LABELS.skipped;
  }
  const parts: string[] = [];
  if (item.changes.authors) {
    parts.push(`Autores: ${item.changes.authors.join(', ')}`);
  }
  if (item.changes.cover) {
    parts.push(`Portada de ${COVER_SOURCE_LABELS[item.changes.cover.source]}`);
  }
  if (item.userBooksModified > 0) {
    parts.push(
      `${item.userBooksModified} ${item.userBooksModified === 1 ? 'ejemplar actualizado' : 'ejemplares actualizados'}`,
    );
  }
  return parts.join(' · ');
}

/**
 * One run of a task: its counts and the books it went through, filtered by result. A run in progress
 * is followed until it ends. The books it could not complete can be corrected from here.
 */
@Component({
  selector: 'app-task-run-page',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    RouterLink,
  ],
  templateUrl: './task-run-page.html',
  styleUrls: ['../../shared/backoffice-page.scss', './task-run-page.scss'],
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskRunPage {
  private readonly taskRuns = inject(TaskRunsService);
  private readonly catalog = inject(CatalogBooksService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  /** Run ID, bound from the `:id` route param. */
  readonly id = input.required<string>();

  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly outcomeOptions = (Object.keys(OUTCOME_LABELS) as TaskRunItemOutcome[]).map(
    (value) => ({ value, label: OUTCOME_LABELS[value] }),
  );

  protected readonly run = signal<TaskRun | null>(null);
  protected readonly state = signal<LoadState>('loading');

  protected readonly items = signal<TaskRunItem[]>([]);
  protected readonly itemsTotal = signal(0);
  protected readonly itemsState = signal<LoadState>('loading');
  /** Null for every result. */
  protected readonly outcome = signal<TaskRunItemOutcome | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly openingBookId = signal<string | null>(null);

  protected readonly header = computed(() => {
    const run = this.run();
    if (!run) {
      return null;
    }
    return {
      task: TASK_LABELS[run.taskName].name,
      status: STATUS_LABELS[run.status],
      trigger: TRIGGER_LABELS[run.trigger],
      duration: formatDuration(run),
    };
  });
  /** Only the end of a run followed from this page is announced. */
  protected readonly announcement = computed(() => {
    const status = this.run()?.status;
    return status && status !== 'running'
      ? `Ejecución ${STATUS_LABELS[status].label.toLowerCase()}.`
      : '';
  });
  protected readonly stats = computed(() => {
    const counts = this.run()?.counts;
    if (!counts) {
      return [];
    }
    return [
      { label: 'Libros revisados', value: counts.total },
      { label: 'Actualizados', value: counts.updated },
      { label: 'Sin completar', value: counts.skipped },
      { label: 'Con error', value: counts.failed },
      { label: 'Ejemplares actualizados', value: counts.userBooksModified },
    ];
  });
  protected readonly rows = computed(() =>
    this.items().map((item) => ({
      item,
      outcome: OUTCOME_LABELS[item.outcome],
      detail: describeItem(item),
    })),
  );
  protected readonly showPaginator = computed(
    () => this.itemsState() !== 'error' && this.itemsTotal() > this.pageSizeOptions[0],
  );

  private pollSubscription?: Subscription;
  private itemsSubscription?: Subscription;

  constructor() {
    // The router reuses this component while the route stays the same
    effect(() => {
      this.id();
      untracked(() => {
        this.run.set(null);
        this.outcome.set(null);
        this.pageIndex.set(0);
        this.follow();
      });
    });
  }

  /** Loads the run and, while it is in progress, checks it again with the books processed so far. */
  protected follow(): void {
    this.state.set('loading');
    this.pollSubscription?.unsubscribe();
    this.pollSubscription = timer(0, TASK_RUN_POLL_INTERVAL_MS)
      .pipe(
        exhaustMap(() => this.taskRuns.get(this.id())),
        takeWhile((run) => run.status === 'running', true),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (run) => {
          const arriving = this.state() === 'loading';
          this.run.set(run);
          this.state.set('loaded');
          this.loadItems({ quiet: !arriving });
        },
        error: (error: unknown) => {
          const notFound = error instanceof ApiError && error.statusCode === 404;
          this.state.set(notFound ? 'not-found' : 'error');
        },
      });
  }

  /** A quiet load keeps the current list on screen instead of the spinner. */
  protected loadItems(options: { quiet?: boolean } = {}): void {
    const limit = this.pageSize();
    if (!options.quiet) {
      this.itemsState.set('loading');
    }
    // Drop the previous request so a slow, outdated page cannot overwrite newer results
    this.itemsSubscription?.unsubscribe();
    this.itemsSubscription = this.taskRuns
      .listItems(this.id(), {
        skip: this.pageIndex() * limit,
        limit,
        outcome: this.outcome() ?? undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ items, total }) => {
          this.items.set(items);
          this.itemsTotal.set(total);
          this.itemsState.set('loaded');
        },
        error: () => this.itemsState.set('error'),
      });
  }

  protected changeOutcome(outcome: TaskRunItemOutcome | null): void {
    this.outcome.set(outcome);
    this.pageIndex.set(0);
    this.loadItems();
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadItems();
  }

  /** The dialog of the catalog, with the book as it is now: it may have changed since the run. */
  protected editBook(item: TaskRunItem): void {
    this.openingBookId.set(item.bookId);
    this.catalog.get(item.bookId).subscribe({
      next: (book) => {
        this.openingBookId.set(null);
        this.dialog
          .open<EditBookDialog, EditBookDialogData, CatalogBook>(EditBookDialog, {
            ...DIALOG_SIZE,
            data: { book },
          })
          .afterClosed()
          .subscribe((updated) => {
            if (updated) {
              this.snackBar.open(`«${updated.title}» guardado`, undefined, { duration: 4000 });
            }
          });
      },
      error: (error: unknown) => {
        this.openingBookId.set(null);
        const notFound = error instanceof ApiError && error.statusCode === 404;
        this.snackBar.open(
          notFound ? 'El libro ya no está en el catálogo.' : 'No se ha podido abrir el libro.',
          undefined,
          { duration: 5000 },
        );
      },
    });
  }
}
