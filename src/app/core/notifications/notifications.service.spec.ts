import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { NotificationsService, UNREAD_POLL_INTERVAL_MS } from './notifications.service';

describe('NotificationsService', () => {
  const baseUrl = `${environment.apiUrl}/notifications`;
  let service: NotificationsService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationsService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    backend.verify();
  });

  function flushCount(count: number): void {
    backend
      .expectOne(`${baseUrl}/unread-count`)
      .flush({ results: { type: 'notifications-unread-count', attributes: { count } } });
  }

  it('lists the notifications, flattened, with the unread filter', () => {
    let result: unknown;
    service.list({ skip: 5, limit: 5, unread: true }).subscribe((page) => (result = page));

    const req = backend.expectOne((r) => r.url === baseUrl);
    expect(req.request.params.get('skip')).toBe('5');
    expect(req.request.params.get('unread')).toBe('true');
    req.flush({
      results: [
        {
          type: 'notifications',
          id: 'n1',
          attributes: { type: 'welcome', title: 'Hola', data: {}, readAt: null, createdAt: 'x' },
        },
      ],
      paginationInfo: { skip: 5, limit: 5, total: 6 },
    });

    expect(result).toEqual({
      items: [{ id: 'n1', type: 'welcome', title: 'Hola', data: {}, readAt: null, createdAt: 'x' }],
      total: 6,
    });
  });

  it('sends no unread filter when listing all of them', () => {
    service.list({ skip: 0, limit: 5 }).subscribe();

    const req = backend.expectOne((r) => r.url === baseUrl);
    expect(req.request.params.has('unread')).toBe(false);
    req.flush({ results: [], paginationInfo: { skip: 0, limit: 5, total: 0 } });
  });

  it('marks a notification as read and refreshes the count', () => {
    service.markAsRead('n1').subscribe();

    const req = backend.expectOne(`${baseUrl}/n1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ read: true });
    req.flush({
      results: {
        type: 'notifications',
        id: 'n1',
        attributes: { type: 'welcome', title: 'Hola', data: {}, readAt: 'y', createdAt: 'x' },
      },
    });
    flushCount(2);

    expect(service.unreadCount()).toBe(2);
  });

  it('marks all of them as read and empties the count', () => {
    service.markAllAsRead().subscribe();

    const req = backend.expectOne(`${baseUrl}/read-all`);
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.unreadCount()).toBe(0);
  });

  it('asks for the count now and every minute until it is destroyed', () => {
    vi.useFakeTimers();
    const callbacks: (() => void)[] = [];
    const destroyRef = { onDestroy: (callback: () => void) => callbacks.push(callback) };

    service.watchUnreadCount(destroyRef as unknown as DestroyRef);
    vi.advanceTimersByTime(0);
    flushCount(4);
    expect(service.unreadCount()).toBe(4);

    vi.advanceTimersByTime(UNREAD_POLL_INTERVAL_MS);
    // A failure keeps the last count
    backend.expectOne(`${baseUrl}/unread-count`).flush(null, { status: 500, statusText: 'Error' });
    expect(service.unreadCount()).toBe(4);

    callbacks.forEach((callback) => callback());
    vi.advanceTimersByTime(UNREAD_POLL_INTERVAL_MS);
    backend.expectNone(`${baseUrl}/unread-count`);
  });
});
