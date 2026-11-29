import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  changeVaultPassword,
  createVaultSession,
  getSessionInfo,
  lockVaultSession,
  saveVaultSession,
  unlockVaultSession
} from '../src/main/vault'
import { createSampleData } from '../src/shared/defaults'

let directory = ''

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'value-test-'))
})

afterEach(async () => {
  lockVaultSession()
  if (directory) await rm(directory, { recursive: true, force: true })
})

describe('encrypted portfolio file', () => {
  it('creates an encrypted file without plaintext holdings', async () => {
    const path = join(directory, 'portfolio.value')
    const data = createSampleData()
    const created = await createVaultSession(path, 'korrektes-passwort', data)

    expect(created.path).toBe(path)
    const text = await readFile(path, 'utf8')
    expect(text).toContain('"format": "value-portfolio"')
    expect(text).not.toContain('Krügerrand')
    expect(text).not.toContain('holdings')
    expect(getSessionInfo()?.path).toBe(path)
  })

  it('rejects a wrong password and unlocks with the correct one', async () => {
    const path = join(directory, 'portfolio.value')
    const data = createSampleData()
    await createVaultSession(path, 'korrektes-passwort', data)
    lockVaultSession()

    await expect(unlockVaultSession(path, 'falsches-passwort')).rejects.toThrow(
      /Falsches Passwort/
    )
    const unlocked = await unlockVaultSession(path, 'korrektes-passwort')
    expect(unlocked.data.holdings).toHaveLength(data.holdings.length)
    expect(unlocked.data.settings.currency).toBe('EUR')
  })

  it('creates a backup when saving again', async () => {
    const path = join(directory, 'portfolio.value')
    const created = await createVaultSession(path, 'korrektes-passwort', createSampleData())
    await saveVaultSession({ ...created.data, holdings: [] })

    const backup = await stat(`${path}.bak`)
    expect(backup.size).toBeGreaterThan(0)
    lockVaultSession()
    const reopened = await unlockVaultSession(path, 'korrektes-passwort')
    expect(reopened.data.holdings).toHaveLength(0)
  })

  it('re-encrypts the file when the password changes', async () => {
    const path = join(directory, 'portfolio.value')
    const created = await createVaultSession(path, 'altes-passwort', createSampleData())
    await changeVaultPassword('altes-passwort', 'neues-passwort', created.data)
    lockVaultSession()

    await expect(unlockVaultSession(path, 'altes-passwort')).rejects.toThrow(/Falsches Passwort/)
    const unlocked = await unlockVaultSession(path, 'neues-passwort')
    expect(unlocked.data.holdings).toHaveLength(created.data.holdings.length)
  })

  it('does not overwrite an existing portfolio file', async () => {
    const path = join(directory, 'portfolio.value')
    await createVaultSession(path, 'korrektes-passwort', createSampleData())
    lockVaultSession()
    await expect(createVaultSession(path, 'anderes-passwort', createSampleData())).rejects.toThrow(
      /existiert bereits/
    )
  })

  it('refuses a target that contains another file', async () => {
    const path = join(directory, 'important.value')
    const { writeFile } = await import('node:fs/promises')
    await writeFile(path, 'do not delete me', 'utf8')
    await expect(createVaultSession(path, 'korrektes-passwort', createSampleData())).rejects.toThrow(
      /andere Datei/
    )
  })
})
