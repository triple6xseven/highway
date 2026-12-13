import { createHash } from 'node:crypto'
import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
await copyFile(new URL('../LICENSE', import.meta.url), join(dist, 'license.txt'))
const entries = await readdir(dist, { recursive: true, withFileTypes: true })
const files = entries.filter(entry => entry.isFile())
  .map(entry => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter(name => name !== 'sw.js')
  .sort()
if (!files.includes('index.html')) throw new Error('Missing built index.html')

// Hash bytes, not timestamps. Encode the paths relative to the deployed scope.
const assets = []
for (const name of files) {
  const hash = createHash('sha256').update(await readFile(join(dist, name))).digest('base64')
  assets.push([name.split('/').map(encodeURIComponent).join('/'), 'sha256-' + hash])
}
const manifest = JSON.stringify(assets)
const version = createHash('sha256').update(worker).update(manifest).digest('hex').slice(0, 20)
await writeFile(join(dist, 'sw.js'),
  `const VERSION = "${version}"\nconst ASSETS = ${manifest}\n${worker}`)
console.log(`Offline bundle ${version} includes ${assets.length} files`)
