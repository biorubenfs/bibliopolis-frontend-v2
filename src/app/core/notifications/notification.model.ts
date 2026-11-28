export type NotificationType = 'welcome' | 'library-shared';

/** The name of each type, as the users and the admins see it. */
export const NOTIFICATION_TYPE_NAMES: Record<NotificationType, string> = {
  welcome: 'Bienvenida',
  'library-shared': 'Biblioteca compartida',
};

interface NotificationBase {
  id: string;
  /** Already filled in by the backend, with the current names. */
  title: string;
  readAt: string | null;
  createdAt: string;
}

export interface WelcomeNotification extends NotificationBase {
  type: 'welcome';
  data: Record<string, never>;
}

export interface LibrarySharedNotification extends NotificationBase {
  type: 'library-shared';
  data: { libraryId: string; ownerId: string };
}

export type AppNotification = WelcomeNotification | LibrarySharedNotification;

/** Where a notification leads when it is opened, or null if it only has to be marked as read. */
export function notificationLink(notification: AppNotification): string[] | null {
  switch (notification.type) {
    case 'library-shared':
      return ['/libraries/shared', notification.data.libraryId];
    case 'welcome':
      return null;
  }
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const relativeTime = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const absoluteDate = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** «hace 5 minutos», «ayer», «hace 3 días»; the date itself after a week. */
export function notificationAge(createdAt: string, now: number): string {
  const elapsed = Math.max(0, now - new Date(createdAt).getTime());
  if (elapsed < MINUTE) return 'ahora mismo';
  if (elapsed < HOUR) return relativeTime.format(-Math.floor(elapsed / MINUTE), 'minute');
  if (elapsed < DAY) return relativeTime.format(-Math.floor(elapsed / HOUR), 'hour');
  if (elapsed < 7 * DAY) return relativeTime.format(-Math.floor(elapsed / DAY), 'day');
  return absoluteDate.format(new Date(createdAt));
}
