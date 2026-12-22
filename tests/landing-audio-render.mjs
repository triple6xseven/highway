// Render actual Radio.tick through Chromium's native OfflineAudioContext.
// To compare against a previous checkout, pass its src/audio.js as BASE_AUDIO.
// WAVE_OUT optionally writes the unnormalised matched hard-landing A/B.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const rate=48000,seconds=1.6,baseline=process.env.BASE_AUDIO
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']})
try{
  const c=await browser.newContext({serviceWorkers:'block'}),page=await c.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await c.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname
    if(url.origin!==origin)return r.abort()
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<title>Landing PCM test</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(path))return r.abort()
    return r.fulfill({contentType:'text/javascript',body:await readFile(path==='/src/parent-audio.js'?baseline:root+path.slice(1))})
  })
  await page.goto(origin)
  const rows=await page.evaluate(async({rate,seconds,baseline,output})=>{
    const rows=[],trigger=.62,Original=window.AudioContext,random=Math.random
    try{
      for(const [name,impulse,loose,mix,old] of [
        ['kiss',0,0,100],['light',2.4,0,100],['road',10,0,100],['heavy',19,0,100],
        ['trail',10,1,100],['half',10,0,50],['silent channel',10,0,0],
        ['soaked',10,0,100],['full driving mix',19,0,100],['no event',10,0,100],...(baseline?[['parent',10,0,100,true]]:[])]){
        const {Radio}=await import(old?'/src/parent-audio.js':'/src/audio.js')
        const ctx=new OfflineAudioContext(1,Math.floor(rate*seconds),rate)
        let time=0,seed=931579,nodes=0
        const proxy=new Proxy(ctx,{get(o,k){
          if(k==='currentTime')return time
          if(k==='state')return 'running'
          const f=Reflect.get(o,k,o)
          if(typeof f!=='function')return f
          return (...args)=>{const a=f.apply(o,args);if(a instanceof AudioNode)nodes++;return a}
        }})
        window.AudioContext=class{constructor(){return proxy}}
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const r=new Radio();r.set(false,true);r.unlock()
        if(name!=='full driving mix')r.setMix({engine:0,boost:0,wind:0,tyres:0,horn:0,signals:0,impacts:mix})
        const atStart=nodes,p={variant:1,gear:2,v:25,steer:0,nitro:0,brake:0,slip:0,handbrake:0,rpm:4400,landings:0,loose,dynamics:{touchSpeed:impulse}}
        for(let i=0;i<120;i++){
          time=i/120
          if(time>=trigger&&name!=='no event')p.landings=1
          r.tick(1/120,p,0,true,0,0,name==='soaked'?1:0)
        }
        const data=(await ctx.startRendering()).getChannelData(0)
        let peak=0,sum=0,sub=0,upper=0
        let l=0,h=0
        const begin=.65*rate,ac=1-Math.exp(-2*Math.PI*180/rate),bc=1-Math.exp(-2*Math.PI*900/rate)
        for(let j=begin;j<begin+rate*.4;j++){
          const v=data[j];if(!Number.isFinite(v))throw Error('nonfinite PCM')
          l+=ac*(v-l);h+=bc*(v-h);sub+=l*l;upper+=(v-h)**2
        }
        const contact=data.subarray(rate*.60,rate*1.35)
        for(const v of contact){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
        rows.push({name,peak,rms:Math.sqrt(sum/contact.length),lowToHighDB:10*Math.log10((sub+1e-14)/(upper+1e-14)),
          nodes:nodes-atStart,...(output&&['road','parent'].includes(name)?{samples:Array.from(data.subarray(rate*.4,rate*1.35))}:{})})
      }
    }finally{window.AudioContext=Original;Math.random=random}
    return rows
  },{rate,seconds,baseline:!!baseline,output:!!process.env.WAVE_OUT})
  for(const {samples,...row} of rows)console.log(JSON.stringify(row))
  const get=n=>rows.find(r=>r.name===n)
  assert.deepEqual(errors,[])
  assert(rows.every(r=>r.peak<.75),'unclipped PCM with stock impact bus')
  assert(['no event','kiss','silent channel'].every(n=>get(n).peak<1e-6&&get(n).nodes===0),'no hidden voice work')
  assert(get('road').rms>get('light').rms*2&&get('heavy').rms>get('road').rms)
  assert(Math.abs(get('half').rms/get('road').rms-.5)<.004)
  assert(get('trail').peak<get('road').peak&&get('trail').rms<get('road').rms)
  assert(get('soaked').lowToHighDB<get('road').lowToHighDB&&get('full driving mix').peak<.8)
  assert(get('road').nodes===2,'one finite source+gain for a contact, no extra playing graph')
  if(baseline)assert(get('road').lowToHighDB>get('parent').lowToHighDB+5,'weight shifts from brief noisy tap into body bands')
  if(process.env.WAVE_OUT){
    assert(baseline)
    const gap=new Float32Array(Math.round(.38*rate))
    const pcm=[...get('parent').samples,...gap,...get('road').samples]
    const b=Buffer.alloc(44+2*pcm.length)
    b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
    b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40)
    pcm.forEach((v,i)=>b.writeInt16LE(Math.round(v*32767),44+2*i))
    await writeFile(process.env.WAVE_OUT,b)
  }
}finally{await browser.close()}
