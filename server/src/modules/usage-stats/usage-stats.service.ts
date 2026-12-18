import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { TitleUsageResponse } from '@bookorbit/types';

import { appConfig } from '../../config/config';
import { LibraryScopeService } from '../../common/library-scope/library-scope.service';
import type { RequestUser } from '../../common/types/request-user';
import { sanitizeLogValue } from '../../common/utils/log-sanitize.utils';
import { CollectionService } from '../collection/collection.service';
import type { TitleUsageFilterDto, TitleUsageQueryDto } from './dto/title-usage-query.dto';
import { titleUsageCsvHeader, titleUsageCsvLine } from './title-usage-csv';
import { type TitleUsageScope, UsageStatsRepository } from './usage-stats.repository';

const DEFAULT_RANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const EXPORT_BATCH_SIZE = 500;

interface DateRange {
  from: string;
  to: string;
}

export interface TitleUsageExport {
  filename: string;
  rows: AsyncGenerator<string>;
}

@Injectable()
export class UsageStatsService {
  private readonly logger = new Logger(UsageStatsService.name);

  constructor(
    private readonly repository: UsageStatsRepository,
    private readonly libraryScope: LibraryScopeService,
    private readonly collections: CollectionService,
    @Inject(appConfig.KEY) private readonly appConfiguration: ConfigType<typeof appConfig>,
  ) {}

  async titleUsage(user: RequestUser, query: TitleUsageQueryDto): Promise<TitleUsageResponse> {
    const { scope, range } = await this.resolveScope(user, query);
    const result =
      scope.libraryIds?.length === 0
        ? { items: [], total: 0 }
        : await this.repository.titleUsage({ ...scope, page: query.page, pageSize: query.pageSize, sortBy: query.sortBy, sortDir: query.sortDir });

    return { items: result.items, total: result.total, page: query.page, pageSize: query.pageSize, ...range };
  }

  /** Access is checked here, before the response starts, so a denied export answers 403 rather than a broken stream. */
  async exportTitleUsage(user: RequestUser, filter: TitleUsageFilterDto): Promise<TitleUsageExport> {
    const { scope, range } = await this.resolveScope(user, filter);
    return { filename: `uso-por-titulo_${range.from}_${range.to}.csv`, rows: this.csvRows(user, scope, range) };
  }

  private async *csvRows(user: RequestUser, scope: TitleUsageScope, range: DateRange): AsyncGenerator<string> {
    const start = Date.now();
    const ids = `userId=${user.id} libraryIds=${scope.libraryIds?.join(',') ?? 'all'} collectionId=${scope.collectionId ?? 'none'} career="${sanitizeLogValue(scope.career ?? 'none')}"`;
    let exported = 0;
    this.logger.log(`[usage_stats.export_titles] [start] ${ids} from=${range.from} to=${range.to} - title usage export started`);
    try {
      yield titleUsageCsvHeader();
      if (scope.libraryIds?.length !== 0) {
        let afterBookId = 0;
        for (;;) {
          const batch = await this.repository.titleUsageBatch(scope, afterBookId, EXPORT_BATCH_SIZE);
          for (const item of batch) yield titleUsageCsvLine(item);
          exported += batch.length;
          if (batch.length < EXPORT_BATCH_SIZE) break;
          afterBookId = batch[batch.length - 1].bookId;
        }
      }
      this.logger.log(`[usage_stats.export_titles] [end] ${ids} durationMs=${Date.now() - start} exported=${exported} - title usage export finished`);
    } catch (err: unknown) {
      const errorClass = err instanceof Error ? err.constructor.name : 'Error';
      const error = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `[usage_stats.export_titles] [fail] ${ids} durationMs=${Date.now() - start} exported=${exported} errorClass=${errorClass} error="${sanitizeLogValue(error)}" - title usage export failed`,
      );
      throw err;
    }
  }

  private async resolveScope(user: RequestUser, filter: TitleUsageFilterDto): Promise<{ scope: TitleUsageScope; range: DateRange }> {
    const to = filter.to ? startOfUtcDay(new Date(filter.to)) : startOfUtcDay(new Date());
    const from = filter.from ? startOfUtcDay(new Date(filter.from)) : new Date(to.getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);
    if (from > to) throw new BadRequestException('"from" must be on or before "to"');

    const libraryIds = await this.resolveLibraryIds(user, filter.libraryId);
    // Throws NotFound/Forbidden unless the collection is the admin's own, public, or the admin is a superuser.
    if (filter.collectionId !== undefined) await this.collections.findOne(filter.collectionId, user);
    if (filter.career !== undefined && !this.appConfiguration.careers.includes(filter.career)) throw new BadRequestException('Unknown career');

    return {
      scope: { from, toExclusive: new Date(to.getTime() + DAY_MS), libraryIds, collectionId: filter.collectionId, career: filter.career },
      range: { from: toIsoDate(from), to: toIsoDate(to) },
    };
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
