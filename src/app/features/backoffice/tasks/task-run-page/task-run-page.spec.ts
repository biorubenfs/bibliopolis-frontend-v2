import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ApiError } from '../../../../core/http/api-error';
import { CatalogBook } from '../../books/catalog-book.model';
import { CatalogBooksService } from '../../books/catalog-books.service';
import { EditBookDialog } from '../../books/edit-book-dialog/edit-book-dialog';
import { TaskRun, TaskRunItem, TaskRunStatus } from '../task-run.model';
import { TaskRunsService } from '../task-runs.service';
import { TASK_RUN_POLL_INTERVAL_MS, TaskRunPage } from './task-run-page';

function run(status: TaskRunStatus, error: string | null = null): TaskRun {
  return {
    id: 'r1',
    taskName: 'sync-books-from-sources',
    trigger: 'manual',
    status,
    counts: { total: 2, updated: 1, skipped: 1, failed: 0, userBooksModified: 3 },
    startedAt: '2026-11-21T03:00:00',
    finishedAt: status === 'running' ? null : '2026-11-21T03:00:40',
    error,
  };
}

const updated: TaskRunItem = {
  id: 'i1',
  runId: 'r1',
  bookId: 'b1',
  isbn: '9780306406157',
  bookTitle: 'Rossiya',
  outcome: 'updated',
  reason: null,
  changes: {
    authors: ['Alex Shishin'],
    cover: { source: 'google_books', value: 'g1', coverUrl: 'http://covers/g1' },
  },
  userBooksModified: 3,
  errorMessage: null,
  createdAt: '2026-11-21T03:00:01',
};

const skipped: TaskRunItem = {
  ...updated,
  id: 'i2',
  bookId: 'b2',
  bookTitle: 'Un libro raro',
  outcome: 'skipped',
  reason: 'not_found_in_sources',
  changes: { authors: null, cover: null },
  userBooksModified: 0,
};

const book: CatalogBook = {
  id: 'b2',
  title: 'Un libro raro',
  authors: [],
  isbn13: '9780306406157',
  isbn10: null,
  coverUrl: null,
  createdAt: '',
  updatedAt: '',
};

describe('TaskRunPage', () => {
  async function setup(
    options: {
      get?: ReturnType<typeof vi.fn>;
      getBook?: ReturnType<typeof vi.fn>;
      dialogResult?: unknown;
    } = {},
  ) {
    const get = options.get ?? vi.fn(() => of(run('completed')));
    const listItems = vi.fn(() => of({ items: [updated, skipped], total: 2 }));
    const getBook = options.getBook ?? vi.fn(() => of(book));
    const openDialog = vi.fn(() => ({ afterClosed: () => of(options.dialogResult) }));
    const openSnackBar = vi.fn();
    TestBed.configureTestingModule({
      imports: [TaskRunPage],
      providers: [
        provideRouter([]),
        { provide: TaskRunsService, useValue: { get, listItems } },
        { provide: CatalogBooksService, useValue: { get: getBook } },
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: MatSnackBar, useValue: { open: openSnackBar } },
      ],
    });
    const fixture = TestBed.createComponent(TaskRunPage);
    fixture.componentRef.setInput('id', 'r1');
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
    };
    await settle();
    return { fixture, element, get, listItems, getBook, openDialog, openSnackBar, settle };
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the counts of the run and what it did with each book', async () => {
    const { element, listItems } = await setup();

    expect(element.querySelector('h1')?.textContent).toContain('21/11/2026, 03:00');
    expect(element.textContent).toContain('Completada');
    expect(element.textContent).toContain('Manual');
    expect(element.textContent).toContain('en 40 s');
    const stats = Array.from(element.querySelectorAll('.stat')).map((stat) => [
      stat.querySelector('dt')?.textContent?.trim(),
      stat.querySelector('dd')?.textContent?.trim(),
    ]);
    expect(stats).toEqual([
      ['Libros revisados', '2'],
      ['Actualizados', '1'],
      ['Sin completar', '1'],
      ['Con error', '0'],
      ['Ejemplares actualizados', '3'],
    ]);
    expect(listItems).toHaveBeenCalledWith('r1', { skip: 0, limit: 12, outcome: undefined });

    const rows = Array.from(element.querySelectorAll('.row'));
    expect(rows[0].textContent).toContain(
      'Autores: Alex Shishin · Portada de Google Books · 3 ejemplares actualizados',
    );
    expect(rows[0].querySelector('img')?.getAttribute('src')).toBe('http://covers/g1');
    expect(rows[1].textContent).toContain('Sin completar');
    expect(rows[1].textContent).toContain('Ninguna fuente conoce el ISBN');
  });

  it('shows the error that stopped a failed run', async () => {
    const { element } = await setup({ get: vi.fn(() => of(run('failed', 'mongo down'))) });

    expect(element.querySelector('.notice--error')?.textContent).toContain(
      'La tarea se detuvo por un error: mongo down.',
    );
  });

  it('follows a run in progress until it ends', async () => {
    const get = vi
      .fn()
      .mockReturnValueOnce(of(run('running')))
      .mockReturnValueOnce(of(run('running')))
      .mockReturnValue(of(run('completed')));
    const { element, listItems, settle } = await setup({ get });

    expect(element.querySelector('mat-progress-bar')).not.toBeNull();

    await vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 2);
    await settle();
    expect(element.querySelector('mat-progress-bar')).toBeNull();
    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      'Ejecución completada.',
    );

    await vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 5);
    expect(get).toHaveBeenCalledTimes(3);
    expect(listItems).toHaveBeenCalledTimes(3);
  });

  it('says when the run does not exist', async () => {
    const get = vi.fn(() => throwError(() => new ApiError(404, 'NOT FOUND ERROR', '')));
    const { element } = await setup({ get });

    expect(element.textContent).toContain('Esta ejecución no existe');
  });

  it('opens the book as it is now in the edit dialog of the catalog', async () => {
    const { element, getBook, openDialog, openSnackBar, settle } = await setup({
      dialogResult: { ...book, authors: ['Alguien'] },
    });

    (element.querySelectorAll('.row-actions button')[1] as HTMLButtonElement).click();
    await settle();

    expect(getBook).toHaveBeenCalledWith('b2');
    expect(openDialog).toHaveBeenCalledWith(
      EditBookDialog,
      expect.objectContaining({ data: { book } }),
    );
    expect(openSnackBar).toHaveBeenCalledWith('«Un libro raro» guardado', undefined, {
      duration: 4000,
    });
  });

  it('warns when the book is no longer in the catalog', async () => {
    const getBook = vi.fn(() => throwError(() => new ApiError(404, 'NOT FOUND ERROR', '')));
    const { element, openDialog, openSnackBar, settle } = await setup({ getBook });

    (element.querySelectorAll('.row-actions button')[1] as HTMLButtonElement).click();
    await settle();

    expect(openDialog).not.toHaveBeenCalled();
    expect(openSnackBar).toHaveBeenCalledWith('El libro ya no está en el catálogo.', undefined, {
      duration: 5000,
    });
  });
});
