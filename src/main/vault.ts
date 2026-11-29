import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
  timingSafeEqual
} from 'node:crypto'
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { z } from 'zod'
import { parseAppData } from '../shared/schema'
import type { AppData, VaultSessionInfo } from '../shared/types'

const FORMAT = 'value-portfolio'
const ENVELOPE_VERSION = 1
const AAD = Buffer.from('value-portfolio:v1', 'utf8')
const SALT_BYTES = 16
const IV_BYTES = 12
const KEY_BYTES = 32
const DEFAULT_KDF = {
  name: 'scrypt' as const,
  n: 32768,
  r: 8,
  p: 1
}

interface KdfParams {
  name: 'scrypt'
  n: number
  r: number
  p: number
}

interface OpenedVault {
  data: AppData
  key: Buffer
  salt: Buffer
  kdf: KdfParams
}

interface VaultSession extends OpenedVault {
  path: string
}

let session: VaultSession | null = null
let writeQueue: Promise<unknown> = Promise.resolve()

function enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(operation, operation)
  writeQueue = next.then(
    () => undefined,
    () => undefined
  )
  return next
}

const EnvelopeSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(ENVELOPE_VERSION),
  kdf: z.object({
    name: z.literal('scrypt'),
    n: z.number().int().min(16384).max(262144),
    r: z.number().int().min(1).max(16),
    p: z.number().int().min(1).max(8),
    salt: z.string().min(1)
  }),
  cipher: z.object({
    name: z.literal('aes-256-gcm'),
    iv: z.string().min(1),
    tag: z.string().min(1)
  }),
  payload: z.string().min(1)
})

function deriveKey(password: string, salt: Buffer, kdf: KdfParams): Buffer {
  const maxmem = Math.max(64 * 1024 * 1024, 256 * kdf.n * kdf.r)
  return scryptSync(password.normalize('NFC'), salt, KEY_BYTES, {
    N: kdf.n,
    r: kdf.r,
    p: kdf.p,
    maxmem
  })
}

function encryptPayload(
  data: AppData,
  key: Buffer,
  salt: Buffer,
  kdf: KdfParams
): string {
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8')
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(AAD)
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return JSON.stringify(
    {
      format: FORMAT,
      version: ENVELOPE_VERSION,
      kdf: { ...kdf, salt: salt.toString('base64') },
      cipher: {
        name: 'aes-256-gcm',
        iv: iv.toString('base64'),
        tag: tag.toString('base64')
      },
      payload: ciphertext.toString('base64')
    },
    null,
    2
  )
}

function decryptPayload(text: string, password: string): OpenedVault {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist kein gültiges value-Portfolio (ungültiges JSON).')
  }
  const parsed = EnvelopeSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error('Die Datei ist kein gültiges value-Portfolio oder verwendet eine neuere Version.')
  }
  const envelope = parsed.data
  const salt = Buffer.from(envelope.kdf.salt, 'base64')
  const iv = Buffer.from(envelope.cipher.iv, 'base64')
  const tag = Buffer.from(envelope.cipher.tag, 'base64')
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || tag.length !== 16) {
    throw new Error('Die Datei ist beschädigt (ungültige Kopfwerte).')
  }
  const kdf: KdfParams = {
    name: 'scrypt',
    n: envelope.kdf.n,
    r: envelope.kdf.r,
    p: envelope.kdf.p
  }
  const key = deriveKey(password, salt, kdf)
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAAD(AAD)
    decipher.setAuthTag(tag)
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.payload, 'base64')),
      decipher.final()
    ])
    const data = parseAppData(JSON.parse(plaintext.toString('utf8')))
    return { data, key, salt, kdf }
  } catch {
    key.fill(0)
    throw new Error('Falsches Passwort oder beschädigte Datei.')
  }
}

export function ensureVaultExtension(path: string): string {
  const trimmed = path.trim()
  if (!trimmed) throw new Error('Kein Dateipfad angegeben.')
  return extname(trimmed).toLowerCase() === '.value' ? trimmed : `${trimmed}.value`
}

async function writeAtomic(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temporary = join(
    dirname(path),
    `.${basename(path)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  )
  try {
    await writeFile(temporary, content, { encoding: 'utf8', mode: 0o600 })
    try {
      await rename(temporary, path)
    } catch {
      await rm(path, { force: true })
      await rename(temporary, path)
    }
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined)
  }
}

async function backupExisting(path: string): Promise<void> {
  try {
    await copyFile(path, `${path}.bak`)
  } catch {
    // No previous file, or backup not possible – saving must still proceed.
  }
}

async function writeVault(path: string, data: AppData, opened: OpenedVault): Promise<void> {
  const validData = parseAppData(data)
  const content = encryptPayload(validData, opened.key, opened.salt, opened.kdf)
  await backupExisting(path)
  await writeAtomic(path, content)
}

export async function createVaultSession(
  path: string,
  password: string,
  data: AppData
): Promise<VaultSessionInfo> {
  if (password.length < 8) throw new Error('Das Passwort muss mindestens 8 Zeichen lang sein.')
  const target = ensureVaultExtension(path)
  let exists = false
  try {
    const info = await stat(target)
    if (info.isDirectory()) throw new Error('Der Zielpfad ist ein Verzeichnis.')
    exists = true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  if (exists) {
    const existing = await readFile(target, 'utf8').catch(() => '')
    if (/"format"\s*:\s*"value-portfolio"/.test(existing)) {
      throw new Error(
        'Diese Portfolio-Datei existiert bereits. Bitte über „Datei öffnen“ entsperren oder einen anderen Namen wählen.'
      )
    }
    if (existing.trim().length > 0) {
      throw new Error('Am Zielort liegt bereits eine andere Datei. Bitte einen neuen Namen wählen.')
    }
  }

  const salt = randomBytes(SALT_BYTES)
  const key = deriveKey(password, salt, DEFAULT_KDF)
  const opened: OpenedVault = { data: parseAppData(data), key, salt, kdf: DEFAULT_KDF }
  await enqueueWrite(() => writeVault(target, data, opened))
  session = { ...opened, path: target }
  return { path: target, data: session.data }
}

export async function unlockVaultSession(
  path: string,
  password: string
): Promise<VaultSessionInfo> {
  let target = path.trim()
  try {
    await stat(target)
  } catch {
    target = ensureVaultExtension(target)
  }
  let text: string
  try {
    text = await readFile(target, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('Die Portfoliodatei wurde nicht gefunden. Wurde sie verschoben oder gelöscht?')
    }
    throw error
  }
  const opened = decryptPayload(text, password)
  session = { ...opened, path: target }
  return { path: target, data: opened.data }
}

export function getSessionInfo(): VaultSessionInfo | null {
  if (!session) return null
  return { path: session.path, data: session.data }
}

export async function saveVaultSession(data: AppData): Promise<{ savedAt: string }> {
  if (!session) throw new Error('Das Portfolio ist gesperrt. Bitte zuerst entsperren.')
  const validData = parseAppData(data)
  const updated: AppData = { ...validData, updatedAt: new Date().toISOString() }
  await enqueueWrite(async () => {
    const current = session
    if (!current) throw new Error('Das Portfolio ist gesperrt. Bitte zuerst entsperren.')
    await writeVault(current.path, updated, current)
    current.data = updated
  })
  return { savedAt: updated.updatedAt }
}

export async function changeVaultPassword(
  currentPassword: string,
  newPassword: string,
  data: AppData
): Promise<void> {
  if (!session) throw new Error('Das Portfolio ist gesperrt. Bitte zuerst entsperren.')
  if (newPassword.length < 8) throw new Error('Das neue Passwort muss mindestens 8 Zeichen lang sein.')
  const currentKey = deriveKey(currentPassword, session.salt, session.kdf)
  const matches =
    currentKey.length === session.key.length && timingSafeEqual(currentKey, session.key)
  currentKey.fill(0)
  if (!matches) throw new Error('Das aktuelle Passwort ist nicht korrekt.')

  const salt = randomBytes(SALT_BYTES)
  const key = deriveKey(newPassword, salt, DEFAULT_KDF)
  const previousPath = session.path
  const next: OpenedVault = { data: parseAppData(data), key, salt, kdf: DEFAULT_KDF }
  await enqueueWrite(async () => {
    const current = session
    if (!current) throw new Error('Das Portfolio ist gesperrt. Bitte zuerst entsperren.')
    await writeVault(previousPath, data, next)
    current.key.fill(0)
    session = { ...next, path: current.path }
  })
}

export function lockVaultSession(): void {
  if (!session) return
  session.key.fill(0)
  session = null
}
