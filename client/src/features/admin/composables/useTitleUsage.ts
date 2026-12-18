import { computed, ref } from 'vue'
import type { TitleUsageItem, TitleUsageResponse, UsageStatsSortField } from '@bookorbit/types'

import { api } from '@/lib/api'
import { downloadFromUrl } from '@/lib/download'

export function useTitleUsage() {
  const items = ref<TitleUsageItem[]>([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(50)
  const from = ref('')
  const to = ref('')
  const libraryId = ref<number | null>(null)
  const collectionId = ref<number | null>(null)
  const career = ref('')
  const sortBy = ref<UsageStatsSortField>('sessions')
  const sortDir = ref<'asc' | 'desc'>('desc')
  const loading = ref(false)
  const error = ref<string | null>(null)
  let loadVersion = 0

  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

  function filterParams(): URLSearchParams {
    const params = new URLSearchParams()
    if (from.value) params.set('from', from.value)
    if (to.value) params.set('to', to.value)
    if (libraryId.value) params.set('libraryId', String(libraryId.value))
    if (collectionId.value) params.set('collectionId', String(collectionId.value))
    if (career.value) params.set('career', career.value)
    return params
  }

  async function load() {
    const version = ++loadVersion
    loading.value = true
    error.value = null
    const params = filterParams()
    params.set('page', String(page.value))
    params.set('pageSize', String(pageSize.value))
    params.set('sortBy', sortBy.value)
    params.set('sortDir', sortDir.value)
    try {
      const response = await api(`/api/v1/usage-stats/titles?${params.toString()}`)
      if (version !== loadVersion) return
      if (!response.ok) throw new Error('load')
      const data = (await response.json()) as TitleUsageResponse
      items.value = data.items
      total.value = data.total
      page.value = data.page
      pageSize.value = data.pageSize
      from.value = data.from
      to.value = data.to
    } catch {
      if (version !== loadVersion) return
      error.value = 'load'
    } finally {
      if (version === loadVersion) loading.value = false
    }
  }

  function exportCsv(): Promise<void> {
    return downloadFromUrl(`/api/v1/usage-stats/titles/export?${filterParams().toString()}`, 'uso-por-titulo.csv')
  }

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
    from,
    to,
    libraryId,
    collectionId,
    career,
    sortBy,
    sortDir,
    loading,
    error,
    load,
    exportCsv,
  }
}
