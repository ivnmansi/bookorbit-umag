import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TitleUsageQueryDto } from './title-usage-query.dto';

describe('TitleUsageQueryDto', () => {
  it('applies bounded pagination and sort defaults', async () => {
    const dto = plainToInstance(TitleUsageQueryDto, {});

    expect(dto).toMatchObject({ page: 1, pageSize: 50, sortBy: 'sessions', sortDir: 'desc' });
    expect(await validate(dto)).toEqual([]);
  });

  it('accepts a date range and transforms numeric values', async () => {
    const dto = plainToInstance(TitleUsageQueryDto, {
      from: '2026-03-01',
      to: '2026-07-31',
      libraryId: '2',
      collectionId: '9',
      page: '2',
      pageSize: '25',
      sortBy: 'readers',
    });

    expect(dto).toMatchObject({ libraryId: 2, collectionId: 9, page: 2 });
    expect(await validate(dto)).toEqual([]);
  });

  it('rejects invalid dates, unbounded pages and unknown sort fields', async () => {
    const dto = plainToInstance(TitleUsageQueryDto, {
      from: '2026-02-30',
      to: 'yesterday',
      libraryId: '0',
      collectionId: 'abc',
      pageSize: 1000,
      sortBy: 'userId',
    });

    const properties = (await validate(dto)).map((error) => error.property);
    expect(properties).toEqual(expect.arrayContaining(['from', 'to', 'libraryId', 'collectionId', 'pageSize', 'sortBy']));
  });
});
