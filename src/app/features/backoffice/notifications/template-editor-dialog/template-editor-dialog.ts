import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiError } from '../../../../core/http/api-error';
import {
  EXAMPLE_VALUES,
  NotificationTemplate,
  TEMPLATE_TITLE_MAX_LENGTH,
  TYPE_LABELS,
  TemplateVariable,
  VARIABLE_LABELS,
  checkTemplate,
  renderTemplate,
  variableToken,
} from '../notification-template.model';
import { NotificationTemplatesService } from '../notification-templates.service';

export interface TemplateEditorDialogData {
  template: NotificationTemplate;
}

function templateValidator(allowed: readonly string[]): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const { unknown, strayBraces } = checkTemplate(control.value, allowed);
    if (unknown.length > 0) return { unknownVariables: unknown };
    if (strayBraces) return { strayBraces: true };
    return null;
  };
}

/**
 * Edits the title of one notification type: the variables are inserted with buttons, with a
 * preview. Closes with the saved template, or nothing.
 */
@Component({
  selector: 'app-template-editor-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './template-editor-dialog.html',
  styleUrl: './template-editor-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateEditorDialog {
  private readonly templates = inject(NotificationTemplatesService);
  private readonly dialogRef =
    inject<MatDialogRef<TemplateEditorDialog, NotificationTemplate>>(MatDialogRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly template = inject<TemplateEditorDialogData>(MAT_DIALOG_DATA).template;

  private readonly titleInput = viewChild.required<ElementRef<HTMLInputElement>>('titleInput');

  protected readonly maxLength = TEMPLATE_TITLE_MAX_LENGTH;
  protected readonly exampleToken = variableToken('userName');
  protected readonly label = TYPE_LABELS[this.template.id];
  protected readonly variables = this.template.variables.map((variable) => ({
    variable,
    label: VARIABLE_LABELS[variable],
  }));

  protected readonly title = new FormControl(this.template.title, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.maxLength(TEMPLATE_TITLE_MAX_LENGTH),
      templateValidator(this.template.variables),
    ],
  });
  protected readonly form = new FormGroup({ title: this.title });
  protected readonly titleValue = toSignal(this.title.valueChanges, {
    initialValue: this.template.title,
  });

  protected readonly preview = computed(() =>
    renderTemplate(this.titleValue().trim(), EXAMPLE_VALUES),
  );
  protected readonly isDefault = computed(
    () => this.titleValue().trim() === this.template.defaultTitle,
  );
  protected readonly isUnchanged = computed(() => this.titleValue().trim() === this.template.title);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Where the cursor is, or in place of the selected text; then the cursor goes after it. */
  protected insert(variable: TemplateVariable): void {
    const element = this.titleInput().nativeElement;
    const token = variableToken(variable);
    const value = this.title.value;
    const start = element.selectionStart ?? value.length;
    const end = element.selectionEnd ?? start;

    this.title.setValue(value.slice(0, start) + token + value.slice(end));
    this.title.markAsDirty();
    element.focus();
    const cursor = start + token.length;
    element.setSelectionRange(cursor, cursor);
  }

  protected restoreDefault(): void {
    this.title.setValue(this.template.defaultTitle);
    this.title.markAsDirty();
  }

  protected save(): void {
    if (this.title.invalid || this.saving()) {
      this.title.markAsTouched();
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.templates
      .update(this.template.id, this.title.value.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (template) => this.dialogRef.close(template),
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(
            error instanceof ApiError && error.statusCode === 400
              ? 'La plantilla no es válida. Revisa las variables.'
              : 'No se ha podido guardar la plantilla. Inténtalo de nuevo.',
          );
        },
      });
  }
}
