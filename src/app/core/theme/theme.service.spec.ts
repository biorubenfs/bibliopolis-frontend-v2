import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    document.documentElement.style.colorScheme = '';
  });

  it('follows the system and leaves the root colour scheme alone without a choice', async () => {
    const service = TestBed.inject(ThemeService);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(service.theme()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('');
  });

  it('pins a chosen scheme on the root element and remembers it', async () => {
    const service = TestBed.inject(ThemeService);

    service.setPreference('dark');
    await TestBed.inject(ApplicationRef).whenStable();

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('starts from the stored choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const service = TestBed.inject(ThemeService);

    expect(service.choice()).toBe('dark');
    expect(service.theme()).toBe('dark');
  });

  it('follows the system again and forgets the choice', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const service = TestBed.inject(ThemeService);

    service.setPreference(null);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(service.choice()).toBeNull();
    expect(service.theme()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});
