// Fixed 512x512 production texture. Core bake tasks only, not time-to-play or iPhone FPS.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=process.cwd(), fixture=resolve(root,'src/__old_grain__.js')
const old=execFileSync('git',['show','3c78c218:src/surface.js'],{encoding:'utf8'})
const oldBake=old.slice(old.indexOf('function asphalt()'),old.indexOf('const common='))
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'old-grain',enforce:'pre',resolveId(id){if(id==='/src/__old_grain__.js')return fixture},
    load(id){if(id===fixture)return "import * as T from 'three'; export "+oldBake}}]})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:896,height:414}}),cdp=await page.context().newCDPSession(page)
  await page.route(url+'grain',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  // Alternate which variant runs first in isolated, freshly navigated documents.
  const evidence=[]
  for(const rate of [1,4]) {
    const rows=[]
    for(let i=0;i<7;i++)for(const type of i%2?['after','before']:['before','after']){
      await page.goto(url+'grain');await cdp.send('Emulation.setCPUThrottlingRate',{rate})
      const sample=await page.evaluate(async type=>{
        const m=await import(type==='after'?'/src/asphalt.js':'/src/__old_grain__.js')
        let start=performance.now(),last=start,max=0,cpu=0,turns=1
        function boundary(){const d=performance.now()-last;max=Math.max(max,d);cpu+=d}
        async function pause(){boundary();await scheduler.yield();turns++;last=performance.now()}
        const tex=type==='before'?m.asphalt():await m.prepareAsphalt(pause)
        boundary();const elapsed=performance.now()-start
        const at=performance.now(),split=type==='before'?m.asphalt():await m.prepareAsphalt(()=>{throw Error('repeated bake')})
        const splitMs=performance.now()-at
        const pixels=tex.image.data
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),b=>b.toString(16).padStart(2,'0')).join('')
        return {hash,max,cpu,turns,elapsed,splitMs,shared:split.image.data===pixels}
      },type)
      assert.equal(sample.hash,'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
      assert.equal(sample.shared,type==='after');assert.equal(sample.turns>1,type==='after')
      rows.push({i,type,...sample})
    }
    const summary={}
    for(const type of ['before','after']){
      const r=rows.filter(x=>x.type===type)
      summary[type]=Object.fromEntries(['max','cpu','elapsed','turns','splitMs'].map(k=>[k,r.map(x=>x[k]).sort((a,b)=>a-b)[r.length>>1]]))
    }
    evidence.push({rate,summary,rows})
  }
  console.log(JSON.stringify(evidence))
}finally{await browser?.close();await server.close()}
