import {
  NOTIFICATION_TYPE_NAMES,
  NotificationType,
} from '../../../core/notifications/notification.model';

export type TemplateVariable = 'userName' | 'ownerName' | 'libraryName';

/** The template of the title of a notification type. Its id is the type. */
export interface NotificationTemplate {
  id: NotificationType;
  title: string;
  defaultTitle: string;
  variables: TemplateVariable[];
  /** Whether users can turn this type off */
  optional: boolean;
  /** Both null while the template is the default one */
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Same limit as the backend. */
export const TEMPLATE_TITLE_MAX_LENGTH = 150;

export const TYPE_LABELS: Record<NotificationType, { name: string; description: string }> = {
  welcome: {
    name: NOTIFICATION_TYPE_NAMES.welcome,
    description: 'Se envía una sola vez, cuando se crea el usuario desde el backoffice.',
  },
  'library-shared': {
    name: NOTIFICATION_TYPE_NAMES['library-shared'],
    description:
      'Se envía cuando el propietario de una biblioteca la comparte con el usuario. Cada usuario puede desactivarla en sus ajustes.',
  },
};

export const VARIABLE_LABELS: Record<TemplateVariable, string> = {
  userName: 'Nombre del usuario',
  ownerName: 'Nombre del propietario',
  libraryName: 'Nombre de la biblioteca',
};

/** What the preview fills the variables with. */
export const EXAMPLE_VALUES: Record<TemplateVariable, string> = {
  userName: 'Juan',
  ownerName: 'Ana',
  libraryName: 'Novela negra',
};

const VARIABLE_PATTERN = /\{\{([^{}]*)\}\}/g;

export function variableToken(variable: TemplateVariable): string {
  return `{{${variable}}}`;
}

/** The same checks as the backend: the names that the type does not offer, and loose braces. */
export function checkTemplate(
  template: string,
  allowed: readonly string[],
): { unknown: string[]; strayBraces: boolean } {
  const used = [...template.matchAll(VARIABLE_PATTERN)].map((match) => match[1]);
  const unknown = [...new Set(used.filter((variable) => !allowed.includes(variable)))];
  const rest = template.replace(VARIABLE_PATTERN, '');
  return { unknown, strayBraces: rest.includes('{{') || rest.includes('}}') };
}

export function renderTemplate(template: string, values: Partial<Record<string, string>>): string {
  return template.replace(VARIABLE_PATTERN, (match: string, name: string) => values[name] ?? match);
}
