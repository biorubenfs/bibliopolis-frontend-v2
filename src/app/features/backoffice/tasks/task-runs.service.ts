import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/http/api-error';
import {
  ApiCollectionResponse,
  ApiItemResponse,
  Page,
  flatten,
} from '../../../core/http/api.models';
import { TaskName, TaskRun, TaskRunItem, TaskRunItemOutcome } from './task-run.model';

type RunAttributes = Omit<TaskRun, 'id'>;
type ItemAttributes = Omit<TaskRunItem, 'id'>;

function toApiError(error: HttpErrorResponse): Observable<never> {
  return throwError(() => ApiError.fromHttpError(error));
}

/** The history of the scheduled tasks, for the admins. */
@Injectable({ providedIn: 'root' })
export class TaskRunsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/task-runs`;

  /** From the newest. */
  list(options: { skip: number; limit: number }): Observable<Page<TaskRun>> {
    const params = new HttpParams().set('skip', options.skip).set('limit', options.limit);
    return this.http.get<ApiCollectionResponse<RunAttributes>>(this.baseUrl, { params }).pipe(
      map((response) => ({
        items: response.results.map(flatten),
        total: response.paginationInfo.total,
      })),
      catchError(toApiError),
    );
  }

  get(id: string): Observable<TaskRun> {
    return this.http.get<ApiItemResponse<RunAttributes>>(`${this.baseUrl}/${id}`).pipe(
      map((response) => flatten(response.results)),
      catchError(toApiError),
    );
  }

  /** In the order they were processed; without `outcome`, all of them. */
  listItems(
    id: string,
    options: { skip: number; limit: number; outcome?: TaskRunItemOutcome },
  ): Observable<Page<TaskRunItem>> {
    let params = new HttpParams().set('skip', options.skip).set('limit', options.limit);
    if (options.outcome) {
      params = params.set('outcome', options.outcome);
    }
    return this.http
      .get<ApiCollectionResponse<ItemAttributes>>(`${this.baseUrl}/${id}/items`, { params })
      .pipe(
        map((response) => ({
          items: response.results.map(flatten),
          total: response.paginationInfo.total,
        })),
        catchError(toApiError),
      );
  }

  /** Starts the task in the background; fails with a 409 if it is already running. */
  start(taskName: TaskName): Observable<TaskRun> {
    return this.http.post<ApiItemResponse<RunAttributes>>(this.baseUrl, { taskName }).pipe(
      map((response) => flatten(response.results)),
      catchError(toApiError),
    );
  }
}
