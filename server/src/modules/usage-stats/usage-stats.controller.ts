import { Controller, Get, Query } from '@nestjs/common';
import { Permission } from '@bookorbit/types';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import type { RequestUser } from '../../common/types/request-user';
import { TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { UsageStatsService } from './usage-stats.service';

@Controller('usage-stats')
@RequirePermission(Permission.ViewUserActivity)
export class UsageStatsController {
  constructor(private readonly service: UsageStatsService) {}

  @Get('titles')
  titleUsage(@CurrentUser() user: RequestUser, @Query() query: TitleUsageQueryDto) {
    return this.service.titleUsage(user, query);
  }
}
