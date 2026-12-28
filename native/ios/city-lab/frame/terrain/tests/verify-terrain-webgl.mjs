// Source-only local browser verifier; no live game, login, network to sites,
// graphics asset download or external servers. Use exact installed tools.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:http'
import {mkdtemp,readFile,writeFile,rm,cp,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'))
const {chromium}=await import(pathToFileURL(join(modules,'playwright/index.mjs')).href)
const dir=await mkdtemp(join(tmpdir(),'city-terrain-webgl-'))
let server,browser
try {
  execFileSync(process.execPath,[join(here,'source-terrain.mjs'),'--check',join(dir,'oracle.json')],{env:{...process.env,HIGHWAY_NODE_MODULES:modules,HIGHWAY_TERRAIN_WEBGL_SOURCE:dir},stdio:'inherit'})
  for(const folder of ['fixtures'])await cp(join(here,'..',folder),join(dir,folder),{recursive:true})
  await cp(join(here,'webgl-render-source.mjs'),join(dir,'witness.mjs'))
  await writeFile(join(dir,'index.html'),`<!doctype html><meta charset=utf-8><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type=module>import {witness} from '/witness.mjs';window.receipt=witness()</script>`)
  server=createServer(async(req,res)=>{
    try{
      const path=resolve(dir,'.'+(req.url==='/'?'/index.html':new URL(req.url,'http://localhost').pathname))
      assert(path.startsWith(dir+'/'));const bytes=await readFile(path)
      res.setHeader('content-type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.glsl':'text/plain'})[extname(path)]??'application/octet-stream');res.end(bytes)
    }catch{res.statusCode=404;res.end()}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[],outside=[]
  const origin='http://127.0.0.1:'+server.address().port
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin===origin)return route.continue();outside.push(route.request().url());return route.abort()})
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(origin)
  await page.waitForFunction(()=>window.receipt!==undefined,undefined,{timeout:15000})
  const receipt=await page.evaluate(()=>window.receipt)
  assert.deepEqual(errors.filter(e=>!e.includes('404')),[],'source WebGL shader/runtime errors')
  assert.deepEqual(outside,[],'no external source or audio requests')
  console.log('CITY_TERRAIN_WEBGL_PASS',JSON.stringify(receipt))
} finally {if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
