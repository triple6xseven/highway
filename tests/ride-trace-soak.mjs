// Accelerated, isolated recorder lifetime test, not a game or device FPS benchmark.
// Each capture covers up to one simulated hour. The mock inbox never receives traffic.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {limit,maxSpikes,maxWindows} from '../diagnostics/format.js'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
try{
  const page=await browser.newPage({viewport:{width:896,height:414}})
  const origin='http://127.0.0.1:9297'
  const modules=new Set(['src/ride-log.js','src/ride-trace.js','src/ride-stages.js','diagnostics/format.js','diagnostics/device.js'])
  const ids=['serverRide','serverRecord','serverRecordLabel','serverRideStatus','serverRideSize','serverDiscard','rideLogToggle','rideLogCopy','rideLogStatus','canvas']
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname.slice(1)
    if(url.origin===origin&&path==='')return r.fulfill({contentType:'text/html',body:
      ids.map(id=>'<button id="'+id+'"></button>').join('')+'<input type="checkbox" id="serverGpuProbes">'})
    if(url.origin===origin&&modules.has(path))return r.fulfill({contentType:'text/javascript',
      body:await readFile(new URL('../'+path,import.meta.url))})
    throw Error('Unexpected request in isolated recorder soak')
  })
  await page.goto(origin)
  await page.evaluate(async()=>{
    const {installRideLog}=await import('/src/ride-log.js')
    const {RideTrace}=await import('/src/ride-trace.js')
    const el=id=>document.getElementById(id)
    const realNow=performance.now.bind(performance)
    let clock=1000,fences=0,deletes=0,polls=0,frames=0
    Object.defineProperty(performance,'now',{value:()=>clock,configurable:true})
    globalThis.__RIDE_BUILD__='abcd1234'
    const mockGL={isContextLost:()=>false,SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:-1,
      fenceSync(){fences++;return {}},clientWaitSync(){polls++;return 1},deleteSync(){deletes++}}
    const world={renderer:{getContext:()=>mockGL,info:{render:{calls:75,triangles:28000}}},
      target:30,load:1,passBuilt:0}
    const game={city:true,player:{v:20,x:1000,z:1000},handling:'classic'}
    const snap={state:['drive','Glassline'],details:[0,'chase'],audio:{},transport:{sent:0,skipped:0},
      extra:{report:{graphicsPreset:'auto',resolution:[896,414]},g:game,settings:{graphics:{target:'auto'}},area:()=>'Glassline',slide:()=>false}}
    const sample=RideTrace.prototype.sample
    let peakRows=0,peakBytes=0,peakSpikes=0
    RideTrace.prototype.sample=function(now){
      const full=sample.call(this,now)
      peakRows=Math.max(peakRows,this.rows.length);peakBytes=Math.max(peakBytes,this.bytes)
      peakSpikes=Math.max(peakSpikes,this.spikes.length)
      return full
    }
    const frame=installRideLog(el('rideLogToggle'),el('rideLogCopy'),el('rideLogStatus'),()=>snap,()=>{})
    globalThis.soak={
      start(deep){peakRows=peakSpikes=peakBytes=0;el('serverGpuProbes').checked=deep;el('serverRecord').click()},
      advance(seconds){
        const end=clock+seconds*1000,start=realNow()
        while(clock<end){
          const stamp=clock,t=frame.timing
          t?.begin(stamp);frame(stamp);t?.mark(0);t?.mark(1)
          clock+=1;frame(stamp,1,undefined,undefined,undefined,4);t?.mark(2);t?.mark(3);t?.mark(4);t?.mark(5);t?.mark(6)
          clock+=2;t?.mark(7);frame(stamp,0,2,game,world);t?.mark(8);t?.mark(9)
          if(frame.active)frame.hud(stamp,0,world,2,game)
          t?.mark(10);t?.end(1);clock=stamp+(++frames%30===0?62:33)
        }
        return {wallMs:Math.round((realNow()-start)*10)/10,stage:el('serverRecord').getAttribute('data-stage'),
          peakRows,peakBytes,peakSpikes,fences,polls,deletes,frames}
      },
      stop(){el('serverRecord').click()},
      discard(){el('serverDiscard').click()},
      ready(){return el('serverRecord').getAttribute('data-stage')}
    }
  })
  const cdp=await page.context().newCDPSession(page)
  const heap=async()=>{
    await cdp.send('HeapProfiler.collectGarbage')
    return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize/1024)
  }
  const result=[]
  for(let i=0;i<3;i++){
    const deep=i===1
    await page.evaluate(deep=>soak.start(deep),deep)
    const begin=await page.evaluate(()=>soak.advance(0)),sample=[]
    const manual=i===0
    for(const seconds of (manual?[60,840]:[60,840,840,840,840])){
      const stage=await page.evaluate(s=>soak.advance(s),seconds)
      sample.push({...stage,heapKiB:await heap()})
    }
    assert.equal(await page.evaluate(()=>soak.ready()),manual?'recording':'ready','Manual Stop vs auto-stop at the byte cap')
    if(manual)await page.evaluate(()=>soak.stop())
    assert.equal(await page.evaluate(()=>soak.ready()),'ready')
    const end=await page.evaluate(()=>soak.advance(300))
    const afterStopKiB=await heap()
    assert.equal(end.fences,sample.at(-1).fences)
    assert.equal(end.polls,sample.at(-1).polls)
    assert.equal(end.deletes,end.fences,'Stop releases the single pending fence')
    assert.equal(end.fences>begin.fences,deep)
    assert(end.peakRows<=maxWindows&&end.peakSpikes<=maxSpikes&&end.peakBytes<limit)
    await page.evaluate(()=>soak.discard())
    assert.equal(await page.evaluate(()=>soak.ready()),'idle')
    result.push({deep,manual,sample,afterStopKiB,afterDiscardKiB:await heap(),afterStopWallMs:end.wallMs,
      frames:end.frames-begin.frames})
  }
  // Release returns to a stable floor across captures: allow browser bookkeeping/compilation noise.
  assert(Math.max(...result.map(x=>x.afterDiscardKiB))-Math.min(...result.map(x=>x.afterDiscardKiB))<512)
  console.log(JSON.stringify(result))
}finally{await browser.close()}
