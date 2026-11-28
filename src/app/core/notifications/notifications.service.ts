import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Observable,
  catchError,
  filter,
  fromEvent,
  map,
  merge,
  of,
  switchMap,
  tap,
  throwError,
  timer,
} from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiError } from '../http/api-error';
import { ApiCollectionResponse, ApiItemResponse, Page, flatten } from '../http/api.models';
import { AppNotification } from './notification.model';

/** How often the unread count is asked for while the page is visible. */
export const UNREAD_POLL_INTERVAL_MS = 60_000;

type NotificationAttributes = Omit<AppNotification, 'id'>;

function toApiError(error: HttpErrorResponse): Observable<never> {
  return throwError(() => ApiError.fromHttpError(error));
}

/** The notifications of the current user and the unread count shown in the shell. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/notifications`;

  private readonly count = signal(0);
  readonly unreadCount = this.count.asReadonly();

  /**
   * Keeps the unread count up to date until `destroyRef` is destroyed: now, every minute while the
   * page is visible, and as soon as the user comes back to it. A failed request keeps the last count.
   */
  watchUnreadCount(destroyRef: DestroyRef): void {
    const visible$ = fromEvent(document, 'visibilitychange').pipe(
      filter(() => document.visibilityState === 'visible'),
    );
    const tick$ = timer(0, UNREAD_POLL_INTERVAL_MS).pipe(
      filter(() => document.visibilityState !== 'hidden'),
    );

    merge(tick$, visible$)
      .pipe(
        switchMap(() => this.fetchUnreadCount().pipe(catchError(() => of(null)))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((count) => {
        if (count !== null) {
          this.count.set(count);
        }
      });
  }

  refreshUnreadCount(): void {
    this.fetchUnreadCount().subscribe({
      next: (count) => this.count.set(count),
      error: () => undefined,
    });
  }

  /** The most recent first; `unread` keeps only the ones not read yet. */
  list(options: {
    skip: number;
    limit: number;
    unread?: boolean;
  }): Observable<Page<AppNotification>> {
    let params = new HttpParams().set('skip', options.skip).set('limit', options.limit);
    if (options.unread) {
      params = params.set('unread', 'true');
    }
    return this.http
      .get<ApiCollectionResponse<NotificationAttributes>>(this.baseUrl, { params })
      .pipe(
        map((response) => ({
          items: response.results.map((item) => flatten(item) as AppNotification),
          total: response.paginationInfo.total,
        })),
        catchError(toApiError),
      );
  }

  markAsRead(id: string): Observable<AppNotification> {
    return this.http
      .patch<ApiItemResponse<NotificationAttributes>>(`${this.baseUrl}/${id}`, { read: true })
      .pipe(
        map((response) => flatten(response.results) as AppNotification),
        tap(() => this.refreshUnreadCount()),
        catchError(toApiError),
      );
  }

  markAllAsRead(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/read-all`, null).pipe(
      tap(() => this.count.set(0)),
      catchError(toApiError),
    );
  }

  private fetchUnreadCount(): Observable<number> {
    return this.http
      .get<{ results: { attributes: { count: number } } }>(`${this.baseUrl}/unread-count`)
      .pipe(map((response) => response.results.attributes.count));
  }
}
