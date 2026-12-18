import { USAGE_STATS_SORT_FIELDS, type UsageStatsSortField } from '@bookorbit/types';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class TitleUsageFilterDto {
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  libraryId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  collectionId?: number;

  /** Reader career (users.career), checked against the configured list in the service. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  career?: string;
}

export class TitleUsageQueryDto extends TitleUsageFilterDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 50;

  @IsOptional()
  @IsIn(USAGE_STATS_SORT_FIELDS)
  sortBy: UsageStatsSortField = 'sessions';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortDir: 'asc' | 'desc' = 'desc';
}
