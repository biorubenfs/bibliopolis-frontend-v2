export type UserRole = 'regular' | 'admin';

/** The notifications the user can turn off. The welcome notification is not one of them. */
export interface NotificationPreferences {
  libraryShared: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Base64-encoded PNG; may be an empty string when it could not be generated. */
  avatar: string;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
  updatedAt: string;
}
