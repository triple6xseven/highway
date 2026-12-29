import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../',import.meta.url))
const out=process.argv[2];assert(out&&!existsSync(out)&&process.argv.length===3,'new output path required')
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'')
const bundle=await build({configFile:false,root,logLevel:'error',build:{write:false,minify:false,target:'es2022',
  lib:{entry:here+'original-probes.mjs',name:'HighwayLegacyProbe',formats:['iife']}}})
const js=(Array.isArray(bundle)?bundle[0]:bundle).output.find(x=>x.type==='chunk').code
const executable=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium',chromium.executablePath()].find(p=>p&&existsSync(p));assert(executable,'Google Chrome required')
const browser=await chromium.launch({executablePath:executable,headless:true,args:['--disable-dev-shm-usage']})
const sha=x=>createHash('sha256').update(x).digest('hex')
try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort())
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addScriptTag({content:js})
  const src=await page.evaluate(()=>HighwayLegacyProbe.capture());assert.deepEqual(errors,[])
  const atlas=Buffer.from(src.atlas);delete src.atlas
  assert.equal(atlas.length,512*384);assert(atlas.some(x=>x===255)&&atlas.some(x=>x===0)&&atlas.some(x=>x>0&&x<255),'actual source alpha')
  assert.equal(sha(src.sourceV),'8dc2251c2441fffe33fbce60c5acadc781e9781ea4683ecc896762b16bf6a933')
  assert.equal(sha(src.sourceF),'71aa28623f545418fbcd5225339d2ac7813330a6e353dbea90b58c4bdb47b31a')
  assert.equal(src.threeRevision,'187');assert.equal(Object.keys(src.coverage).length,32);assert.equal(src.mixes.length,40)
  const manifest={schema:1,sourceTree:'bdbde5d7dbbece7035d350a02891de8e59e17daf',atlasWidth:512,atlasHeight:384,alphaSHA256:sha(atlas),
    atlasAlphaBytes:atlas.length,sourceVertexSHA256:sha(src.sourceV),sourceFragmentSHA256:sha(src.sourceF),alphabet:src.alphabet}
  mkdirSync(out);writeFileSync(join(out,'plate-alpha.bin'),atlas);writeFileSync(join(out,'plate-manifest.json'),JSON.stringify(manifest)+'\n')
  writeFileSync(join(out,'probes.json'),JSON.stringify({...src,...manifest})+'\n')
  console.log('LEGACY_FLEET_SOURCE_CAPTURE_PASS',JSON.stringify({cars:32,cases:src.cases.length,plates:src.plates.length,mixedTriangles:src.mixes.length,atlasAlphaBytes:atlas.length,atlasHash:manifest.alphaSHA256}))
}finally{await browser.close()}
