import { BadRequestException, ForbiddenException } from '@nestjs/common';

import type { RequestUser } from '../../common/types/request-user';
import { UsageStatsService } from './usage-stats.service';

const query = { page: 1, pageSize: 50, sortBy: 'sessions' as const, sortDir: 'desc' as const };
const admin = { id: 4, isSuperuser: false } as RequestUser;
const item = { bookId: 3, title: 'Cálculo I', sessions: 4, readers: 2, readingSeconds: 900 };

function makeService(visibleLibraryIds: number[] | null = null) {
  const repository = { titleUsage: vi.fn().mockResolvedValue({ items: [item], total: 1 }), titleUsageBatch: vi.fn().mockResolvedValue([item]) };
  const libraryScope = {
    visibleIdsOrAll: vi.fn().mockResolvedValue(visibleLibraryIds),
    assertVisible: vi.fn().mockResolvedValue(undefined),
  };
  const collections = { findOne: vi.fn().mockResolvedValue({ id: 9 }) };
  const config = { careers: ['Medicina'] };
  return {
    service: new UsageStatsService(repository as never, libraryScope as never, collections as never, config as never),
    repository,
    libraryScope,
    collections,
  };
}

describe('UsageStatsService', () => {
  afterEach(() => vi.useRealTimers());

  it('covers the whole "to" day and echoes the normalized range', async () => {
    const { service, repository } = makeService();

    const result = await service.titleUsage(admin, { ...query, from: '2026-03-01', to: '2026-07-31' });

    expect(repository.titleUsage).toHaveBeenCalledWith({
      from: new Date('2026-03-01T00:00:00.000Z'),
      toExclusive: new Date('2026-08-01T00:00:00.000Z'),
      libraryIds: null,
      collectionId: undefined,
      page: 1,
      pageSize: 50,
      sortBy: 'sessions',
      sortDir: 'desc',
    });
    expect(result).toEqual({ items: [item], total: 1, page: 1, pageSize: 50, from: '2026-03-01', to: '2026-07-31' });
  });

  it('defaults to the last 30 days including today', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T15:30:00.000Z'));
    const { service, repository } = makeService();

    const result = await service.titleUsage(admin, query);

    expect(result).toMatchObject({ from: '2026-11-05', to: '2026-12-04' });
    expect(repository.titleUsage).toHaveBeenCalledWith(expect.objectContaining({ toExclusive: new Date('2026-12-05T00:00:00.000Z') }));
  });

  it('filters by a configured reader career', async () => {
    const { service, repository } = makeService();

    await service.titleUsage(admin, { ...query, career: 'Medicina' });

    expect(repository.titleUsage).toHaveBeenCalledWith(expect.objectContaining({ career: 'Medicina' }));
  });

  it('rejects a reader career outside the configured list', async () => {
    const { service, repository } = makeService();

    await expect(service.titleUsage(admin, { ...query, career: 'Astrología' })).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.titleUsage).not.toHaveBeenCalled();
  });

  it('rejects a range that ends before it starts', async () => {
    const { service, repository } = makeService();

    await expect(service.titleUsage(admin, { ...query, from: '2026-08-01', to: '2026-07-31' })).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.titleUsage).not.toHaveBeenCalled();
  });

  it('limits an unfiltered report to the libraries the admin can see', async () => {
    const { service, repository, libraryScope } = makeService([1, 2]);

    await service.titleUsage(admin, query);

    expect(libraryScope.visibleIdsOrAll).toHaveBeenCalledWith(admin);
    expect(repository.titleUsage).toHaveBeenCalledWith(expect.objectContaining({ libraryIds: [1, 2] }));
  });

  it('returns an empty page without querying when the admin sees no library', async () => {
    const { service, repository } = makeService([]);

    await expect(service.titleUsage(admin, query)).resolves.toMatchObject({ items: [], total: 0 });
    expect(repository.titleUsage).not.toHaveBeenCalled();
  });

  it('checks access to the requested library and collection before querying', async () => {
    const { service, repository, libraryScope, collections } = makeService([1, 2]);

    await service.titleUsage(admin, { ...query, libraryId: 2, collectionId: 9 });

    expect(libraryScope.assertVisible).toHaveBeenCalledWith(admin, 2);
    expect(libraryScope.visibleIdsOrAll).not.toHaveBeenCalled();
    expect(collections.findOne).toHaveBeenCalledWith(9, admin);
    expect(repository.titleUsage).toHaveBeenCalledWith(expect.objectContaining({ libraryIds: [2], collectionId: 9 }));
  });

  it('does not query when the library or collection is not accessible', async () => {
    const { service, repository, libraryScope, collections } = makeService();
    libraryScope.assertVisible.mockRejectedValueOnce(new ForbiddenException());

    await expect(service.titleUsage(admin, { ...query, libraryId: 5 })).rejects.toBeInstanceOf(ForbiddenException);

    collections.findOne.mockRejectedValueOnce(new ForbiddenException());
    await expect(service.titleUsage(admin, { ...query, collectionId: 9 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.titleUsage).not.toHaveBeenCalled();
  });

  describe('exportTitleUsage', () => {
    async function collect(rows: AsyncGenerator<string>): Promise<string[]> {
      const out: string[] = [];
      for await (const row of rows) out.push(row);
      return out;
    }

    it('names the file after the range and streams the header plus every row', async () => {
      const { service, repository } = makeService([1]);

      const result = await service.exportTitleUsage(admin, { from: '2026-03-01', to: '2026-07-31', collectionId: 9 });

      expect(result.filename).toBe('uso-por-titulo_2026-03-01_2026-07-31.csv');
      const rows = await collect(result.rows);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toContain('ID libro;Título');
      expect(rows[1]).toBe('3;Cálculo I;4;2;15,0\r\n');
      expect(repository.titleUsageBatch).toHaveBeenCalledWith(
        {
          from: new Date('2026-03-01T00:00:00.000Z'),
          toExclusive: new Date('2026-08-01T00:00:00.000Z'),
          libraryIds: [1],
          collectionId: 9,
        },
        0,
        500,
      );
    });

    it('pages through full batches by book id', async () => {
      const { service, repository } = makeService();
      const fullBatch = Array.from({ length: 500 }, (_, index) => ({ ...item, bookId: index + 1 }));
      repository.titleUsageBatch.mockResolvedValueOnce(fullBatch).mockResolvedValueOnce([{ ...item, bookId: 900 }]);

      const rows = await collect((await service.exportTitleUsage(admin, {})).rows);

      expect(rows).toHaveLength(502);
      expect(repository.titleUsageBatch.mock.calls.map((call) => call[1])).toEqual([0, 500]);
    });

    it('writes only the header when the admin sees no library', async () => {
      const { service, repository } = makeService([]);

      const rows = await collect((await service.exportTitleUsage(admin, {})).rows);

      expect(rows).toHaveLength(1);
      expect(repository.titleUsageBatch).not.toHaveBeenCalled();
    });

    it('rejects before streaming when access is denied', async () => {
      const { service, repository, libraryScope } = makeService();
      libraryScope.assertVisible.mockRejectedValueOnce(new ForbiddenException());

      await expect(service.exportTitleUsage(admin, { libraryId: 5 })).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.titleUsageBatch).not.toHaveBeenCalled();
    });

    it('propagates a failing batch so the stream aborts', async () => {
      const { service, repository } = makeService();
      repository.titleUsageBatch.mockRejectedValueOnce(new Error('db down'));
      const { rows } = await service.exportTitleUsage(admin, {});

      await expect(collect(rows)).rejects.toThrow('db down');
    });
  });
});
