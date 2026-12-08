import { Controller, Get, Query, Res } from '@nestjs/common';
import { Readable } from 'stream';
import type { FastifyReply } from 'fastify';
import { Permission } from '@bookorbit/types';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import type { RequestUser } from '../../common/types/request-user';
import { contentDispositionHeader } from '../../common/utils/content-disposition.utils';
import { TitleUsageFilterDto, TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { UsageStatsService } from './usage-stats.service';

@Controller('usage-stats')
@RequirePermission(Permission.ViewUserActivity)
export class UsageStatsController {
  constructor(private readonly service: UsageStatsService) {}

  @Get('titles')
  titleUsage(@CurrentUser() user: RequestUser, @Query() query: TitleUsageQueryDto) {
    return this.service.titleUsage(user, query);
  }

  @Get('titles/export')
  async exportTitleUsage(@CurrentUser() user: RequestUser, @Query() filter: TitleUsageFilterDto, @Res() reply: FastifyReply) {
    const { filename, rows } = await this.service.exportTitleUsage(user, filter);
    reply.type('text/csv; charset=utf-8');
    reply.header('Content-Disposition', contentDispositionHeader('attachment', filename, filename));
    reply.header('Cache-Control', 'no-store');
    reply.send(Readable.from(rows));
  }
}
