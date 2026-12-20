// Seeded, platform-native Web Audio. Run with node tests/nitro-listening.mjs
// [--baseline /path/to/old/checkout] [--out /path/to/captures]. The numeric
// thresholds are regression guards for this fixture, not device loudness.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'

const {values}=parseArgs({options:{baseline:{type:'string'},out:{type:'string'},diagnose:{type:'boolean'}}})
const root=fileURLToPath(new URL('../',import.meta.url))
const output=values.out?resolve(values.out):await mkdtemp(join(tmpdir(),'highway-nitro-listening-'))
const origin='http://127.0.0.1',rate=48000,duration=4.5
const fixtures=[
  {id:'sport-city',variant:1,v:27.8,rpm:4200,rush:false},
  {id:'sport-fast',variant:0,v:75,rpm:6700,rush:false},
  {id:'adrenaline-fast',variant:2,v:75,rpm:6150,rush:true},
  {id:'sport-with-score',variant:1,v:58,rpm:6100,rush:false,music:true}
]
const windows={cruise:[.6,.9],attack:[1,1.14],held:[1.55,2.1],lift:[2.2,2.6],parked:[3.03,3.13],poweredAgain:[3.6,3.9],muted:[4.36,4.49]}
const channels=['master','boost','wind']

async function open(browser,checkout){
  const context=await browser.newContext({serviceWorkers:'block'})
  await context.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(url.origin!==origin)return r.abort()
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<title>Boost audio bench</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(url.pathname))return r.abort()
    try{return await r.fulfill({contentType:'text/javascript',body:await readFile(join(checkout,url.pathname.slice(1)))})}
    catch{return r.abort()}
  })
  const page=await context.newPage()
  await page.goto(origin)
  return {context,page}
}
async function render(page,fixture,burn){
  const encoded=await page.evaluate(async({fixture,burn,rate,duration})=>{
    const {Radio}=await import('/src/audio.js')
    const ctx=new OfflineAudioContext(3,Math.floor(rate*duration),rate)
    const splitter=ctx.createChannelMerger(3),master=ctx.createGain()
    master.connect(splitter,0,0)
    splitter.connect(ctx.destination)
    let time=0,seed=0x5eeda11
    const savedAudio=window.AudioContext,savedRandom=Math.random
    const clock=new Proxy(ctx,{get(target,key){
      if(key==='currentTime')return time
      if(key==='state')return 'running'
      if(key==='destination')return master
      const value=Reflect.get(target,key,target)
      return typeof value==='function'?value.bind(target):value
    }})
    try{
      window.AudioContext=class {constructor(){return clock}}
      Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
      const radio=new Radio()
      if(fixture.music)radio.setTrack('afterglow')
      radio.set(!!fixture.music,true)
      radio.unlock()
      if(!radio.g)throw new Error('Production audio graph failed to unlock')
      radio.g.buses.boost.connect(splitter,0,1)
      radio.g.buses.wind.connect(splitter,0,2)

      const dt=1/120
      let nitro=0,sfx=true
      for(let f=0;f<duration/dt;f++){
        time=f*dt
        const go=time<2.66||time>=3.2
        const on=burn&&go&&(time>=1&&time<2.2||time>=3.3&&time<4.02)
        nitro+=(+on-nitro)*(1-Math.exp(-dt*(fixture.rush?37:18)))
        const active=time<3.96
        if(active!==sfx){sfx=active;radio.set(sfx&&!!fixture.music,sfx)}
        radio.tick(dt,{v:fixture.v,rpm:fixture.rpm,adrenaline:fixture.rush,variant:fixture.variant,
          nitro,boost:.72,gear:4,steer:0,brake:0,landings:0},0,go)
      }
    }finally{window.AudioContext=savedAudio;Math.random=savedRandom}
    const audio=await ctx.startRendering()
    return Array.from({length:3},(_,i)=>{
      const pcm=audio.getChannelData(i)
      const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength)
      let binary=''
      for(let off=0;off<bytes.length;off+=32768)binary+=String.fromCharCode(...bytes.subarray(off,off+32768))
      return btoa(binary)
    })
  },{fixture,burn,rate,duration})
  return encoded.map(s=>{
    const b=Buffer.from(s,'base64')
    assert.equal(b.length,Math.floor(rate*duration)*4)
    return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
  })
}
function spectral(x){
  const size=1024,step=512
  const bands=[125,250,500,1000,2000,4000,8000,24000],out=new Float64Array(bands.length)
  const cos=Float64Array.from({length:size},(_,i)=>Math.cos(2*Math.PI*i/size))
  const sin=Float64Array.from({length:size},(_,i)=>Math.sin(2*Math.PI*i/size))
  for(let off=0;off+size<=x.length;off+=step){
    const re=new Float64Array(size),im=new Float64Array(size)
    for(let i=0,j=0;i<size;i++){
      re[j]=x[off+i]*(.5-.5*cos[i])
      let bit=size>>1;while(bit&&(j&bit)){j^=bit;bit>>=1}j^=bit
    }
    for(let span=2;span<=size;span*=2){
      const h=span/2
      for(let i=0;i<size;i+=span)for(let k=0;k<h;k++){
        const a=i+k,b=a+h,w=k*size/span,r=re[b]*cos[w]+im[b]*sin[w],z=im[b]*cos[w]-re[b]*sin[w]
        re[b]=re[a]-r;im[b]=im[a]-z;re[a]+=r;im[a]+=z
      }
    }
    for(let k=1,b=0;k<size/2;k++){
      while(k*rate/size>=bands[b])b++
      out[b]+=re[k]**2+im[k]**2
    }
  }
  const total=out.reduce((s,n)=>s+n,0)||1
  return {brightFraction:(out[5]+out[6]+out[7])/total,bodyFraction:(out[0]+out[1]+out[2])/total}
}
function summarize(x){
  return Object.fromEntries(Object.entries(windows).map(([k,[a,b]])=>{
    const v=x.subarray(Math.round(a*rate),Math.round(b*rate))
    let squared=0,peak=0,maxStep=0
    for(let i=0;i<v.length;i++){
      const n=v[i]
      assert(Number.isFinite(n),'Non-finite PCM')
      squared+=n*n
      peak=Math.max(peak,Math.abs(n))
      if(i)maxStep=Math.max(maxStep,Math.abs(n-v[i-1]))
    }
    return [k,{rms:Math.sqrt(squared/v.length),peak,maxStep,...spectral(v)}]
  }))
}
function wav(x){
  const b=Buffer.alloc(44+x.length*2)
  b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
  b.write('data',36);b.writeUInt32LE(b.length-44,40)
  for(let i=0;i<x.length;i++)b.writeInt16LE(Math.round(Math.min(1,Math.max(-1,x[i]))*(x[i]<0?32768:32767)),44+2*i)
  return b
}
const ratioDb=(on,off)=>20*Math.log10(Math.max(on,1e-10)/Math.max(off,1e-10))
const browser=await chromium.launch()
const runs={},plainBaseline=new Map()
try{
  await mkdir(output,{recursive:true})
  for(const [name,path] of [...(values.baseline?[['baseline',resolve(values.baseline)]]:[]),['candidate',root]]){
    const {context,page}=await open(browser,path)
    try{
      runs[name]={}
      for(const fixture of fixtures){
        const off=await render(page,fixture,false),on=await render(page,fixture,true)
        const pub=v=>Object.fromEntries(channels.map((c,i)=>[c,summarize(v[i])]))
        const a=pub(off),b=pub(on)
        const signal={fullSustainDb:ratioDb(b.master.held.rms,a.master.held.rms),
          boostBright:b.boost.held.brightFraction,boostBody:b.boost.held.bodyFraction,
          windBright:b.wind.held.brightFraction,windNoBoostBright:a.wind.held.brightFraction,
          attack:b.boost.attack.peak,boostSustain:b.boost.held.rms,parked:b.master.parked.rms,
          muted:b.master.muted.rms,restart:b.boost.poweredAgain.rms}
        runs[name][fixture.id]={fixture,on:b,off:a,signal}
        if(name==='baseline')plainBaseline.set(fixture.id,off[0])
        if(name==='candidate'&&!values.diagnose){
          assert(signal.boostSustain>.01&&signal.restart>.01,fixture.id+' boost became inaudible')
          assert(signal.parked<.002&&signal.muted<.003,fixture.id+' escaped pause or mute')
          assert(signal.fullSustainDb>.2,fixture.id+' lost drive feedback in the full effects mix')
          assert(signal.boostBright<.46&&signal.attack<.31,fixture.id+' lost its mellow timbre')
          const old=runs.baseline?.[fixture.id]
          if(old){
            assert(signal.attack<old.signal.attack*.75,fixture.id+' attack not tamed')
            assert(signal.boostBright<old.signal.boostBright*.72,fixture.id+' high jet not tamed')
            assert(signal.windBright-signal.windNoBoostBright<(old.signal.windBright-old.signal.windNoBoostBright)*.55,fixture.id+' wind brightness spike not tamed')
            const maxDiff=(x,y)=>x.reduce((d,v,i)=>Math.max(d,Math.abs(v-y[i])),0)
            // Race engine/mix without nitro is unchanged up to the pause
            // boundaries (Web Audio cancellation may differ later).
            const stop=Math.floor(2.6*rate)
            const plainDifference=maxDiff(off[0].subarray(0,stop),plainBaseline.get(fixture.id).subarray(0,stop))
            signal.plainPeakDifference=plainDifference
            assert(plainDifference<2e-6,'No-boost waveform changed by '+plainDifference)
          }
        }
        await writeFile(join(output,name+'-'+fixture.id+'-boost.wav'),wav(on[0]))
        await writeFile(join(output,name+'-'+fixture.id+'-plain.wav'),wav(off[0]))
        console.log(name,fixture.id,JSON.stringify(signal))
      }
    }finally{await context.close()}
  }
  await writeFile(join(output,'metrics.json'),JSON.stringify({rate,windows,runs},null,2))
}finally{await browser.close()}
