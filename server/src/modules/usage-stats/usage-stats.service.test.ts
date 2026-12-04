import { BadRequestException } from '@nestjs/common';

import { UsageStatsService } from './usage-stats.service';

const query = { page: 1, pageSize: 50, sortBy: 'sessions' as const, sortDir: 'desc' as const };

function makeService() {
  const repository = {
    titleUsage: vi.fn().mockResolvedValue({ items: [{ bookId: 3, title: 'Cálculo I', sessions: 4, readers: 2, readingSeconds: 900 }], total: 1 }),
  };
  return { service: new UsageStatsService(repository as never), repository };
}

describe('UsageStatsService', () => {
  afterEach(() => vi.useRealTimers());

  it('covers the whole "to" day and echoes the normalized range', async () => {
    const { service, repository } = makeService();

    const result = await service.titleUsage({ ...query, from: '2026-03-01', to: '2026-07-31' });

    expect(repository.titleUsage).toHaveBeenCalledWith({
      from: new Date('2026-03-01T00:00:00.000Z'),
      toExclusive: new Date('2026-08-01T00:00:00.000Z'),
      page: 1,
      pageSize: 50,
      sortBy: 'sessions',
      sortDir: 'desc',
    });
    expect(result).toEqual({
      items: [{ bookId: 3, title: 'Cálculo I', sessions: 4, readers: 2, readingSeconds: 900 }],
      total: 1,
      page: 1,
      pageSize: 50,
      from: '2026-03-01',
      to: '2026-07-31',
    });
  });

  it('defaults to the last 30 days including today', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T15:30:00.000Z'));
    const { service, repository } = makeService();

    const result = await service.titleUsage(query);

    expect(result).toMatchObject({ from: '2026-11-05', to: '2026-12-04' });
    expect(repository.titleUsage).toHaveBeenCalledWith(expect.objectContaining({ toExclusive: new Date('2026-12-05T00:00:00.000Z') }));
  });

  it('rejects a range that ends before it starts', async () => {
    const { service, repository } = makeService();

    await expect(service.titleUsage({ ...query, from: '2026-08-01', to: '2026-07-31' })).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.titleUsage).not.toHaveBeenCalled();
  });
});
