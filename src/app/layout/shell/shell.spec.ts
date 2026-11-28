import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { User } from '../../core/users/user.model';
import { Shell } from './shell';

describe('Shell', () => {
  const logout = vi.fn();
  const watchUnreadCount = vi.fn();
  const unreadCount = signal(0);
  const user: User = {
    id: 'u1',
    name: 'Ana',
    email: 'ana@email.com',
    role: 'regular',
    notificationPreferences: { libraryShared: true },
    avatar: '',
    createdAt: '',
    updatedAt: '',
  };

  async function render(area?: 'backoffice') {
    watchUnreadCount.mockClear();
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: area ? { area } : {} } } },
        {
          provide: AuthService,
          useValue: { currentUser: signal(user), loadCurrentUser: () => of(user), logout },
        },
        { provide: NotificationsService, useValue: { unreadCount, watchUnreadCount } },
      ],
    });
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the user and the navigation sections', async () => {
    const element = await render();

    expect(element.querySelector('.account')?.textContent).toContain('Ana');
    const links = Array.from(element.querySelectorAll('.nav-list a span')).map((a) =>
      a.textContent?.trim(),
    );
    expect(links).toEqual(['Bibliotecas', 'Mis libros', 'Explorar']);
  });

  it('links the avatar and the user name directly to the profile page', async () => {
    const element = await render();

    expect(element.querySelector('a.account')?.getAttribute('href')).toBe('/profile');
    expect(element.querySelector('a.account')?.hasAttribute('aria-haspopup')).toBe(false);
  });

  it('shows the backoffice sections and profile in the backoffice', async () => {
    const element = await render('backoffice');

    const links = Array.from(element.querySelectorAll('.nav-list a span')).map((a) =>
      a.textContent?.trim(),
    );
    expect(links).toEqual(['Libros', 'Usuarios', 'Notificaciones', 'Tareas']);
    expect(element.querySelector('a.account')?.getAttribute('href')).toBe('/backoffice/profile');
  });

  it('logs out and goes to the login page', async () => {
    const element = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    (element.querySelector('.logout') as HTMLButtonElement).click();

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('keeps the unread count up to date and shows it on the bell', async () => {
    unreadCount.set(3);
    const element = await render();

    expect(watchUnreadCount).toHaveBeenCalledTimes(1);
    const bell = element.querySelector('.topbar-notifications');
    expect(bell?.getAttribute('href')).toBe('/notifications');
    expect(bell?.getAttribute('aria-label')).toBe('Notificaciones, 3 sin leer');
    expect(bell?.querySelector('.badge')?.textContent?.trim()).toBe('3');
    const sidebarLink = element.querySelector('.sidebar-footer a[href="/notifications"]');
    expect(sidebarLink?.querySelector('.badge')?.textContent?.trim()).toBe('3');
    expect(element.querySelector('a[href="/settings"]')?.textContent).toContain('Ajustes');
  });

  it('shows no badge without unread notifications', async () => {
    unreadCount.set(0);
    const element = await render();
    const bell = element.querySelector('.topbar-notifications');
    expect(bell?.getAttribute('aria-label')).toBe('Notificaciones');
    expect(bell?.querySelector('.badge')).toBeNull();
  });

  it('caps the badge at 99+', async () => {
    unreadCount.set(150);
    const element = await render();
    expect(element.querySelector('.topbar-notifications .badge')?.textContent?.trim()).toBe('99+');
  });

  it('has no notifications in the backoffice, and its own settings', async () => {
    const element = await render('backoffice');

    expect(watchUnreadCount).not.toHaveBeenCalled();
    expect(element.querySelector('.topbar-notifications')).toBeNull();
    expect(element.querySelector('a[href="/notifications"]')).toBeNull();
    expect(element.querySelector('a[href="/backoffice/settings"]')?.textContent).toContain(
      'Ajustes',
    );
  });

  it('leaves the colour scheme to the settings', async () => {
    const element = await render();
    expect(element.textContent).not.toContain('Modo oscuro');
  });
});
