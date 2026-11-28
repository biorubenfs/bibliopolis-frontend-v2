import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/http/api-error';
import { ApiCollectionResponse, ApiItemResponse, flatten } from '../../../core/http/api.models';
import { NotificationType } from '../../../core/notifications/notification.model';
import { NotificationTemplate } from './notification-template.model';

type TemplateAttributes = Omit<NotificationTemplate, 'id'>;

function toApiError(error: HttpErrorResponse): Observable<never> {
  return throwError(() => ApiError.fromHttpError(error));
}

/** The titles of the notifications, edited by the admins. */
@Injectable({ providedIn: 'root' })
export class NotificationTemplatesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/notification-templates`;

  /** All the types at once: there are only a few. */
  list(): Observable<NotificationTemplate[]> {
    return this.http.get<ApiCollectionResponse<TemplateAttributes>>(this.baseUrl).pipe(
      map((response) => response.results.map((item) => flatten(item) as NotificationTemplate)),
      catchError(toApiError),
    );
  }

  /** Only the notifications created afterwards get the new title. */
  update(type: NotificationType, title: string): Observable<NotificationTemplate> {
    return this.http
      .put<ApiItemResponse<TemplateAttributes>>(`${this.baseUrl}/${type}`, { title })
      .pipe(
        map((response) => flatten(response.results) as NotificationTemplate),
        catchError(toApiError),
      );
  }
}
