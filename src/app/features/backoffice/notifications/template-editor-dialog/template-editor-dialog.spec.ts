import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { ApiError } from '../../../../core/http/api-error';
import { NotificationTemplate } from '../notification-template.model';
import { NotificationTemplatesService } from '../notification-templates.service';
import { TemplateEditorDialog } from './template-editor-dialog';

describe('TemplateEditorDialog', () => {
  const template: NotificationTemplate = {
    id: 'library-shared',
    title: '{{ownerName}} ha compartido «{{libraryName}}» contigo',
    defaultTitle: '{{ownerName}} ha compartido «{{libraryName}}» contigo',
    variables: ['userName', 'ownerName', 'libraryName'],
    optional: true,
    updatedAt: null,
    updatedBy: null,
  };
  const update = vi.fn();
  const close = vi.fn();

  async function render(value: NotificationTemplate = template) {
    TestBed.configureTestingModule({
      imports: [TemplateEditorDialog],
      providers: [
        { provide: NotificationTemplatesService, useValue: { update } },
        { provide: MAT_DIALOG_DATA, useValue: { template: value } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(TemplateEditorDialog);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input') as HTMLInputElement;
    const type = async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
    };
    return { fixture, element, input, type };
  }

  beforeEach(() => vi.clearAllMocks());

  function buttonWithText(element: HTMLElement, text: string): HTMLButtonElement {
    return Array.from(element.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text),
    ) as HTMLButtonElement;
  }

  it('shows the template and a preview with example values', async () => {
    const { element, input } = await render();

    expect(element.querySelector('h2')?.textContent).toContain('Biblioteca compartida');
    expect(input.value).toBe(template.title);
    expect(element.querySelector('.preview-text')?.textContent).toContain(
      'Ana ha compartido «Novela negra» contigo',
    );
    const variables = Array.from(element.querySelectorAll('.variable')).map((b) =>
      b.textContent?.trim(),
    );
    expect(variables).toEqual([
      'add Nombre del usuario',
      'add Nombre del propietario',
      'add Nombre de la biblioteca',
    ]);
    expect(buttonWithText(element, 'Guardar').disabled).toBe(true);
    expect(buttonWithText(element, 'Restaurar predeterminada').disabled).toBe(true);
  });

  it('inserts a variable where the cursor is', async () => {
    const { fixture, element, input, type } = await render();
    await type('Hola, !');
    input.setSelectionRange(6, 6);

    buttonWithText(element, 'Nombre del usuario').click();
    await fixture.whenStable();

    expect(input.value).toBe('Hola, {{userName}}!');
    expect(input.selectionStart).toBe(18);
    expect(element.querySelector('.preview-text')?.textContent).toContain('Hola, Juan!');
  });

  it('rejects a variable that the type does not offer', async () => {
    const { element, type } = await render({
      ...template,
      id: 'welcome',
      title: 'Hola',
      defaultTitle: 'Hola',
      variables: ['userName'],
    });
    await type('Hola, {{libraryName}}');

    expect(element.querySelector('mat-error')?.textContent).toContain(
      'Variable no disponible: libraryName',
    );
    buttonWithText(element, 'Guardar').click();
    expect(update).not.toHaveBeenCalled();
  });

  it('saves the trimmed title and closes with the saved template', async () => {
    const saved = { ...template, title: 'Nueva: {{libraryName}}', updatedAt: '2026-11-28' };
    update.mockReturnValue(of(saved));
    const { fixture, element, type } = await render();

    await type('  Nueva: {{libraryName}}  ');
    buttonWithText(element, 'Guardar').click();
    await fixture.whenStable();

    expect(update).toHaveBeenCalledWith('library-shared', 'Nueva: {{libraryName}}');
    expect(close).toHaveBeenCalledWith(saved);
  });

  it('restores the default template and shows a failed save without closing', async () => {
    update.mockReturnValue(throwError(() => new ApiError(400, 'INVALID TEMPLATE VARIABLE', 'x')));
    const { fixture, element, input } = await render({ ...template, title: 'Otra cosa' });

    buttonWithText(element, 'Restaurar predeterminada').click();
    await fixture.whenStable();
    expect(input.value).toBe(template.defaultTitle);

    buttonWithText(element, 'Guardar').click();
    await fixture.whenStable();
    expect(element.querySelector('.error')?.textContent).toContain('La plantilla no es válida');
    expect(close).not.toHaveBeenCalled();
  });
});
