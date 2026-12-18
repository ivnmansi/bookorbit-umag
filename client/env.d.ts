/// <reference types="vite/client" />

import 'vue-router'
import type { Permission } from '@bookorbit/types'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    /** A list is any of them: one is enough. */
    requiredPermission?: Permission | readonly Permission[]
    forbiddenPermission?: Permission
    permissionFallback?: string
    maxWidth?: string
    title?: string | ((to: RouteLocationNormalizedLoaded) => string)
    /** The view opens with a PageTitleRow, which carries the phone menu and search buttons itself. */
    titleRow?: boolean
  }
}

declare global {
  const __BUILD_DATE__: string

  interface ImportMetaEnv {
    /** Fork UMAG: hides achievements, text-to-speech and release notes. */
    readonly VITE_UMAG_MODE?: string
  }
}
