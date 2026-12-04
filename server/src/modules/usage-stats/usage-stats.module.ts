import { Module } from '@nestjs/common';

import { UsageStatsController } from './usage-stats.controller';
import { UsageStatsRepository } from './usage-stats.repository';
import { UsageStatsService } from './usage-stats.service';

@Module({
  controllers: [UsageStatsController],
  providers: [UsageStatsService, UsageStatsRepository],
})
export class UsageStatsModule {}
