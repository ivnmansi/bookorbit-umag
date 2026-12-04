import { Inject, Injectable } from '@nestjs/common';
import type { UsageStatsSortField } from '@bookorbit/types';
import { and, asc, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { DB } from '../../db';
import * as schema from '../../db/schema';

type Db = NodePgDatabase<typeof schema>;

export interface TitleUsageQuery {
  from: Date;
  toExclusive: Date;
  page: number;
  pageSize: number;
  sortBy: UsageStatsSortField;
  sortDir: 'asc' | 'desc';
}

const sessions = sql<number>`count(*)::int`;
const readers = sql<number>`count(distinct ${schema.readingSessions.userId})::int`;
const readingSeconds = sql<number>`sum(${schema.readingSessions.durationSeconds})::float8`;

const sortColumns = {
  sessions,
  readers,
  readingSeconds,
  title: schema.bookMetadata.title,
} as const;

@Injectable()
export class UsageStatsRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async titleUsage(query: TitleUsageQuery) {
    const inRange = and(gte(schema.readingSessions.startedAt, query.from), lt(schema.readingSessions.startedAt, query.toExclusive));
    const direction = query.sortDir === 'asc' ? asc : desc;

    const [items, [totals]] = await Promise.all([
      this.db
        .select({ bookId: schema.readingSessions.bookId, title: schema.bookMetadata.title, sessions, readers, readingSeconds })
        .from(schema.readingSessions)
        .leftJoin(schema.bookMetadata, eq(schema.bookMetadata.bookId, schema.readingSessions.bookId))
        .where(inRange)
        .groupBy(schema.readingSessions.bookId, schema.bookMetadata.title)
        .orderBy(direction(sortColumns[query.sortBy]), asc(schema.readingSessions.bookId))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db
        .select({ total: sql<number>`count(distinct ${schema.readingSessions.bookId})::int` })
        .from(schema.readingSessions)
        .where(inRange),
    ]);

    return { items, total: totals?.total ?? 0 };
  }
}
