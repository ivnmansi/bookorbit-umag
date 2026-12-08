import 'reflect-metadata';

import { Permission } from '@bookorbit/types';
import { PERMISSION_KEY } from '../../common/decorators/require-permission.decorator';
import { UsageStatsController } from './usage-stats.controller';

describe('UsageStatsController', () => {
  it('requires the view-user-activity permission', () => {
    expect(Reflect.getMetadata(PERMISSION_KEY, UsageStatsController)).toBe(Permission.ViewUserActivity);
  });

  it('delegates title usage requests', async () => {
    const service = { titleUsage: vi.fn().mockResolvedValue({ items: [], total: 0 }) };
    const controller = new UsageStatsController(service as never);
    const query = { page: 1, pageSize: 50, sortBy: 'sessions' as const, sortDir: 'desc' as const };

    const user = { id: 4, isSuperuser: false } as never;

    await expect(controller.titleUsage(user, query)).resolves.toEqual({ items: [], total: 0 });
    expect(service.titleUsage).toHaveBeenCalledWith(user, query);
  });

  it('streams the export as a downloadable, uncached CSV', async () => {
    const service = { exportTitleUsage: vi.fn().mockResolvedValue({ filename: 'uso-por-titulo_2026-03-01_2026-07-31.csv', rows: ['a\r\n'] }) };
    const controller = new UsageStatsController(service as never);
    const reply = { type: vi.fn(), header: vi.fn(), send: vi.fn() };
    const user = { id: 4, isSuperuser: false } as never;

    await controller.exportTitleUsage(user, { libraryId: 1 }, reply as never);

    expect(service.exportTitleUsage).toHaveBeenCalledWith(user, { libraryId: 1 });
    expect(reply.type).toHaveBeenCalledWith('text/csv; charset=utf-8');
    expect(reply.header).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('uso-por-titulo_2026-03-01_2026-07-31.csv'));
    expect(reply.header).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(reply.send).toHaveBeenCalledTimes(1);
  });
});
