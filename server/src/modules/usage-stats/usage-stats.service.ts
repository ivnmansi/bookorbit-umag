import { BadRequestException, Injectable } from '@nestjs/common';
import type { TitleUsageResponse } from '@bookorbit/types';

import type { TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { UsageStatsRepository } from './usage-stats.repository';

const DEFAULT_RANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class UsageStatsService {
  constructor(private readonly repository: UsageStatsRepository) {}

  async titleUsage(query: TitleUsageQueryDto): Promise<TitleUsageResponse> {
    const to = query.to ? startOfUtcDay(new Date(query.to)) : startOfUtcDay(new Date());
    const from = query.from ? startOfUtcDay(new Date(query.from)) : new Date(to.getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);
    if (from > to) throw new BadRequestException('"from" must be on or before "to"');

    const result = await this.repository.titleUsage({
      from,
      toExclusive: new Date(to.getTime() + DAY_MS),
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });

    return {
      items: result.items,
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
      from: toIsoDate(from),
      to: toIsoDate(to),
    };
  }
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
