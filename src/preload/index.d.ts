import type { ScholarApi } from '../shared/types'

declare global {
  interface Window {
    api: ScholarApi
  }
}

export {}
