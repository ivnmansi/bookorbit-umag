import { onMounted, ref } from 'vue'
import { api } from '@/lib/api'

/** UMAG: the careers an administrator can assign, configured on the server with UMAG_CAREERS. */
export function useCareers() {
  const careers = ref<string[]>([])

  onMounted(async () => {
    const res = await api('/api/v1/users/careers').catch(() => null)
    if (res?.ok) careers.value = await res.json()
  })

  return { careers }
}
