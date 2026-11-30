import { charlaCsv, charlaTotals, normalizeCharlaResponse, validTopics } from './charla-data';

describe('Participant interest poll data', () => {
  const base = { id: '00000000-0000-0000-0000-000000000001', created_at: '2026-11-30T12:00:00Z', question: '' };

  it('requires one or two distinct known topics', () => {
    expect(validTopics(['maintenance'])).toBe(true);
    expect(validTopics(['other', 'comfort'])).toBe(true);
    for (const topics of [[], ['maintenance', 'maintenance'], ['unknown'], ['maintenance', 'comfort', 'other'], null]) expect(validTopics(topics)).toBe(false);
  });

  it('rejects malformed answers instead of producing incomplete results', () => {
    expect(() => normalizeCharlaResponse({ ...base, topics: ['unknown'] })).toThrow();
    expect(() => normalizeCharlaResponse({ ...base, topics: ['maintenance'], question: null })).toThrow();
    expect(normalizeCharlaResponse({ ...base, topics: ['other'], question: '🎵'.repeat(1000) }).question).toHaveLength(2000);
  });

  it('counts each topic once per submission, includes zeroes and uses submissions as the percentage denominator', () => {
    const rows = [normalizeCharlaResponse({ ...base, topics: ['maintenance', 'comfort'] }), normalizeCharlaResponse({ ...base, topics: ['maintenance'] })];
    const totals = charlaTotals(rows);
    expect(totals).toHaveLength(6);
    expect(totals[0]).toMatchObject({ value: 'maintenance', votes: 2, percentage: 100 });
    expect(totals[1]).toMatchObject({ value: 'comfort', votes: 1, percentage: 50 });
    expect(charlaTotals([]).every(topic => topic.votes === 0 && topic.percentage === 0)).toBe(true);
  });

  it('exports readable labels and neutralizes formulas in optional questions', () => {
    const csv = charlaCsv([normalizeCharlaResponse({ ...base, topics: ['other'], question: '=HYPERLINK("https://example.com")\nSecond line' })]);
    expect(csv).toContain('Otro tema');
    expect(csv).toContain('"\'=HYPERLINK(""https://example.com"")\nSecond line"');
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });
});
