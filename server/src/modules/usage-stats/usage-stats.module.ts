import { Module } from '@nestjs/common';

import { CollectionModule } from '../collection/collection.module';
import { UsageStatsController } from './usage-stats.controller';
import { UsageStatsRepository } from './usage-stats.repository';
import { UsageStatsService } from './usage-stats.service';

@Module({
  imports: [CollectionModule],
  controllers: [UsageStatsController],
  providers: [UsageStatsService, UsageStatsRepository],
})
export class UsageStatsModule {}
