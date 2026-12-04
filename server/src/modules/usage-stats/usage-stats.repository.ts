import { Inject, Injectable } from '@nestjs/common';
import type { UsageStatsSortField } from '@bookorbit/types';
import { and, asc, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { DB } from '../../db';
import * as schema from '../../db/schema';

type Db = NodePgDatabase<typeof schema>;

export interface TitleUsageQuery {
  from: Date;
  toExclusive: Date;
  /** null means every library. */
  libraryIds: number[] | null;
  collectionId?: number;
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
    const filters = and(
      gte(schema.readingSessions.startedAt, query.from),
      lt(schema.readingSessions.startedAt, query.toExclusive),
      query.libraryIds
        ? inArray(
            schema.readingSessions.bookId,
            this.db.select({ id: schema.books.id }).from(schema.books).where(inArray(schema.books.libraryId, query.libraryIds)),
          )
        : undefined,
      query.collectionId !== undefined
        ? inArray(
            schema.readingSessions.bookId,
            this.db
              .select({ id: schema.collectionBooks.bookId })
              .from(schema.collectionBooks)
              .where(eq(schema.collectionBooks.collectionId, query.collectionId)),
          )
        : undefined,
    );
    const direction = query.sortDir === 'asc' ? asc : desc;

    const [items, [totals]] = await Promise.all([
      this.db
        .select({ bookId: schema.readingSessions.bookId, title: schema.bookMetadata.title, sessions, readers, readingSeconds })
        .from(schema.readingSessions)
        .leftJoin(schema.bookMetadata, eq(schema.bookMetadata.bookId, schema.readingSessions.bookId))
        .where(filters)
        .groupBy(schema.readingSessions.bookId, schema.bookMetadata.title)
        .orderBy(direction(sortColumns[query.sortBy]), asc(schema.readingSessions.bookId))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db
        .select({ total: sql<number>`count(distinct ${schema.readingSessions.bookId})::int` })
        .from(schema.readingSessions)
        .where(filters),
    ]);

    return { items, total: totals?.total ?? 0 };
  }
}
