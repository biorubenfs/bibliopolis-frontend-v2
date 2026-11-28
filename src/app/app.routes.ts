import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard, regularGuard } from './core/auth/auth.guards';

const comingSoon = () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoon);

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Iniciar sesión · Bibliopolis',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'backoffice',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    data: { area: 'backoffice' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'books' },
      {
        path: 'books',
        title: 'Libros · Backoffice · Bibliopolis',
        loadComponent: () =>
          import('./features/backoffice/books/backoffice-books-page').then(
            (m) => m.BackofficeBooksPage,
          ),
      },
      {
        path: 'users',
        title: 'Usuarios · Backoffice · Bibliopolis',
        loadComponent: () =>
          import('./features/backoffice/users/backoffice-users-page').then(
            (m) => m.BackofficeUsersPage,
          ),
      },
      {
        path: 'notifications',
        title: 'Notificaciones · Backoffice · Bibliopolis',
        loadComponent: () =>
          import('./features/backoffice/notifications/backoffice-notifications-page').then(
            (m) => m.BackofficeNotificationsPage,
          ),
      },
      {
        path: 'tasks',
        title: 'Tareas · Backoffice · Bibliopolis',
        loadComponent: () =>
          import('./features/backoffice/tasks/backoffice-tasks-page').then(
            (m) => m.BackofficeTasksPage,
          ),
      },
      {
        path: 'tasks/:id',
        title: 'Ejecución · Tareas · Backoffice · Bibliopolis',
        loadComponent: () =>
          import('./features/backoffice/tasks/task-run-page/task-run-page').then(
            (m) => m.TaskRunPage,
          ),
      },
      {
        path: 'profile',
        title: 'Perfil · Bibliopolis',
        loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'settings',
        title: 'Ajustes · Bibliopolis',
        loadComponent: () =>
          import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard, regularGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'libraries' },
      {
        path: 'libraries',
        loadComponent: () =>
          import('./features/libraries/libraries-section/libraries-section').then(
            (m) => m.LibrariesSection,
          ),
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Bibliotecas · Bibliopolis',
            loadComponent: () =>
              import('./features/libraries/libraries-page').then((m) => m.LibrariesPage),
          },
          {
            path: 'shared',
            title: 'Compartidas conmigo · Bibliopolis',
            loadComponent: () =>
              import('./features/shared-libraries/shared-libraries-page').then(
                (m) => m.SharedLibrariesPage,
              ),
          },
        ],
      },
      {
        path: 'libraries/shared/:id',
        title: 'Biblioteca compartida · Bibliopolis',
        loadComponent: () =>
          import('./features/shared-libraries/shared-library-page/shared-library-page').then(
            (m) => m.SharedLibraryPage,
          ),
      },
      {
        path: 'libraries/:id',
        title: 'Biblioteca · Bibliopolis',
        loadComponent: () =>
          import('./features/libraries/library-detail/library-detail-page').then(
            (m) => m.LibraryDetailPage,
          ),
      },
      {
        path: 'libraries/:id/imports/:importId',
        title: 'Importación · Bibliopolis',
        loadComponent: () =>
          import('./features/imports/import-report-page/import-report-page').then(
            (m) => m.ImportReportPage,
          ),
      },
      {
        path: 'books',
        title: 'Mis libros · Bibliopolis',
        loadComponent: () =>
          import('./features/user-books/my-books-page/my-books-page').then((m) => m.MyBooksPage),
      },
      {
        path: 'explore',
        title: 'Explorar · Bibliopolis',
        data: { heading: 'Explorar' },
        loadComponent: comingSoon,
      },
      {
        path: 'profile',
        title: 'Perfil · Bibliopolis',
        loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'notifications',
        title: 'Notificaciones · Bibliopolis',
        loadComponent: () =>
          import('./features/notifications/notifications-page').then((m) => m.NotificationsPage),
      },
      {
        path: 'settings',
        title: 'Ajustes · Bibliopolis',
        loadComponent: () =>
          import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
