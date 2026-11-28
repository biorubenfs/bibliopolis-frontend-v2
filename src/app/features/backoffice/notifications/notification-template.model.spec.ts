import { checkTemplate, renderTemplate } from './notification-template.model';

describe('checkTemplate', () => {
  const allowed = ['userName'];

  it.each([
    ['Hola', [], false],
    ['Hola, {{userName}} {{userName}}', [], false],
    ['{{libraryName}} y {{name}} y {{name}}', ['libraryName', 'name'], false],
    ['Hola, {{ userName }}', [' userName '], false],
    ['Hola, {{userName', [], true],
    ['Hola, {{userName}}}}', [], true],
  ])('%s', (template, unknown, strayBraces) => {
    expect(checkTemplate(template, allowed)).toEqual({ unknown, strayBraces });
  });
});

describe('renderTemplate', () => {
  it('fills the variables and leaves the unknown ones', () => {
    expect(renderTemplate('{{ownerName}} comparte {{other}}', { ownerName: 'Ana' })).toBe(
      'Ana comparte {{other}}',
    );
  });
});
