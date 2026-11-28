import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { BackofficeTasksPage } from './backoffice-tasks-page';
import { TaskRun } from './task-run.model';
import { TaskRunsService } from './task-runs.service';

const run: TaskRun = {
  id: 'r1',
  taskName: 'sync-books-from-sources',
  trigger: 'cron',
  status: 'completed',
  counts: { total: 3, updated: 2, skipped: 1, failed: 0, userBooksModified: 4 },
  startedAt: '2026-11-21T03:00:00',
  finishedAt: '2026-11-21T03:04:00',
  error: null,
};

describe('BackofficeTasksPage', () => {
  async function setup(options: { runs?: TaskRun[]; start?: ReturnType<typeof vi.fn> } = {}) {
    const runs = options.runs ?? [run];
    const list = vi.fn(() => of({ items: runs, total: runs.length }));
    const start = options.start ?? vi.fn(() => of({ ...run, id: 'r2', status: 'running' }));
    const openSnackBar = vi.fn();
    TestBed.configureTestingModule({
      imports: [BackofficeTasksPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: new BehaviorSubject<ParamMap>(convertToParamMap({})) },
        },
        { provide: TaskRunsService, useValue: { list, start } },
        { provide: MatSnackBar, useValue: { open: openSnackBar } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(BackofficeTasksPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const startButton = () =>
      Array.from(element.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Ejecutar ahora'),
      )!;
    return { fixture, element, list, start, navigate, openSnackBar, startButton };
  }

  it('lists the runs with their status, trigger and counts, each one linking to its detail', async () => {
    const { element, list } = await setup();

    expect(list).toHaveBeenCalledWith({ skip: 0, limit: 12, search: '' });
    const row = element.querySelector('a.row')!;
    expect(row.getAttribute('href')).toBe('/backoffice/tasks/r1');
    expect(row.textContent).toContain('21/11/2026, 03:00');
    expect(row.textContent).toContain('Completada');
    expect(row.textContent).toContain('Programada');
    expect(row.textContent).toContain('3 libros revisados · 2 actualizados · 1 sin completar');
    expect(row.textContent).toContain('en 4 min');
  });

  it('says when the task has never run', async () => {
    const { element } = await setup({ runs: [] });

    expect(element.textContent).toContain('Todavía no hay ejecuciones');
  });

  it('starts the task and opens the new run', async () => {
    const { fixture, start, navigate, startButton } = await setup();

    startButton().click();
    await fixture.whenStable();

    expect(start).toHaveBeenCalledWith('sync-books-from-sources');
    expect(navigate).toHaveBeenCalledWith(['/backoffice/tasks', 'r2']);
  });

  it('warns when the task is already running', async () => {
    const start = vi.fn(() => throwError(() => new ApiError(409, 'TASK ALREADY RUNNING', '')));
    const { fixture, navigate, openSnackBar, startButton } = await setup({ start });

    startButton().click();
    await fixture.whenStable();

    expect(navigate).not.toHaveBeenCalledWith(['/backoffice/tasks', expect.anything()]);
    expect(openSnackBar).toHaveBeenCalledWith(
      'La tarea ya se está ejecutando. Espera a que termine.',
      undefined,
      { duration: 5000 },
    );
    expect(startButton().disabled).toBe(false);
  });
});
