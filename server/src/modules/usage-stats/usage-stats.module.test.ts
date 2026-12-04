import 'reflect-metadata';

import { MODULE_METADATA } from '@nestjs/common/constants';
import { CollectionModule } from '../collection/collection.module';
import { UsageStatsController } from './usage-stats.controller';
import { UsageStatsModule } from './usage-stats.module';
import { UsageStatsRepository } from './usage-stats.repository';
import { UsageStatsService } from './usage-stats.service';

describe('UsageStatsModule', () => {
  it('registers its controller, providers and the collection access dependency', () => {
    expect(Reflect.getMetadata(MODULE_METADATA.IMPORTS, UsageStatsModule)).toEqual([CollectionModule]);
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, UsageStatsModule)).toEqual([UsageStatsController]);
    expect(Reflect.getMetadata(MODULE_METADATA.PROVIDERS, UsageStatsModule)).toEqual([UsageStatsService, UsageStatsRepository]);
  });
});
