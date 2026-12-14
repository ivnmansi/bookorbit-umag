import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useTitleUsage } from '../useTitleUsage'

const apiMock = vi.fn<(input: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>>()
const downloadMock = vi.fn<(url: string, fallback: string) => Promise<void>>()

vi.mock('@/lib/api', () => ({ api: (input: string) => apiMock(input) }))
vi.mock('@/lib/download', () => ({ downloadFromUrl: (url: string, fallback: string) => downloadMock(url, fallback) }))

function params(url: string) {
  return new URL(url, 'https://bookorbit.test').searchParams
}

describe('useTitleUsage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [{ bookId: 7, title: 'Atlas', sessions: 3, readers: 2, readingSeconds: 600 }],
        total: 1,
        page: 1,
        pageSize: 50,
        from: '2026-11-15',
        to: '2026-12-14',
      }),
    })
    downloadMock.mockResolvedValue()
  })

  it('sends filters and sorting, and keeps the range the server resolved', async () => {
    const usage = useTitleUsage()
    usage.libraryId.value = 4
    usage.collectionId.value = 9
    usage.sortBy.value = 'readers'
    usage.sortDir.value = 'asc'

    await usage.load()

    const query = params(apiMock.mock.calls[0]![0])
    expect(query.get('libraryId')).toBe('4')
    expect(query.get('collectionId')).toBe('9')
    expect(query.get('sortBy')).toBe('readers')
    expect(query.get('sortDir')).toBe('asc')
    expect(query.has('from')).toBe(false)
    expect(usage.items.value).toHaveLength(1)
    expect(usage.from.value).toBe('2026-11-15')
    expect(usage.to.value).toBe('2026-12-14')
  })

  it('exports with the same filters but without paging or sorting', async () => {
    const usage = useTitleUsage()
    usage.from.value = '2026-01-01'
    usage.to.value = '2026-06-30'
    usage.libraryId.value = 4

    await usage.exportCsv()

    const url = downloadMock.mock.calls[0]![0]
    expect(url.startsWith('/api/v1/usage-stats/titles/export?')).toBe(true)
    const query = params(url)
    expect(query.get('from')).toBe('2026-01-01')
    expect(query.get('to')).toBe('2026-06-30')
    expect(query.get('libraryId')).toBe('4')
    expect(query.has('page')).toBe(false)
    expect(query.has('sortBy')).toBe(false)
  })

  it('exposes an error state when loading fails', async () => {
    apiMock.mockResolvedValue({ ok: false, json: async () => ({}) })
    const usage = useTitleUsage()

    await usage.load()

    expect(usage.error.value).toBe('load')
    expect(usage.loading.value).toBe(false)
  })
})
