import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {copyFile,mkdir,mkdtemp,readFile,rm,stat,symlink,utimes,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'

const run=promisify(execFile)
const root=new URL('../',import.meta.url)

test('offline validation is read-only and includes late-loaded output at any depth',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'highway-offline-artifact-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const dist=join(dir,'dist')
  await mkdir(join(dist,'assets/extra'),{recursive:true})
  await mkdir(join(dir,'scripts'))
  for(const name of ['LICENSE','scripts/offline.mjs','scripts/worker.js','scripts/worker-legacy.js'])
    await copyFile(new URL(name,root),join(dir,name))
  const offline=(...args)=>run(process.execPath,[join(dir,'scripts/offline.mjs'),...args])
  const content='export default "City scene"\n'
  const lazy=join(dist,'assets/extra/City scene #1.js')
  const excess=join(dist,'assets/extra/stray.js')
  const sw=join(dist,'sw.js')
  const legal=join(dist,'license.txt')
  await writeFile(join(dist,'index.html'),'<!doctype html><title>Fixture</title>')
  await writeFile(lazy,content)
  await offline()
  const original=await readFile(sw,'utf8')
  assert.match(original,/assets\/extra\/City%20scene%20%231\.js/)
  assert.match((await offline('--check')).stdout,/Verified offline bundle [a-f0-9]{20}: 3 files/)

  // Filesystems and build times differ; byte-identical assets are one build.
  const old=946684800
  await utimes(lazy,old,old)
  await utimes(sw,old,old)
  await offline('--check')
  assert.equal((await stat(sw)).mtimeMs,old*1000)
  await offline()
  assert.equal(await readFile(sw,'utf8'),original)

  for(const change of [
    async()=>writeFile(lazy,content.replace('City','Hills')),
    async()=>rm(lazy),
    async()=>writeFile(excess,'export default 0')
  ]){
    await change()
    await assert.rejects(offline('--check'),/Offline release mismatch/)
    assert.equal(await readFile(sw,'utf8'),original,'Check must not bless incorrect bytes')
    await writeFile(lazy,content)
    await rm(excess,{force:true})
  }
  for(const name of ['.git','.github']){
    const blocked=join(dist,'assets/extra',name)
    await mkdir(blocked)
    await writeFile(join(blocked,'ghost.js'),'export default 0')
    await assert.rejects(offline(),/Offline asset is excluded from GitHub Pages/)
    await assert.rejects(offline('--check'),/Offline asset is excluded from GitHub Pages/)
    assert.equal(await readFile(sw,'utf8'),original,'Do not replace a good manifest with undeployable files')
    await rm(blocked,{recursive:true})
  }
  if(process.platform!=='win32'){
    // Validate before copying LICENSE, not after following an output symlink.
    const outside=join(dir,'target.txt')
    await writeFile(outside,'original bytes')
    await rm(legal)
    await symlink(outside,legal)
    await assert.rejects(offline(),/not symbolic links/)
    assert.equal(await readFile(outside,'utf8'),'original bytes')
    await rm(legal)
    await copyFile(join(dir,'LICENSE'),legal)
  }
  await writeFile(legal,'not LICENSE')
  await assert.rejects(offline('--check'),/Built license\.txt differs from LICENSE/)
  assert.equal(await readFile(legal,'utf8'),'not LICENSE')
  await copyFile(join(dir,'LICENSE'),legal)
  await offline('--check')
  await writeFile(sw,original.replace('const VERSION','const STALE'))
  await assert.rejects(offline('--check'),/Offline release mismatch/)
})
