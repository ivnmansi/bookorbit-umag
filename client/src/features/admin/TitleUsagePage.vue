<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { ArrowDown, ArrowUp, ChevronsUpDown, Download } from '@lucide/vue'
import type { UsageStatsSortField } from '@bookorbit/types'

import { formatNumber } from '@/i18n/formatters'
import { useCollections } from '@/features/collection/composables/useCollections'
import { useLibraries } from '@/features/library/composables/useLibraries'
import { useCareers } from './composables/useCareers'
import { useTitleUsage } from './composables/useTitleUsage'

const { t } = useI18n()
const usage = useTitleUsage()
const { libraries, fetchLibraries } = useLibraries()
const { collections, fetchCollections } = useCollections()
const { careers } = useCareers()
const exporting = ref(false)

const columns: { field: UsageStatsSortField; numeric: boolean }[] = [
  { field: 'title', numeric: false },
  { field: 'sessions', numeric: true },
  { field: 'readers', numeric: true },
  { field: 'readingSeconds', numeric: true },
]

onMounted(() => {
  void usage.load()
  void fetchLibraries()
  void fetchCollections()
})

function handleApplyFilters() {
  usage.page.value = 1
  void usage.load()
}

function sortBy(field: UsageStatsSortField) {
  if (usage.sortBy.value === field) {
    usage.sortDir.value = usage.sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    usage.sortBy.value = field
    usage.sortDir.value = field === 'title' ? 'asc' : 'desc'
  }
  handleApplyFilters()
}

function ariaSort(field: UsageStatsSortField) {
  if (usage.sortBy.value !== field) return 'none'
  return usage.sortDir.value === 'asc' ? 'ascending' : 'descending'
}

async function handleExport() {
  exporting.value = true
  try {
    await usage.exportCsv()
  } catch {
    toast.error(t('adminFeature.titleUsage.errors.export'))
  } finally {
    exporting.value = false
  }
}

function handlePreviousPage() {
  if (usage.page.value <= 1) return
  usage.page.value--
  void usage.load()
}

function handleNextPage() {
  if (usage.page.value >= usage.totalPages.value) return
  usage.page.value++
  void usage.load()
}

function minutesLabel(seconds: number): string {
  return formatNumber(seconds / 60, { maximumFractionDigits: 1 })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-xl font-semibold text-foreground">{{ t('adminFeature.titleUsage.title') }}</h1>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('adminFeature.titleUsage.subtitle') }}</p>
    </div>

    <form
      class="grid gap-2 rounded-lg border border-border bg-card p-2 sm:grid-cols-2"
      :class="careers.length > 0 ? 'xl:grid-cols-[repeat(5,minmax(0,1fr))_auto_auto]' : 'xl:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto]'"
      @submit.prevent="handleApplyFilters"
    >
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-muted-foreground">{{ t('adminFeature.titleUsage.filters.from') }}</span>
        <input v-model="usage.from.value" type="date" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-muted-foreground">{{ t('adminFeature.titleUsage.filters.to') }}</span>
        <input v-model="usage.to.value" type="date" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-muted-foreground">{{ t('adminFeature.titleUsage.filters.library') }}</span>
        <select
          v-model="usage.libraryId.value"
          class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          @change="handleApplyFilters"
        >
          <option :value="null">{{ t('adminFeature.titleUsage.filters.allLibraries') }}</option>
          <option v-for="library in libraries" :key="library.id" :value="library.id">{{ library.name }}</option>
        </select>
      </label>
      <label class="block">
        <span class="mb-1 block text-xs font-medium text-muted-foreground">{{ t('adminFeature.titleUsage.filters.collection') }}</span>
        <select
          v-model="usage.collectionId.value"
          class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          @change="handleApplyFilters"
        >
          <option :value="null">{{ t('adminFeature.titleUsage.filters.allCollections') }}</option>
          <option v-for="collection in collections" :key="collection.id" :value="collection.id">{{ collection.name }}</option>
        </select>
      </label>
      <label v-if="careers.length > 0" class="block">
        <span class="mb-1 block text-xs font-medium text-muted-foreground">{{ t('adminFeature.titleUsage.filters.career') }}</span>
        <select
          v-model="usage.career.value"
          class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          @change="handleApplyFilters"
        >
          <option value="">{{ t('adminFeature.titleUsage.filters.allCareers') }}</option>
          <option v-for="option in careers" :key="option" :value="option">{{ option }}</option>
        </select>
      </label>
      <Button size="sm" type="submit" class="h-9 self-end">{{ t('adminFeature.titleUsage.filters.apply') }}</Button>
      <Button variant="outline" size="sm" type="button" class="h-9 self-end" :disabled="exporting" @click="handleExport">
        <Download :size="15" aria-hidden="true" />
        {{ t('adminFeature.titleUsage.export') }}
      </Button>
    </form>

    <p v-if="usage.error.value" role="alert" class="settings-error-state">{{ t('adminFeature.titleUsage.errors.load') }}</p>
    <p v-else-if="usage.loading.value" role="status" class="settings-loading-state">{{ t('common.loading') }}</p>
    <div v-else-if="usage.items.value.length === 0" class="settings-empty-state">
      <p class="text-sm font-medium text-foreground">{{ t('adminFeature.titleUsage.empty.title') }}</p>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('adminFeature.titleUsage.empty.description') }}</p>
    </div>

    <template v-else>
      <p class="text-sm text-muted-foreground">{{ t('adminFeature.titleUsage.total', { count: usage.total.value }) }}</p>

      <div class="overflow-x-auto rounded-lg border border-border bg-card shadow-xs">
        <table class="w-full min-w-[36rem] text-sm">
          <thead class="bg-muted/50">
            <tr>
              <th v-for="column in columns" :key="column.field" scope="col" class="text-xs font-medium" :aria-sort="ariaSort(column.field)">
                <button
                  type="button"
                  class="flex w-full items-center gap-1.5 px-3 py-2 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  :class="[
                    column.numeric ? 'justify-end' : 'justify-start',
                    usage.sortBy.value === column.field ? 'text-foreground' : 'text-muted-foreground',
                  ]"
                  @click="sortBy(column.field)"
                >
                  {{ t(`adminFeature.titleUsage.columns.${column.field}`) }}
                  <ArrowUp
                    v-if="usage.sortBy.value === column.field && usage.sortDir.value === 'asc'"
                    :size="12"
                    class="text-primary"
                    aria-hidden="true"
                  />
                  <ArrowDown v-else-if="usage.sortBy.value === column.field" :size="12" class="text-primary" aria-hidden="true" />
                  <ChevronsUpDown v-else :size="12" class="opacity-45" aria-hidden="true" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="item in usage.items.value" :key="item.bookId" class="hover:bg-muted/30">
              <td class="max-w-0 px-3 py-2">
                <RouterLink :to="`/book/${item.bookId}`" class="block truncate font-medium text-foreground hover:underline">
                  {{ item.title ?? t('adminFeature.titleUsage.unknownTitle') }}
                </RouterLink>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-end tabular-nums">{{ formatNumber(item.sessions) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-end tabular-nums">{{ formatNumber(item.readers) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-end tabular-nums">{{ minutesLabel(item.readingSeconds) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav
        v-if="usage.totalPages.value > 1"
        :aria-label="t('adminFeature.titleUsage.pagination.label')"
        class="flex items-center justify-between gap-3"
      >
        <p class="text-sm text-muted-foreground">
          {{
            t('adminFeature.titleUsage.pagination.page', { page: formatNumber(usage.page.value), totalPages: formatNumber(usage.totalPages.value) })
          }}
        </p>
        <div class="flex gap-2">
          <Button variant="outline" size="sm" type="button" :disabled="usage.page.value <= 1" @click="handlePreviousPage">
            {{ t('common.previous') }}
          </Button>
          <Button variant="outline" size="sm" type="button" :disabled="usage.page.value >= usage.totalPages.value" @click="handleNextPage">
            {{ t('common.next') }}
          </Button>
        </div>
      </nav>
    </template>
  </div>
</template>
