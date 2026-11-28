import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { THEME_STORAGE_KEY, ThemeService } from '../../core/theme/theme.service';
import { User } from '../../core/users/user.model';
import { UsersService } from '../../core/users/users.service';
import { SettingsPage } from './settings-page';

describe('SettingsPage', () => {
  const user: User = {
    id: 'u1',
    name: 'Ana',
    email: 'ana@email.com',
    role: 'regular',
    avatar: '',
    notificationPreferences: { libraryShared: true },
    createdAt: '',
    updatedAt: '',
  };
  const updateNotificationPreferences = vi.fn();
  const setCurrentUser = vi.fn();
  const open = vi.fn();

  async function render(currentUser: User | null = user, role: 'regular' | 'admin' = 'regular') {
    TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        {
          provide: AuthService,
          useValue: { currentUser: signal(currentUser), role: signal(role), setCurrentUser },
        },
        { provide: UsersService, useValue: { updateNotificationPreferences } },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      element,
      toggle: element.querySelector('button[role="switch"]') as HTMLButtonElement,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.removeItem(THEME_STORAGE_KEY);
  });

  it('shows the current preference', async () => {
    const { toggle } = await render();

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(toggle.closest('mat-slide-toggle')?.textContent).toContain(
      'Cuando alguien comparta una biblioteca conmigo',
    );
  });

  it('saves the change and keeps the fresh user', async () => {
    const updated = { ...user, notificationPreferences: { libraryShared: false } };
    updateNotificationPreferences.mockReturnValue(of(updated));
    const { fixture, toggle } = await render();

    toggle.click();
    await fixture.whenStable();

    expect(updateNotificationPreferences).toHaveBeenCalledWith({ libraryShared: false });
    expect(setCurrentUser).toHaveBeenCalledWith(updated);
  });

  it('goes back to the saved value when the change fails', async () => {
    updateNotificationPreferences.mockReturnValue(throwError(() => new Error('down')));
    const { fixture, toggle } = await render();

    toggle.click();
    await fixture.whenStable();

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(open).toHaveBeenCalled();
  });

  it('is disabled until the user is loaded', async () => {
    const { toggle } = await render(null);
    expect(toggle.disabled).toBe(true);
  });

  it('follows the system by default and pins the chosen scheme', async () => {
    const { fixture, element } = await render();
    const options = Array.from(element.querySelectorAll('mat-button-toggle button'));
    expect(options.map((o) => o.textContent?.trim())).toEqual([
      'contrast Sistema',
      'light_mode Claro',
      'dark_mode Oscuro',
    ]);
    expect(options[0].getAttribute('aria-checked')).toBe('true');

    (options[2] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(TestBed.inject(ThemeService).choice()).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('shows only the appearance to an admin', async () => {
    const { element, toggle } = await render(user, 'admin');

    expect(element.textContent).toContain('Apariencia');
    expect(element.textContent).not.toContain('Notificaciones');
    expect(toggle).toBeNull();
  });
});
