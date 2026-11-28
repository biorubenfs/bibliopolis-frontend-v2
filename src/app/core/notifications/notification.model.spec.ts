import { AppNotification, notificationAge, notificationLink } from './notification.model';

describe('notificationLink', () => {
  it('leads to the shared library', () => {
    const notification: AppNotification = {
      id: 'n1',
      type: 'library-shared',
      title: '',
      data: { libraryId: 'l1', ownerId: 'u1' },
      readAt: null,
      createdAt: '',
    };
    expect(notificationLink(notification)).toEqual(['/libraries/shared', 'l1']);
  });

  it('leads nowhere for the welcome', () => {
    const notification: AppNotification = {
      id: 'n1',
      type: 'welcome',
      title: '',
      data: {},
      readAt: null,
      createdAt: '',
    };
    expect(notificationLink(notification)).toBeNull();
  });
});

describe('notificationAge', () => {
  const now = new Date('2026-11-28T12:00:00Z').getTime();

  it.each([
    ['2026-11-28T11:59:30Z', 'ahora mismo'],
    ['2026-11-28T11:55:00Z', 'hace 5 minutos'],
    ['2026-11-28T09:00:00Z', 'hace 3 horas'],
    ['2026-11-27T10:00:00Z', 'ayer'],
    ['2026-11-25T10:00:00Z', 'hace 3 días'],
  ])('%s -> %s', (createdAt, expected) => {
    expect(notificationAge(createdAt, now)).toBe(expected);
  });

  it('shows the date after a week', () => {
    expect(notificationAge('2026-10-01T10:00:00Z', now)).toBe('1 oct 2026');
  });
});
