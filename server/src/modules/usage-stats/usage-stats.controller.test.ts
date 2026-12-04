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
});
