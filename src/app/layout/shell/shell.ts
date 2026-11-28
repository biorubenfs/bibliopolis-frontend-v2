import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import {
  ActivatedRoute,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { APP_VERSION } from '../../core/version';

interface NavItem {
  label: string;
  icon: string;
  path: string;
}

const READER_NAV: NavItem[] = [
  { label: 'Bibliotecas', icon: 'shelves', path: '/libraries' },
  { label: 'Mis libros', icon: 'menu_book', path: '/books' },
  { label: 'Explorar', icon: 'explore', path: '/explore' },
];

const BACKOFFICE_NAV: NavItem[] = [
  { label: 'Libros', icon: 'library_books', path: '/backoffice/books' },
  { label: 'Usuarios', icon: 'group', path: '/backoffice/users' },
  { label: 'Notificaciones', icon: 'notifications', path: '/backoffice/notifications' },
  { label: 'Tareas', icon: 'update', path: '/backoffice/tasks' },
];

/** Beyond this the badge shows «99+». */
const MAX_BADGE_COUNT = 99;

/** Desktop breakpoint: the sidebar stays open next to the content. */
const DESKTOP_QUERY = '(min-width: 900px)';

@Component({
  selector: 'app-shell',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationsService);
  protected readonly version = APP_VERSION;

  /** The same layout serves the reader screens and the backoffice, set by the route data. */
  protected readonly isBackoffice = inject(ActivatedRoute).snapshot.data['area'] === 'backoffice';
  protected readonly navItems = this.isBackoffice ? BACKOFFICE_NAV : READER_NAV;
  protected readonly profilePath = this.isBackoffice ? '/backoffice/profile' : '/profile';
  protected readonly settingsPath = this.isBackoffice ? '/backoffice/settings' : '/settings';

  protected readonly isDesktop = toSignal(
    inject(BreakpointObserver)
      .observe(DESKTOP_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly user = this.auth.currentUser;
  protected readonly avatarUrl = computed(() => {
    const avatar = this.user()?.avatar;
    return avatar ? `data:image/png;base64,${avatar}` : null;
  });
  protected readonly initial = computed(() => this.user()?.name.charAt(0).toUpperCase() ?? '');

  protected readonly unreadCount = this.notifications.unreadCount;
  protected readonly unreadBadge = computed(() => {
    const count = this.unreadCount();
    return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : `${count}`;
  });
  protected readonly notificationsLabel = computed(() => {
    const count = this.unreadCount();
    if (count === 0) return 'Notificaciones';
    return count === 1 ? 'Notificaciones, 1 sin leer' : `Notificaciones, ${count} sin leer`;
  });

  constructor() {
    // Admins get no notifications
    if (!this.isBackoffice) {
      this.notifications.watchUnreadCount(inject(DestroyRef));
    }
    if (!this.user()) {
      // A 401 is handled by the auth interceptor; other errors just leave the avatar empty
      this.auth.loadCurrentUser().subscribe({ error: () => undefined });
    }
  }

  /** On mobile the sidebar is an overlay, so it is closed after choosing a destination. */
  protected closeOnMobile(sidenav: MatSidenav): void {
    if (!this.isDesktop()) {
      void sidenav.close();
    }
  }

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
