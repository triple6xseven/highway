// Exercise the real Web Audio graph. The background interval consumes no audio
// clock time (e.g. suspended iOS context); the first visible frame is paused.
// BASE_AUDIO can point at the previous audio.js to obtain a matched A/B.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const base=process.env.BASE_AUDIO,root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu']})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',async r=>{
    const {origin:host,pathname:path}=new URL(r.request().url())
    if(host!==origin)return r.abort()
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<title>Audio pause and return</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(path))return r.abort()
    return r.fulfill({contentType:'text/javascript',body:await readFile(path==='/src/parent-audio.js'?base:root+path.slice(1))})
  })
  await page.goto(origin)
  const rows=await page.evaluate(async compare=>{
    const rate=48000,original=window.AudioContext,random=Math.random,rows=[]
    try{
      for(const path of [...(compare?['/src/parent-audio.js']:[]),'/src/audio.js']){
        const {Radio}=await import(path)
        const ctx=new OfflineAudioContext(1,rate,rate)
        let t=0,seed=931579
        const proxy=new Proxy(ctx,{get(o,k){
          if(k==='currentTime')return t
          if(k==='state')return 'running'
          const f=Reflect.get(o,k,o)
          return typeof f==='function'?f.bind(o):f
        }})
        window.AudioContext=class{constructor(){return proxy}}
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const r=new Radio();r.set(false,true);r.unlock()
        const car={variant:31,gear:2,v:66,rpm:6500,boost:.95,brake:0,steer:0,nitro:0,handbrake:0,landings:0}
        for(let i=0;i<36;i++){t=i/120;r.tick(1/120,car,0,true)}
        t=.30;r.setPageSound(false,false,false);r.setPageSound(true,true,false)
        for(let i=72;i<108;i++){t=i/120;r.tick(1/120,car,0,true)}
        const pcm=(await ctx.startRendering()).getChannelData(0)
        const rms=(a,b)=>{let sum=0;for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)sum+=pcm[i]**2;return Math.sqrt(sum/Math.round((b-a)*rate))}
        rows.push({path,driving:rms(.22,.29),pausedReturn:rms(.305,.4),continued:rms(.8,.89)})
      }
    }finally{window.AudioContext=original;Math.random=random}
    return rows
  },!!base)
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  const last=rows.at(-1)
  assert(last.driving>.02&&last.continued>.02,'normal engine sound before and after the interruption')
  assert(last.pausedReturn<.00001,'paused foreground return replays stale driving audio')
  if(base){assert(rows[0].pausedReturn>.001,'baseline must exhibit a measurable stale sound tail');assert(Math.abs(last.driving-rows[0].driving)<.00001)}
}finally{await browser.close()}
