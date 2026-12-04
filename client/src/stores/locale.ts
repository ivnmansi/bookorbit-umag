import { defineStore } from 'pinia'
import { ref } from 'vue'
import { isSupportedLocale, matchSupportedLocale, type Locale } from '@bookorbit/types'
import { storage } from '@/services/storage'
import { activateI18nLocale, loadLocaleMessages } from '@/i18n'

const STORAGE_KEY = 'locale'

// The server negotiates `Accept-Language` with the same matcher, so it lives with the locale list.
export { matchSupportedLocale }

// UMAG fork: Spanish by default, regardless of browser language. The user can still pick another one.
const INITIAL_LOCALE: Locale = 'es'

export function detectInitialLocale(): Locale {
  const stored = storage.get<string>(STORAGE_KEY, '')
  return isSupportedLocale(stored) ? stored : INITIAL_LOCALE
}

export const useLocaleStore = defineStore('locale', () => {
  const locale = ref<Locale>(detectInitialLocale())
  let activationId = 0

  async function setLocale(next: Locale): Promise<void> {
    const currentActivationId = ++activationId
    await loadLocaleMessages(next)
    if (currentActivationId !== activationId) return
    activateI18nLocale(next)
    locale.value = next
    storage.set(STORAGE_KEY, next)
  }

  return { locale, setLocale }
})
