import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const out=process.argv[2];assert(out&&!existsSync(out)&&process.argv.length===3,'new oracle path required')
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'')
const bundle=await build({configFile:false,root,logLevel:'error',build:{write:false,minify:false,
  target:'es2022',lib:{entry:here+'original-browser.mjs',name:'HighwayHaloProbe',formats:['iife']}}})
const js=(Array.isArray(bundle)?bundle[0]:bundle).output.find(x=>x.type==='chunk').code
const executable=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',chromium.executablePath()].find(p=>p&&existsSync(p));assert(executable,'Google Chrome or Chromium required')
const browser=await chromium.launch({executablePath:executable,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage();await page.route('**/*',route=>route.abort())
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:js});const oracle=await page.evaluate(()=>HighwayHaloProbe.capture())
  assert.deepEqual(errors,[]);assert.equal(oracle.threeRevision,'187');assert.equal(oracle.cases.length,128)
  const samples=oracle.cases.reduce((v,r)=>v+r.samples.length,0)
  writeFileSync(out,JSON.stringify(oracle)+'\n',{flag:'wx'})
  console.log('FLEET_HALO_WEBGL2_PASS',JSON.stringify({driver:oracle.renderer,cars:32,cases:128,samples}))
}finally{await browser.close()}
