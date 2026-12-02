import { charlaCsv, charlaTotals, normalizeCharlaResponse, validTopics } from './charla-data';

describe('Participant interest poll data', () => {
  const base = { id: '00000000-0000-0000-0000-000000000001', created_at: '2026-11-30T12:00:00Z', question: '' };

  it('requires one or two distinct known topics', () => {
    expect(validTopics(['first-aid'])).toBe(true);
    expect(validTopics(['other', 'common-problems'])).toBe(true);
    for (const topics of [[], ['first-aid', 'first-aid'], ['unknown'], ['first-aid', 'common-problems', 'other'], ['maintenance'], ['reeds-bocals'], ['comfort'], ['choosing-instrument'], null]) expect(validTopics(topics)).toBe(false);
  });

  it('rejects malformed answers instead of producing incomplete results', () => {
    expect(() => normalizeCharlaResponse({ ...base, topics: ['unknown'] })).toThrow();
    expect(() => normalizeCharlaResponse({ ...base, topics: ['first-aid'], question: null })).toThrow();
    expect(normalizeCharlaResponse({ ...base, topics: ['other'], question: '🎵'.repeat(1000) }).question).toHaveLength(2000);
  });

  it('counts each topic once per submission, includes zeroes and uses submissions as the percentage denominator', () => {
    const rows = [normalizeCharlaResponse({ ...base, topics: ['first-aid', 'common-problems'] }), normalizeCharlaResponse({ ...base, topics: ['first-aid'] })];
    const totals = charlaTotals(rows);
    expect(totals).toHaveLength(3);
    expect(totals[0]).toMatchObject({ value: 'first-aid', votes: 2, percentage: 100 });
    expect(totals[1]).toMatchObject({ value: 'common-problems', votes: 1, percentage: 50 });
    expect(charlaTotals([]).every(topic => topic.votes === 0 && topic.percentage === 0)).toBe(true);
  });

  it('keeps earlier answers distinct from first aid in totals and exports', () => {
    const rows = [normalizeCharlaResponse({ ...base, topics: ['maintenance', 'reeds-bocals'] })];
    const totals = charlaTotals(rows);
    expect(totals.find(topic => topic.value === 'first-aid')?.votes).toBe(0);
    expect(totals.find(topic => topic.value === 'maintenance')).toMatchObject({ votes: 1, percentage: 100 });
    expect(totals.find(topic => topic.value === 'maintenance')?.label).toContain('opción anterior');
    expect(charlaCsv(rows)).toContain('Limpieza y mantenimiento cotidiano');
    expect(charlaCsv(rows)).not.toContain('Primeros auxilios');
  });

  it('exports readable labels and neutralizes formulas in optional questions', () => {
    const csv = charlaCsv([normalizeCharlaResponse({ ...base, topics: ['other'], question: '=HYPERLINK("https://example.com")\nSecond line' })]);
    expect(csv).toContain('Otro tema');
    expect(csv).toContain('"\'=HYPERLINK(""https://example.com"")\nSecond line"');
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });
});
