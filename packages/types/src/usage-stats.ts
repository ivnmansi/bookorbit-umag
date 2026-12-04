export const USAGE_STATS_SORT_FIELDS = ["sessions", "readers", "readingSeconds", "title"] as const;
export type UsageStatsSortField = (typeof USAGE_STATS_SORT_FIELDS)[number];

export interface TitleUsageItem {
  bookId: number;
  title: string | null;
  sessions: number;
  readers: number;
  readingSeconds: number;
}

export interface TitleUsageResponse {
  items: TitleUsageItem[];
  total: number;
  page: number;
  pageSize: number;
  from: string;
  to: string;
}
