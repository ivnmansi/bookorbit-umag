import { describe, it, expect, vi } from 'vitest'
import { ref } from 'vue'

vi.mock('@/lib/umag', () => ({ UMAG_MODE: true }))
vi.mock('@/lib/api', () => ({ api: vi.fn<() => unknown>() }))
vi.mock('@/features/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: ref({
      settings: {
        dashboardConfig: {
          widgets: [
            { id: '1', type: 'reading-streak', enabled: true, order: 1 },
            { id: '2', type: 'currently-reading', enabled: true, order: 2 },
          ],
        },
      },
    }),
    me: vi.fn<() => Promise<void>>(),
  }),
}))

import { useDashboardWidgets } from './useDashboardWidgets'

describe('useDashboardWidgets in UMAG mode', () => {
  it('keeps only "currently reading", even from a saved config', () => {
    expect(useDashboardWidgets().widgets.value.map((w) => w.type)).toEqual(['currently-reading'])
  })
})
