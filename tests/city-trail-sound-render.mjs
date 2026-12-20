// Run: node tests/city-trail-sound-render.mjs
// Measure the existing tyre band through the real native audio graph. No GPU,
// microphone, remote service, game window or playback on this computer.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const rate=48000,seconds=2
const browser=await chromium.launch({args:['--disable-gpu']})
try{
  const context=await browser.newContext({serviceWorkers:'block'})
  await context.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(url.origin!==origin)return r.abort()
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<title>City tyre PCM audit</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(url.pathname))return r.abort()
    try{return await r.fulfill({contentType:'text/javascript',body:await readFile(root+url.pathname.slice(1))})}
    catch{return r.abort()}
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(origin)
  const results=await page.evaluate(async({rate,seconds})=>{
    const {Radio}=await import('/src/audio.js'),{trails,lineX}=await import('/src/city/trails.js')
    const audio=window.AudioContext,random=Math.random
    const cases=[
      {name:'paved'},{name:'cinder',trail:0},{name:'orchid',trail:1},{name:'siren',trail:2},
      {name:'cinder mute',trail:0,mute:true},{name:'cinder tyre level 0',trail:0,volume:0},
      {name:'cinder tyre level 50',trail:0,volume:50},{name:'cinder airborne',trail:0,fly:true},
      {name:'mix paved',full:true},{name:'mix cinder',trail:0,full:true},
      {name:'mix orchid',trail:1,full:true},{name:'mix siren',trail:2,full:true}
    ]
    const rows=[]
    let reference
    for(const mode of cases){
      const ctx=new OfflineAudioContext(1,rate*seconds,rate)
      let time=0,seed=1162225,nodes=0
      const clock=new Proxy(ctx,{get(target,key){
        if(key==='currentTime')return time
        if(key==='state')return 'running'
        const value=Reflect.get(target,key,target)
        if(typeof value!=='function')return value
        return (...args)=>{
          const o=value.apply(target,args)
          if(o instanceof AudioNode)nodes++
          return o
        }
      }})
      try{
        window.AudioContext=class {constructor(){return clock}}
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const radio=new Radio()
        radio.set(false,!mode.mute)
        // The real game only makes the graph after a user gesture. Even
        // when started muted below we use the exact same fixed graph, then
        // configure the normal SFX gate AND the saved tyre mixer gain.
        radio.unlock(true)
        if(!radio.g)throw new Error('Production tyre graph was not created')
        if(!mode.full)radio.setMix({engine:0,wind:0,boost:0,impacts:0,signals:0,horn:0,tyres:mode.volume??100})
        for(let i=0;i<120;i++){
          time=i/60
          const t=trails[mode.trail],z=t?t.z-30-time*25:12-time*25
          const p={variant:0,x:t?lineX(t,z):0,z,v:25,boost:.25,rpm:3400,gear:2,slip:0,
            brake:0,handbrake:0,loose:t?1:0,prototype:0,airborne:mode.fly&&time>.8,airY:0}
          radio.tick(1/60,p,0,true)
        }
      }finally{window.AudioContext=audio;Math.random=random}
      const rendered=(await ctx.startRendering()).getChannelData(0)
      const pcm=rendered.subarray(Math.round(rate*1.35),Math.round(rate*1.95))
      if(mode.name==='mix paved')reference=pcm.slice()
      let sum=0,peak=0,delta=0
      for(let i=0;i<pcm.length;i++){
        const value=pcm[i]
        if(!Number.isFinite(value))throw new Error('Nonfinite PCM')
        sum+=value**2
        if(reference)delta+=(value-reference[i])**2
        peak=Math.max(peak,Math.abs(value))
      }
      const n=1024,hann=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(Math.PI*2*i/n))
      let total=0,weighted=0
      for(let k=5;k<73;k++){
        const w=2*Math.cos(Math.PI*2*k/n)
        let energy=0
        for(let start=0;start+n<=pcm.length;start+=n){
          let last=0,prior=0
          for(let j=0;j<n;j++){
            const value=pcm[start+j]*hann[j]+w*last-prior
            prior=last;last=value
          }
          energy+=last*last+prior*prior-w*last*prior
        }
        total+=energy;weighted+=energy*k*rate/n
      }
      rows.push({name:mode.name,nodes,peak,rms:Math.sqrt(sum/pcm.length),centroid:total>0?weighted/total:0,matchedDelta:Math.sqrt(delta/pcm.length)})
    }
    return rows
  },{rate,seconds})
  assert.deepEqual(errors,[])
  const [paved,cinder,orchid,siren,muted,off,half,air,mix,...mixedTrails]=results
  assert(results.every(r=>r.nodes===paved.nodes),'exact same number of native audio nodes')
  assert(paved.rms<1e-5&&muted.rms<1e-5&&off.rms<1e-5,'paved straight driving and SFX/tyre mute have no rumble')
  assert(air.rms<cinder.rms*.01,'tread fades rapidly after takeoff')
  assert([cinder,orchid,siren].every(r=>r.rms>.001&&r.peak<.13),'all textures are audible in the isolated tyre layer and bounded')
  assert(Math.abs(half.rms/cinder.rms-.5)<.004,'the saved tyre level still scales the texture')
  assert(orchid.centroid+180<cinder.centroid&&cinder.centroid+160<siren.centroid,'distinct rolling spectra')
  for(let i=0;i<mixedTrails.length;i++){
    const row=mixedTrails[i],dry=[cinder,orchid,siren][i]
    assert(row.peak<.5&&row.rms>mix.rms*.9,'default rolling mix remains well below clipping')
    assert(Math.abs(row.matchedDelta-dry.rms)<.00015,'the rolling textures survive at unchanged RMS in the real motor/wind mix')
  }
  for(const row of results)console.log(JSON.stringify(row))
}finally{await browser.close()}
