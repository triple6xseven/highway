import { createHash } from 'node:crypto'
import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const check = args.length === 1 && args[0] === '--check'
if (args.length && !check) throw new Error('Usage: node scripts/offline.mjs [--check]')
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const legacy = await readFile(new URL('./worker-legacy.js', import.meta.url), 'utf8')
const worker = 'const LEGACY_WORKER = ' + JSON.stringify(legacy) + '\n' +
  await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const license = new URL('../LICENSE', import.meta.url)
const legal = join(dist, 'license.txt')
const entries = await readdir(dist, { recursive: true, withFileTypes: true })
const relativeName = entry => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/')
if (entries.some(entry => entry.isSymbolicLink())) throw new Error('Offline release must contain regular files, not symbolic links')
// upload-pages-artifact v3 excludes these names at any directory depth.
// Never claim files that can pass a local check but cannot reach Pages.
const excluded = entries.find(entry => relativeName(entry).split('/').some(part => part === '.git' || part === '.github'))
if (excluded) throw new Error('Offline asset is excluded from GitHub Pages: ' + relativeName(excluded))
if (entries.some(entry => !entry.isFile() && !entry.isDirectory())) throw new Error('Offline release must contain regular files and directories')
const files = entries.filter(entry => entry.isFile()).map(relativeName).filter(name => name !== 'sw.js')
if (check) {
  if (!(await readFile(license)).equals(await readFile(legal))) throw new Error('Built license.txt differs from LICENSE')
} else {
  await copyFile(license, legal)
  if (!files.includes('license.txt')) files.push('license.txt')
}
files.sort()
if (!files.includes('index.html')) throw new Error('Missing built index.html')

// Hash bytes, not timestamps. Encode the paths relative to the deployed scope.
const assets = []
for (const name of files) {
  const hash = createHash('sha256').update(await readFile(join(dist, name))).digest('base64')
  assets.push([name.split('/').map(encodeURIComponent).join('/'), 'sha256-' + hash])
}
const manifest = JSON.stringify(assets)
const version = createHash('sha256').update(worker).update(manifest).digest('hex').slice(0, 20)
const sw = join(dist, 'sw.js')
const output = `const VERSION = "${version}"\nconst ASSETS = ${manifest}\n${worker}`
if (check) {
  // Do not regenerate here: CI is verifying the exact directory it will
  // upload, not authorizing new or changed bytes after the browser gates.
  if (await readFile(sw, 'utf8') !== output) throw new Error('Offline release mismatch: dist/sw.js does not describe the packaged assets and Worker')
  console.log(`Verified offline bundle ${version}: ${assets.length} files`)
} else {
  await writeFile(sw, output)
  console.log(`Offline bundle ${version} includes ${assets.length} files`)
}
