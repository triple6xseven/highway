// Render all three complete ORIGINAL 48-bar scores using the production
// WebAudio graph. OfflineAudioContext never writes to a sound device.
// No external streams, music samples, or remotely fetched audio.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const rate=32000
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']})
try{
  const c=await browser.newContext({serviceWorkers:'block'}),page=await c.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const blocked=[]
  await c.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname
    if(url.origin!==origin){blocked.push(url.href);return r.abort()}
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<title>Original Night Circuit score test</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(path))return r.abort()
    return r.fulfill({contentType:'text/javascript',body:await readFile(root+path.slice(1))})
  })
  await page.goto(origin)
  const rows=await page.evaluate(async({rate})=>{
    const {Radio}=await import('/src/audio.js')
    const {nightCircuitTrackIds,nightCircuitStepLength,nightCircuitLoopSteps}=await import('/src/night-circuit-score.js')
    const Original=window.AudioContext,random=Math.random
    const rows=[]
    try{
      for(const id of nightCircuitTrackIds){
        const seconds=nightCircuitLoopSteps*nightCircuitStepLength[id]
        const ctx=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate)
        let now=0,nodes=0,seed=113
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
        const proxy=new Proxy(ctx,{get(target,key){
          if(key==='currentTime')return now
          if(key==='state')return 'running'
          const value=Reflect.get(target,key,target)
          if(typeof value==='function'){
            if(String(key).startsWith('create'))return (...args)=>{nodes++;return value.apply(target,args)}
            return value.bind(target)
          }
          return value
        }})
        window.AudioContext=class{constructor(){return proxy}}
        const r=new Radio();r.setTrack(id);r.set(true,false);r.setMenuMusic(true);r.unlock()
        const initialNodes=nodes
        for(now=0;now<seconds-.32;now+=.125)r.sequence(now,.35,.4,0,0,.32)
        const buf=await ctx.startRendering(),l=buf.getChannelData(0),rr=buf.getChannelData(1)
        let peak=0,sum=0,clipped=0,bad=0,cross=0,ll=0,rrs=0,low=0,lowSq=0,hash=2166136261
        const parts=new Array(6).fill(0),partCounts=new Array(6).fill(0)
        const a=1-Math.exp(-2*Math.PI*180/rate)
        for(let i=0;i<l.length;i++){
          const L=l[i],R=rr[i],m=(L+R)*.5
          if(!Number.isFinite(L)||!Number.isFinite(R)){bad++;continue}
          peak=Math.max(peak,Math.abs(L),Math.abs(R))
          const sq=(L*L+R*R)*.5
          sum+=sq;ll+=L*L;rrs+=R*R;cross+=L*R
          if(Math.abs(L)>=.999||Math.abs(R)>=.999)clipped++
          low+=(m-low)*a;lowSq+=low*low
          const section=Math.min(5,Math.floor(i/(l.length/6)))
          parts[section]+=sq;partCounts[section]++
          if(i%16===0)hash=Math.imul(hash^(Math.round(L*32767)&65535),16777619)>>>0
        }
        rows.push({id,seconds,initialNodes,nodes,peak,rms:Math.sqrt(sum/l.length),clipped,bad,
          stereoCorrelation:cross/Math.sqrt(ll*rrs),bassRms:Math.sqrt(lowSq/l.length),
          segmentRms:parts.map((n,i)=>Math.sqrt(n/partCounts[i])),hash})
      }
    }finally{window.AudioContext=Original;Math.random=random}
    return rows
  },{rate})
  for(const row of rows){
    console.log(JSON.stringify(row))
    assert.equal(row.initialNodes,row.nodes,'No extra sound nodes during the complete score')
    assert(row.peak>.035&&row.peak<.97)
    assert(row.rms>.008)
    assert(row.bassRms>.004)
    assert.equal(row.clipped,0)
    assert.equal(row.bad,0)
    assert(row.stereoCorrelation<.99999)
    assert(Math.max(...row.segmentRms)/Math.min(...row.segmentRms)>1.08)
  }
  assert.equal(new Set(rows.map(r=>r.hash)).size,rows.length)
  assert.equal(new Set(rows.map(r=>r.initialNodes)).size,1)
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[])
}finally{await browser.close()}
