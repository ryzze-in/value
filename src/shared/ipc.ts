import type {
  AppData,
  ChangePasswordArgs,
  CreateVaultArgs,
  FxRequestArgs,
  HistoryRequestArgs,
  Language,
  QuotesRequestArgs,
  SourceConfig,
  SourceTestArgs,
  SourceTestResult,
  UnlockVaultArgs,
  UpdateCheckResult,
  VaultInfo,
  VaultSessionInfo
} from './types'

export interface AppInfo {
  version: string
  platform: string
}

export interface ValueApi {
  app: {
    info: () => Promise<AppInfo>
    openExternal: (url: string) => Promise<void>
  }
  vault: {
    chooseCreatePath: (language?: Language) => Promise<string | null>
    chooseOpenPath: (language?: Language) => Promise<string | null>
    recent: () => Promise<VaultInfo[]>
    forget: (path: string) => Promise<void>
    create: (args: CreateVaultArgs) => Promise<VaultSessionInfo>
    unlock: (args: UnlockVaultArgs) => Promise<VaultSessionInfo>
    session: () => Promise<VaultSessionInfo | null>
    save: (data: AppData) => Promise<{ savedAt: string }>
    lock: () => Promise<void>
    changePassword: (args: ChangePasswordArgs) => Promise<void>
  }
  market: {
    quotes: (args: QuotesRequestArgs) => Promise<import('./types').QuotesResult>
    history: (args: HistoryRequestArgs) => Promise<import('./types').HistoryResult>
    fx: (args: FxRequestArgs) => Promise<import('./types').FxResult>
  }
  retail: {
    quotes: (args: import('./types').RetailRequestArgs) => Promise<import('./types').RetailResult>
  }
  sources: {
    test: (args: SourceTestArgs) => Promise<SourceTestResult>
  }
  updates: {
    check: (feedUrl: string) => Promise<UpdateCheckResult>
  }
}

export type { SourceConfig, SourceTestArgs, SourceTestResult }
