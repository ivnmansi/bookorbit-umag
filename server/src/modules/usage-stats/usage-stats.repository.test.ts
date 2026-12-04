import { drizzle } from 'drizzle-orm/node-postgres';

import * as schema from '../../db/schema';
import { UsageStatsRepository } from './usage-stats.repository';

function makeRepository() {
  const calls: Array<{ text: string; params: unknown[] }> = [];
  const fakeClient = {
    query: vi.fn().mockImplementation((cfg: { text: string }, params: unknown[]) => {
      calls.push({ text: cfg.text, params });
      return Promise.resolve({ rows: cfg.text.includes('limit') ? [[3, 'Cálculo I', 4, 2, 900]] : [[12]] });
    }),
  };
  return { repo: new UsageStatsRepository(drizzle({ client: fakeClient as never, schema }) as never), calls };
}

const query = {
  from: new Date('2026-03-01T00:00:00.000Z'),
  toExclusive: new Date('2026-08-01T00:00:00.000Z'),
  page: 3,
  pageSize: 25,
  sortBy: 'readers' as const,
  sortDir: 'desc' as const,
};

describe('UsageStatsRepository', () => {
  it('aggregates sessions, distinct readers and reading time per title across all users', async () => {
    const { repo, calls } = makeRepository();

    await expect(repo.titleUsage(query)).resolves.toEqual({
      items: [{ bookId: 3, title: 'Cálculo I', sessions: 4, readers: 2, readingSeconds: 900 }],
      total: 12,
    });

    const [items, totals] = calls;
    expect(items!.text).toContain('count(*)');
    expect(items!.text).toContain('count(distinct "reading_sessions"."user_id")');
    expect(items!.text).toContain('sum("reading_sessions"."duration_seconds")');
    expect(items!.text).toMatch(/group by "reading_sessions"\."book_id", "book_metadata"\."title"/);
    expect(items!.text).toMatch(/order by count\(distinct "reading_sessions"\."user_id"\)::int desc, "reading_sessions"\."book_id" asc/);
    expect(items!.text).not.toContain('"reading_sessions"."user_id" =');
    expect(items!.params).toEqual(expect.arrayContaining([25, 50]));
    expect(totals!.text).toContain('count(distinct "book_id")');
  });

  it('bounds both queries to the half-open date range', async () => {
    const { repo, calls } = makeRepository();

    await repo.titleUsage(query);

    for (const call of calls) {
      expect(call.text).toMatch(/"reading_sessions"\."started_at" >= \$1 and "reading_sessions"\."started_at" < \$2/);
      expect(call.params.slice(0, 2)).toEqual([query.from.toISOString(), query.toExclusive.toISOString()]);
    }
  });
});
