import type { ValueApi } from '../shared/ipc'

declare global {
  interface Window {
    api: ValueApi
  }
}

export {}
