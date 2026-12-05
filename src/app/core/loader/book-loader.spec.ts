import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BookLoader } from './book-loader';

@Component({
  imports: [BookLoader],
  template: '<app-book-loader diameter="24" aria-label="Cargando libros" />',
})
class Host {}

describe('BookLoader', () => {
  it('is an accessible progressbar sized by its diameter', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    const loader = (fixture.nativeElement as HTMLElement).querySelector('app-book-loader')!;
    expect(loader.getAttribute('role')).toBe('progressbar');
    expect(loader.getAttribute('aria-label')).toBe('Cargando libros');
    expect((loader as HTMLElement).style.getPropertyValue('--book-loader-size')).toBe('24px');
    expect(loader.querySelectorAll('.flip').length).toBe(3);
  });
});
