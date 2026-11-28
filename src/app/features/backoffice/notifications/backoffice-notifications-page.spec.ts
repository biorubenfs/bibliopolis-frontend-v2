import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';

import { BackofficeNotificationsPage } from './backoffice-notifications-page';
import { NotificationTemplate } from './notification-template.model';
import { NotificationTemplatesService } from './notification-templates.service';
import { TemplateEditorDialog } from './template-editor-dialog/template-editor-dialog';

describe('BackofficeNotificationsPage', () => {
  const welcome: NotificationTemplate = {
    id: 'welcome',
    title: 'Te damos la bienvenida, {{userName}}',
    defaultTitle: 'Te damos la bienvenida, {{userName}}',
    variables: ['userName'],
    optional: false,
    updatedAt: null,
    updatedBy: null,
  };
  const shared: NotificationTemplate = {
    id: 'library-shared',
    title: '{{ownerName}} comparte «{{libraryName}}»',
    defaultTitle: '{{ownerName}} ha compartido «{{libraryName}}» contigo',
    variables: ['userName', 'ownerName', 'libraryName'],
    optional: true,
    updatedAt: '2026-11-28T10:00:00Z',
    updatedBy: 'a1',
  };
  const open = vi.fn();
  const snackBarOpen = vi.fn();

  async function render() {
    TestBed.configureTestingModule({
      imports: [BackofficeNotificationsPage],
      providers: [
        { provide: NotificationTemplatesService, useValue: { list: () => of([welcome, shared]) } },
        { provide: MatDialog, useValue: { open } },
        { provide: MatSnackBar, useValue: { open: snackBarOpen } },
      ],
    });
    const fixture = TestBed.createComponent(BackofficeNotificationsPage);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => vi.clearAllMocks());

  it('lists one row per type, with the variables written as what they stand for', async () => {
    const { element } = await render();

    const rows = Array.from(element.querySelectorAll('.row'));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Bienvenida');
    expect(rows[0].textContent).toContain('Siempre se envía');
    expect(rows[0].textContent).toContain('Te damos la bienvenida, [Nombre del usuario]');
    expect(rows[0].textContent).toContain('Predeterminada');
    expect(rows[1].textContent).toContain('Desactivable por el usuario');
    expect(rows[1].textContent).toContain(
      '[Nombre del propietario] comparte «[Nombre de la biblioteca]»',
    );
    expect(rows[1].textContent).toContain('Modificada el 28/11/2026');
  });

  it('edits a template in a dialog and shows the saved one', async () => {
    const saved = { ...welcome, title: 'Hola, {{userName}}', updatedAt: '2026-11-29T10:00:00Z' };
    open.mockReturnValue({ afterClosed: () => of(saved) });
    const { fixture, element } = await render();

    (element.querySelector('.row-actions button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(open).toHaveBeenCalledWith(
      TemplateEditorDialog,
      expect.objectContaining({ data: { template: welcome } }),
    );
    expect(element.querySelector('.row')?.textContent).toContain('Hola, [Nombre del usuario]');
    expect(snackBarOpen).toHaveBeenCalledWith('Plantilla guardada', undefined, { duration: 4000 });
  });

  it('changes nothing when the dialog is cancelled', async () => {
    open.mockReturnValue({ afterClosed: () => of(undefined) });
    const { element } = await render();

    (element.querySelector('.row-actions button') as HTMLButtonElement).click();

    expect(snackBarOpen).not.toHaveBeenCalled();
    expect(element.querySelector('.row')?.textContent).toContain('Te damos la bienvenida');
  });
});
