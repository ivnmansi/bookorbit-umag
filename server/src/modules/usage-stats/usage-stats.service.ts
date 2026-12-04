import { BadRequestException, Injectable } from '@nestjs/common';
import type { TitleUsageResponse } from '@bookorbit/types';

import { LibraryScopeService } from '../../common/library-scope/library-scope.service';
import type { RequestUser } from '../../common/types/request-user';
import { CollectionService } from '../collection/collection.service';
import type { TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { UsageStatsRepository } from './usage-stats.repository';

const DEFAULT_RANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class UsageStatsService {
  constructor(
    private readonly repository: UsageStatsRepository,
    private readonly libraryScope: LibraryScopeService,
    private readonly collections: CollectionService,
  ) {}

  async titleUsage(user: RequestUser, query: TitleUsageQueryDto): Promise<TitleUsageResponse> {
    const to = query.to ? startOfUtcDay(new Date(query.to)) : startOfUtcDay(new Date());
    const from = query.from ? startOfUtcDay(new Date(query.from)) : new Date(to.getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);
    if (from > to) throw new BadRequestException('"from" must be on or before "to"');

    const libraryIds = await this.resolveLibraryIds(user, query.libraryId);
    // Throws NotFound/Forbidden unless the collection is the admin's own, public, or the admin is a superuser.
    if (query.collectionId !== undefined) await this.collections.findOne(query.collectionId, user);

    const range = { from: toIsoDate(from), to: toIsoDate(to) };
    if (libraryIds?.length === 0) return { items: [], total: 0, page: query.page, pageSize: query.pageSize, ...range };

    const result = await this.repository.titleUsage({
      from,
      toExclusive: new Date(to.getTime() + DAY_MS),
      libraryIds,
      collectionId: query.collectionId,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });

    return { items: result.items, total: result.total, page: query.page, pageSize: query.pageSize, ...range };
  }

  /** null means every library, so the query needs no library filter. */
  private async resolveLibraryIds(user: RequestUser, libraryId: number | undefined): Promise<number[] | null> {
    if (libraryId === undefined) return this.libraryScope.visibleIdsOrAll(user);
    await this.libraryScope.assertVisible(user, libraryId);
    return [libraryId];
  }
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
