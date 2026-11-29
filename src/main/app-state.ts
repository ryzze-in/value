import { app } from 'electron'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { VaultInfo } from '../shared/types'

interface StoredState {
  recentPaths: string[]
}

let state: StoredState = { recentPaths: [] }
let loaded = false

function stateFile(): string {
  return join(app.getPath('userData'), 'app-state.json')
}

async function persist(): Promise<void> {
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(stateFile(), JSON.stringify(state, null, 2), 'utf8')
}

export async function loadAppState(): Promise<void> {
  if (loaded) return
  loaded = true
  try {
    const raw = JSON.parse(await readFile(stateFile(), 'utf8')) as Partial<StoredState>
    if (Array.isArray(raw.recentPaths)) {
      state.recentPaths = raw.recentPaths.filter((entry): entry is string => typeof entry === 'string')
    }
  } catch {
    state = { recentPaths: [] }
  }
}

export async function addRecent(path: string): Promise<void> {
  await loadAppState()
  state.recentPaths = [path, ...state.recentPaths.filter((entry) => entry !== path)].slice(0, 8)
  await persist()
}

export async function forgetRecent(path: string): Promise<void> {
  await loadAppState()
  state.recentPaths = state.recentPaths.filter((entry) => entry !== path)
  await persist()
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function recentVaults(): Promise<VaultInfo[]> {
  await loadAppState()
  const result: VaultInfo[] = []
  const alive: string[] = []
  for (const path of state.recentPaths) {
    if (await exists(path)) {
      alive.push(path)
      result.push({ path, name: basename(path) })
    }
  }
  if (alive.length !== state.recentPaths.length) {
    state.recentPaths = alive
    await persist()
  }
  return result
}
