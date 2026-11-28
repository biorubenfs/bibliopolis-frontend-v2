import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { NotificationTemplatesService } from './notification-templates.service';

describe('NotificationTemplatesService', () => {
  const baseUrl = `${environment.apiUrl}/notification-templates`;
  let service: NotificationTemplatesService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationTemplatesService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('lists the templates, flattened', () => {
    let ids: string[] = [];
    service.list().subscribe((templates) => (ids = templates.map((t) => t.id)));

    backend.expectOne(baseUrl).flush({
      results: [
        { type: 'notification-templates', id: 'welcome', attributes: { title: 'a' } },
        { type: 'notification-templates', id: 'library-shared', attributes: { title: 'b' } },
      ],
      paginationInfo: { skip: 0, limit: 2, total: 2 },
    });

    expect(ids).toEqual(['welcome', 'library-shared']);
  });

  it('updates the title of a type', () => {
    service.update('welcome', 'Hola, {{userName}}').subscribe();

    const req = backend.expectOne(`${baseUrl}/welcome`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ title: 'Hola, {{userName}}' });
    req.flush({ results: { type: 'notification-templates', id: 'welcome', attributes: {} } });
  });
});
