import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AppNotification } from '../../core/notifications/notification.model';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { NotificationsPage } from './notifications-page';

describe('NotificationsPage', () => {
  const shared: AppNotification = {
    id: 'n1',
    type: 'library-shared',
    title: 'Ana ha compartido «Negra» contigo',
    data: { libraryId: 'l1', ownerId: 'u1' },
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  const welcome: AppNotification = {
    id: 'n2',
    type: 'welcome',
    title: 'Bienvenido, Juan',
    data: {},
    readAt: null,
    createdAt: new Date().toISOString(),
  };

  let service: {
    unreadCount: ReturnType<typeof signal<number>>;
    list: ReturnType<typeof vi.fn>;
    markAsRead: ReturnType<typeof vi.fn>;
    markAllAsRead: ReturnType<typeof vi.fn>;
  };

  async function render() {
    service = {
      unreadCount: signal(2),
      list: vi.fn(() => of({ items: [shared, welcome], total: 2 })),
      markAsRead: vi.fn((id: string) =>
        of({ ...(id === 'n1' ? shared : welcome), readAt: '2026-11-28T12:00:00Z' }),
      ),
      markAllAsRead: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [NotificationsPage],
      providers: [provideRouter([]), { provide: NotificationsService, useValue: service }],
    });
    const fixture = TestBed.createComponent(NotificationsPage);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('lists the notifications with the unread count', async () => {
    const { element } = await render();

    expect(service.list).toHaveBeenCalledWith({ skip: 0, limit: 24, unread: false });
    expect(element.querySelector('.count')?.textContent).toContain('2 sin leer');
    const rows = element.querySelectorAll('.row');
    expect(rows).toHaveLength(2);
    expect(rows[0].classList).toContain('row--unread');
    expect(rows[0].querySelector('.row-type')?.textContent).toContain('Biblioteca compartida');
    expect(rows[1].querySelector('.row-type')?.textContent).toContain('Bienvenida');
  });

  it('opens a shared library and marks it as read', async () => {
    const { fixture, element } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    (element.querySelector('.row') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(service.markAsRead).toHaveBeenCalledWith('n1');
    expect(navigate).toHaveBeenCalledWith(['/libraries/shared', 'l1']);
    expect(element.querySelector('.row')?.classList).not.toContain('row--unread');
  });

  it('only marks the welcome as read, it leads nowhere', async () => {
    const { element } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    (element.querySelectorAll('.row')[1] as HTMLButtonElement).click();

    expect(service.markAsRead).toHaveBeenCalledWith('n2');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('filters the unread ones from the first page', async () => {
    const { fixture, element } = await render();

    (element.querySelector('mat-chip-option button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(service.list).toHaveBeenLastCalledWith({ skip: 0, limit: 24, unread: true });
  });

  it('marks all of them as read', async () => {
    const { fixture, element } = await render();

    (element.querySelector('.mark-all') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(service.markAllAsRead).toHaveBeenCalled();
    expect(element.querySelector('.row--unread')).toBeNull();
  });
});
