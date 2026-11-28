import { formatDuration, summarizeCounts } from './task-run.model';

describe('task run model', () => {
  it('formats the duration of a finished run', () => {
    const startedAt = '2026-11-21T03:00:00Z';
    expect(formatDuration({ startedAt, finishedAt: null })).toBe('');
    expect(formatDuration({ startedAt, finishedAt: '2026-11-21T03:00:35Z' })).toBe('35 s');
    expect(formatDuration({ startedAt, finishedAt: '2026-11-21T03:04:10Z' })).toBe('4 min');
    expect(formatDuration({ startedAt, finishedAt: '2026-11-21T04:05:00Z' })).toBe('1 h 5 min');
  });

  it('summarizes only the counts that are not zero', () => {
    expect(
      summarizeCounts({ total: 12, updated: 5, skipped: 6, failed: 1, userBooksModified: 3 }),
    ).toBe('12 libros revisados · 5 actualizados · 6 sin completar · 1 con error');
    expect(
      summarizeCounts({ total: 1, updated: 1, skipped: 0, failed: 0, userBooksModified: 0 }),
    ).toBe('1 libro revisado · 1 actualizado');
  });
});
