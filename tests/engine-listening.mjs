// Motor listening bench: node tests/engine-listening.mjs [--cars Veloce,Kaido|all]
//   [--baseline /path/to/old/checkout] [--out /path/to/results]
// Each WAV uses the production Radio.preview / powertrain / speaker bus, the
// same seeded noise and the same control sequence. No music, normalization,
// streaming, local server or microphone. 32-bit float input for measurements;
// mono 16-bit PCM export. Headless checks do not model an iPhone's speakers.
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, readFile, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'

const {values: opts}=parseArgs({options:{cars:{type:'string',default:'Veloce,Kaido,Riot,Mistral,Nocturne,Parallax'},
  out:{type:'string'},baseline:{type:'string'}}})
const root=fileURLToPath(new URL('../',import.meta.url))
const output=opts.out?resolve(opts.out):await mkdtemp(join(tmpdir(),'highway-engines-'))
const rate=48000, seconds=6
const stages={idle:[.18,.75],pull:[.85,2.1],shift:[2.1,2.32],secondPull:[2.38,3.38],lift:[3.4,3.66],cruise:[4.1,5.45],closed:[5.93,6]}
const origin='http://127.0.0.1'

// Serve only the fixture and the checkout's source via Playwright. No socket
// is opened even if the bench runs on a network-connected developer machine.
async function fixture(browser,checkout){
  const ctx=await browser.newContext({serviceWorkers:'block'})
  await ctx.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(url.origin!==origin)return r.abort()
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<button>Enable audio</button>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(url.pathname))return r.abort()
    try{return await r.fulfill({contentType:'text/javascript',body:await readFile(join(checkout,url.pathname.slice(1)))})}
    catch{return r.abort()}
  })
  await ctx.routeWebSocket(/.*/,ws=>ws.close())
  const page=await ctx.newPage()
  await page.goto(origin)
  return {ctx,page}
}

// Independent live test: the offline clock deliberately bypasses autoplay.
// Verify a real gesture resumes the graph and SFX mute closes the effects bus.
async function checkUnlock(page) {
  await page.evaluate(async()=>{
    const {Radio}=await import('/src/audio.js'), radio=new Radio()
    radio.set(false,true)
    window.benchRadio=radio
    document.querySelector('button').onclick=()=>radio.unlock()
  })
  await page.getByRole('button').click()
  await page.waitForFunction(()=>window.benchRadio.ctx?.state==='running')
  await page.evaluate(()=>{
    const r=window.benchRadio
    r.preview({variant:0,rpm:2600,boost:.6,gear:1,v:14,brake:0})
  })
  await page.waitForFunction(()=>window.benchRadio.g.engineGate.gain.value>.7&&window.benchRadio.g.effects.gain.value>.7)
  await page.evaluate(()=>window.benchRadio.set(false,false))
  await page.waitForFunction(()=>window.benchRadio.g.effects.gain.value<.001)
  await page.evaluate(async()=>{window.benchRadio.preview(null);await window.benchRadio.ctx.close();delete window.benchRadio})
}

async function render(page,name){
  const encoded=await page.evaluate(async({name,rate,seconds})=>{
    const {Radio}=await import('/src/audio.js'), {profiles}=await import('/src/physics/profiles.js')
    const variant=profiles.findIndex(p=>p.name===name)
    if(variant<0)throw new Error('Unknown vehicle: '+name)
    const {idle,redline}=profiles[variant]
    const offline=new OfflineAudioContext(1,rate*seconds,rate)
    const savedAudio=window.AudioContext,savedRandom=Math.random
    let time=0, seed=0x5eeda11
    // Supply just the game clock. Platform-native OfflineAudioContext owns
    // every node, AudioParam, buffer, wavetable, filter and the actual render.
    const clock=new Proxy(offline,{get(target,key){
      if(key==='currentTime')return time
      if(key==='state')return 'running'
      const value=Reflect.get(target,key,target)
      return typeof value==='function'?value.bind(target):value
    }})
    let radio
    try{
      window.AudioContext=class {constructor(){return clock}}
      Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
      radio=new Radio();radio.set(false,true);radio.unlock()
      if(!radio.g)throw new Error('Audio graph failed to unlock')
      const cruise=3200, peak=idle+(redline-idle)*.9, second=idle+(redline-idle)*.57
      // 60 Hz preview scheduling, with the same held cruise RPM/load for all
      // cars. Natural idle/redline vary; do not call comparisons blind ratings.
      for(let f=0;f<=330;f++){
        time=f/60
        let rpm=idle,boost=0,gear=1,shift=0,turbo=0
        if(time>=.8&&time<2.1){
          const k=(time-.8)/1.3;rpm=idle+k*(peak-idle);boost=.94;turbo=.92*k
        }else if(time>=2.1&&time<2.3){
          const k=(time-2.1)/.2;rpm=peak+k*(second-peak);boost=.78;turbo=.8-.3*k;gear=2;shift=1
        }else if(time>=2.3&&time<3.4){
          const k=(time-2.3)/1.1;rpm=second+k*(peak-second)*.85;boost=.86;turbo=.5+.4*k;gear=2
        }else if(time>=3.4&&time<4){
          const k=(time-3.4)/.6;rpm=second+(peak-second)*.85
          rpm+=(cruise-rpm)*k;boost=.04;turbo=.9*(1-k);gear=2
        }else if(time>=4){rpm=cruise;boost=.29;turbo=.19;gear=2}
        radio.preview({variant,rpm,boost,gear,shift,brake:0,v:gear===1?10:28,dynamics:{turbo}})
      }
      radio.preview(null) // real garage release; leave half a second for fades
    }finally{window.AudioContext=savedAudio;Math.random=savedRandom}
    const pcm=(await offline.startRendering()).getChannelData(0)
    const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength)
    let binary=''
    for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return btoa(binary)
  },{name,rate,seconds})
  const bytes=Buffer.from(encoded,'base64')
  assert.equal(bytes.length,rate*seconds*4)
  return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
}

const round=n=>+n.toFixed(5)
const db=energy=>10*Math.log10(Math.max(energy,1e-14))
function power(x){let sum=0;for(const sample of x)sum+=sample*sample;return sum/x.length}
function spectralBands(x){
  // Averaged Hann-periodograms on settled cruise: retain a shape signature
  // independent of loudness and of absolute oscillator phase. Bins up to Nyquist.
  const n=1024, step=n/2, edges=[0,125,250,500,1000,2000,4000,8000,24000]
  const bands=Array(edges.length-1).fill(0)
  const cos=Float64Array.from({length:n},(_,i)=>Math.cos(2*Math.PI*i/n))
  const sin=Float64Array.from({length:n},(_,i)=>Math.sin(2*Math.PI*i/n))
  const hann=Float64Array.from({length:n},(_,i)=>.5-.5*cos[i])
  for(let base=0;base+n<=x.length;base+=step){
    const re=new Float64Array(n),im=new Float64Array(n)
    for(let i=0,j=0;i<n;++i){
      re[j]=x[base+i]*hann[i]
      let bit=n>>1;while(bit&&(j&bit)){j^=bit;bit>>=1}j^=bit
    }
    for(let span=2;span<=n;span*=2){
      const half=span/2
      for(let i=0;i<n;i+=span)for(let k=0;k<half;k++){
        const a=i+k,b=a+half,l=k*n/span,rr=re[b]*cos[l]+im[b]*sin[l],ii=im[b]*cos[l]-re[b]*sin[l]
        re[b]=re[a]-rr;im[b]=im[a]-ii;re[a]+=rr;im[a]+=ii
      }
    }
    for(let k=1,b=0;k<n/2;k++){
      while(k*rate/n>=edges[b+1])b++
      bands[b]+=re[k]**2+im[k]**2
    }
  }
  const total=bands.reduce((a,b)=>a+b,0)
  return bands.map(p=>p/Math.max(1e-20,total))
}
function metrics(samples){
  const slice=([a,b])=>samples.subarray(Math.round(a*rate),Math.round(b*rate))
  let peak=0,maxStep=0
  for(let i=0;i<samples.length;i++){
    peak=Math.max(peak,Math.abs(samples[i]))
    if(i)maxStep=Math.max(maxStep,Math.abs(samples[i]-samples[i-1]))
  }
  const cruise=spectralBands(slice(stages.cruise)), rms=power(samples)
  return {peak:round(peak),rms:round(Math.sqrt(rms)),maxSampleStep:round(maxStep),
    stageRms:Object.fromEntries(Object.entries(stages).map(([k,range])=>[k,round(Math.sqrt(power(slice(range))))])),
    // Coarse band ratios, not A-weighting, LUFS or hearing-safety limits.
    cruiseHighToBodyDb:round(db(cruise[6]+cruise[7])-db(cruise[0]+cruise[1])),
    cruiseBandFraction:cruise.map(v=>+v.toPrecision(6))}
}
function wav(x){
  const size=x.length*2,b=Buffer.alloc(44+size)
  b.write('RIFF',0);b.writeUInt32LE(36+size,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
  b.write('data',36);b.writeUInt32LE(size,40)
  for(let i=0;i<x.length;i++)b.writeInt16LE(Math.round(Math.min(1,Math.max(-1,x[i]))*(x[i]<0?32768:32767)),44+2*i)
  return b
}
function distance(a,b){return .5*a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)}
const browser=await chromium.launch()
try{
  const result={rate,seconds,stages,cruiseBandEdgesHz:[0,125,250,500,1000,2000,4000,8000,24000],runs:{}}
  for(const [label,checkout] of [...(opts.baseline?[['baseline',resolve(opts.baseline)]]:[]),['candidate',root]]){
    const {ctx,page}=await fixture(browser,checkout)
    try{
      await checkUnlock(page)
      const names=opts.cars==='all'?await page.evaluate(async()=>(await import('/src/physics/profiles.js')).profiles.map(p=>p.name)):opts.cars.split(',').map(s=>s.trim())
      assert.ok(names.length&&new Set(names).size===names.length,'List distinct vehicles')
      const dir=join(output,label);await mkdir(dir,{recursive:true})
      const cars={},pairs=[]
      for(const name of names){
        const samples=await render(page,name),m=metrics(samples)
        assert.ok(m.peak>.001&&m.peak<1&&Number.isFinite(m.maxSampleStep),name+' silent, clipped or non-finite')
        assert.ok(Object.entries(m.stageRms).every(([phase,level])=>phase==='closed'?level<=.0001:level>.0001),name+' mute/dropout or garage release failed')
        assert.ok(m.maxSampleStep<.5,name+' discontinuity exceeding half full scale within one sample')
        for(const [other,previous] of Object.entries(cars))pairs.push({cars:[other,name],distance:round(distance(m.cruiseBandFraction,previous.cruiseBandFraction))})
        await writeFile(join(dir,name.replace(/[^\w-]/g,'-')+'.wav'),wav(samples))
        cars[name]=m
      }
      pairs.sort((a,b)=>a.distance-b.distance)
      assert.ok(!pairs.length||pairs[0].distance>0,'An identical cruise-band signature needs investigation')
      result.runs[label]={realClickUnlockAndMute:true,cars,closestCruisePair:pairs[0]??null}
    }finally{await ctx.close()}
  }
  if(opts.baseline){
    const a=result.runs.baseline.cars,b=result.runs.candidate.cars
    result.changes=Object.fromEntries(Object.keys(b).map(k=>[k,{
      shapeDistance:round(distance(a[k].cruiseBandFraction,b[k].cruiseBandFraction)),
      cruiseRmsDeltaDb:round(20*Math.log10(b[k].stageRms.cruise/a[k].stageRms.cruise))}]))
  }
  await writeFile(join(output,'metrics.json'),JSON.stringify(result,null,2)+'\n')
  for(const [label,run] of Object.entries(result.runs)){
    console.log(label,Object.keys(run.cars).length+' cars','peak',Math.max(...Object.values(run.cars).map(c=>c.peak)),'closest cruise pair',run.closestCruisePair)
  }
  console.log('Listening WAVs and metrics:',output)
}finally{await browser.close()}
