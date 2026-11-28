import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  NotificationTemplate,
  TYPE_LABELS,
  VARIABLE_LABELS,
  renderTemplate,
} from './notification-template.model';
import { NotificationTemplatesService } from './notification-templates.service';
import {
  TemplateEditorDialog,
  TemplateEditorDialogData,
} from './template-editor-dialog/template-editor-dialog';

const DIALOG_SIZE = { width: '640px', maxWidth: 'calc(100vw - 32px)' };

/** The variables written as what they stand for, e.g. «[Nombre del usuario]». */
const VARIABLE_PLACEHOLDERS = Object.fromEntries(
  Object.entries(VARIABLE_LABELS).map(([variable, label]) => [variable, `[${label}]`]),
);

/** The titles of the notifications that the users get, one row per type. */
@Component({
  selector: 'app-backoffice-notifications-page',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule],
  templateUrl: './backoffice-notifications-page.html',
  styleUrls: ['../shared/backoffice-page.scss', './backoffice-notifications-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackofficeNotificationsPage {
  private readonly templates = inject(NotificationTemplatesService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly state = signal<'loading' | 'loaded' | 'error'>('loading');
  private readonly items = signal<NotificationTemplate[]>([]);
  protected readonly rows = computed(() =>
    this.items().map((template) => ({
      template,
      name: TYPE_LABELS[template.id].name,
      title: renderTemplate(template.title, VARIABLE_PLACEHOLDERS),
    })),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.templates.list().subscribe({
      next: (templates) => {
        this.items.set(templates);
        this.state.set('loaded');
      },
      error: () => this.state.set('error'),
    });
  }

  protected edit(template: NotificationTemplate): void {
    this.dialog
      .open<TemplateEditorDialog, TemplateEditorDialogData, NotificationTemplate>(
        TemplateEditorDialog,
        { ...DIALOG_SIZE, data: { template } },
      )
      .afterClosed()
      .subscribe((updated) => {
        if (updated) {
          this.items.update((items) =>
            items.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.snackBar.open('Plantilla guardada', undefined, { duration: 4000 });
        }
      });
  }
}
