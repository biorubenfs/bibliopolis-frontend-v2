import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonToggleChange, MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuthService } from '../../core/auth/auth.service';
import { Theme, ThemeService } from '../../core/theme/theme.service';
import { NotificationPreferences } from '../../core/users/user.model';
import { UsersService } from '../../core/users/users.service';

/** The value of the «system» option: the theme service uses null for it. */
const SYSTEM_THEME = 'system';

/**
 * How the app behaves for the user: the colour scheme and, for regular users, which notifications
 * they get. Admins reach it from the backoffice, without the notifications.
 */
@Component({
  selector: 'app-settings-page',
  imports: [MatButtonToggleModule, MatIconModule, MatSlideToggleModule],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  private readonly auth = inject(AuthService);
  private readonly users = inject(UsersService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly theme = inject(ThemeService);

  protected readonly systemTheme = SYSTEM_THEME;
  protected readonly themeChoice = computed(() => this.theme.choice() ?? SYSTEM_THEME);
  /** Admins get no notifications */
  protected readonly showNotifications = computed(() => this.auth.role() === 'regular');

  /** Null until the user is loaded, e.g. right after reloading the page. */
  protected readonly preferences = computed(() => this.auth.currentUser()?.notificationPreferences);
  protected readonly saving = signal(false);

  protected changeTheme(event: MatButtonToggleChange): void {
    const value = event.value as Theme | typeof SYSTEM_THEME;
    this.theme.setPreference(value === SYSTEM_THEME ? null : value);
  }

  protected changeLibraryShared(event: MatSlideToggleChange): void {
    const current = this.preferences();
    if (current === undefined) return;

    const updated: NotificationPreferences = { ...current, libraryShared: event.checked };
    this.saving.set(true);
    this.users.updateNotificationPreferences(updated).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.auth.setCurrentUser(user);
      },
      error: () => {
        this.saving.set(false);
        // Back to what the backend still has
        event.source.checked = current.libraryShared;
        this.snackBar.open('No se ha podido guardar el ajuste. Inténtalo de nuevo.', undefined, {
          duration: 4000,
        });
      },
    });
  }
}
