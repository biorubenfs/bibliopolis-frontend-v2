import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/http/api-error';
import { TaskRunsService } from './task-runs.service';

describe('TaskRunsService', () => {
  const baseUrl = `${environment.apiUrl}/task-runs`;
  let service: TaskRunsService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TaskRunsService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('lists a page of runs, flattened', () => {
    let page: { ids: string[]; total: number } | undefined;
    service
      .list({ skip: 10, limit: 10 })
      .subscribe((result) => (page = { ids: result.items.map((r) => r.id), total: result.total }));

    backend.expectOne(`${baseUrl}?skip=10&limit=10`).flush({
      results: [{ type: 'task-runs', id: 'r1', attributes: { status: 'completed' } }],
      paginationInfo: { skip: 10, limit: 10, total: 11 },
    });

    expect(page).toEqual({ ids: ['r1'], total: 11 });
  });

  it('lists the items of a run, filtered by outcome', () => {
    service.listItems('r1', { skip: 0, limit: 12, outcome: 'skipped' }).subscribe();

    backend
      .expectOne(`${baseUrl}/r1/items?skip=0&limit=12&outcome=skipped`)
      .flush({ results: [], paginationInfo: { skip: 0, limit: 12, total: 0 } });
  });

  it('starts a task and turns a conflict into an ApiError', () => {
    let error: unknown;
    service.start('sync-books-from-sources').subscribe({ error: (e) => (error = e) });

    const req = backend.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ taskName: 'sync-books-from-sources' });
    req.flush(
      { statusCode: 409, errorCode: 'TASK ALREADY RUNNING', message: 'already running' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).statusCode).toBe(409);
  });
});
