import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';

import { SpanishPaginatorIntl } from '../../core/i18n/paginator-intl';
import {
  AppNotification,
  NOTIFICATION_TYPE_NAMES,
  notificationAge,
  notificationLink,
} from '../../core/notifications/notification.model';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { PAGE_SIZE_OPTIONS } from '../../core/pagination/pagination';

const UNREAD_FILTER = 'unread';
/** The lines are short: a bigger page than in the other lists fills the screen. */
const NOTIFICATIONS_PAGE_SIZE = PAGE_SIZE_OPTIONS[1];

/** Every notification of the user, with the unread ones first to the eye. */
@Component({
  selector: 'app-notifications-page',
  imports: [
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './notifications-page.html',
  styleUrl: './notifications-page.scss',
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage {
  private readonly notifications = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly unreadFilter = UNREAD_FILTER;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  protected readonly state = signal<'loading' | 'loaded' | 'error'>('loading');
  private readonly items = signal<AppNotification[]>([]);
  protected readonly total = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(NOTIFICATIONS_PAGE_SIZE);
  protected readonly unreadOnly = signal(false);
  protected readonly unreadCount = this.notifications.unreadCount;

  private readonly now = signal(Date.now());
  protected readonly rows = computed(() =>
    this.items().map((notification) => ({
      notification,
      unread: notification.readAt === null,
      typeName: NOTIFICATION_TYPE_NAMES[notification.type],
      age: notificationAge(notification.createdAt, this.now()),
    })),
  );
  protected readonly showPaginator = computed(
    () => this.state() === 'loaded' && this.total() > PAGE_SIZE_OPTIONS[0],
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.now.set(Date.now());
    this.notifications
      .list({
        skip: this.pageIndex() * this.pageSize(),
        limit: this.pageSize(),
        unread: this.unreadOnly(),
      })
      .subscribe({
        next: (page) => {
          this.items.set(page.items);
          this.total.set(page.total);
          this.state.set('loaded');
        },
        error: () => this.state.set('error'),
      });
  }

  protected changeFilter(event: MatChipListboxChange): void {
    this.unreadOnly.set(event.value === UNREAD_FILTER);
    this.pageIndex.set(0);
    this.load();
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.load();
  }

  protected open(notification: AppNotification): void {
    const link = notificationLink(notification);
    if (notification.readAt === null) {
      this.notifications.markAsRead(notification.id).subscribe({
        next: (updated) => this.replace(updated),
        error: () => undefined,
      });
    }
    if (link !== null) {
      void this.router.navigate(link);
    }
  }

  protected markAllAsRead(): void {
    this.notifications.markAllAsRead().subscribe({
      next: () => {
        if (this.unreadOnly()) {
          // None of them is unread any longer
          this.pageIndex.set(0);
          this.load();
          return;
        }
        const readAt = new Date().toISOString();
        this.items.update((items) =>
          items.map((item) => (item.readAt === null ? { ...item, readAt } : item)),
        );
      },
      error: () =>
        this.snackBar.open('No se han podido marcar como leídas. Inténtalo de nuevo.', undefined, {
          duration: 4000,
        }),
    });
  }

  private replace(updated: AppNotification): void {
    this.items.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }
}
