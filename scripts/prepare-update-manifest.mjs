import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const tag = `v${version}`
const setupAsset = `value-${version}-setup.exe`
const manifest = {
  version,
  url: `https://github.com/ryzze-in/value/releases/download/${tag}/${setupAsset}`,
  notes: `value ${version}`,
  publishedAt: new Date().toISOString().slice(0, 10)
}

if ('update_url' in manifest) {
  throw new Error('Update manifest must not contain update_url')
}

const target = join('release', 'latest.json')
writeFileSync(target, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

const manifests = [
  target,
  join('release', 'latest.yml'),
  join('release', 'win-unpacked', 'resources', 'app-update.yml')
]

for (const file of manifests) {
  if (!existsSync(file)) continue
  const content = readFileSync(file, 'utf8')
  if (/\bupdate_url\b/i.test(content)) {
    throw new Error(`Manifest contains forbidden update_url: ${file}`)
  }
}

console.log(`Wrote ${target} without update_url`)
