import { Controller, Get, Query } from '@nestjs/common';
import { Permission } from '@bookorbit/types';

import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { UsageStatsService } from './usage-stats.service';

@Controller('usage-stats')
@RequirePermission(Permission.ViewUserActivity)
export class UsageStatsController {
  constructor(private readonly service: UsageStatsService) {}

  @Get('titles')
  titleUsage(@Query() query: TitleUsageQueryDto) {
    return this.service.titleUsage(query);
  }
}
