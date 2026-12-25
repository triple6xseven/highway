// Real Web Audio signal from the game's own original scores. No HTTP audio,
// no player profile, no speaker output. Verify the passive analysis follows
// actual sound and drops to zero on release, never fabricated rhythmic time.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required']})
try{
  const c=await browser.newContext({serviceWorkers:'block'}),page=await c.newPage(),errors=[],blocked=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),p=u.pathname
    if(u.origin!==origin){blocked.push(u.href);return r.abort()}
    if(p==='/')return r.fulfill({contentType:'text/html',body:'<title>Original radio spectral signal</title>'})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.js$/.test(p))return r.abort()
    return r.fulfill({contentType:'text/javascript',body:await readFile(root+p.slice(1))})
  })
  await page.goto(origin)
  const result=await page.evaluate(async()=>{
    const {Radio}=await import('/src/audio.js'),{radioSpectrum}=await import('/src/radio-spectrum.js')
    const rows=[]
    for(const id of ['iron-circuit','black-signal','ghost-port']){
      const radio=new Radio();radio.setTrack(id);radio.set(true,false);radio.setMenuMusic(true);radio.unlock()
      const ctx=radio.ctx;await ctx.resume()
      const meter=radioSpectrum(),start=performance.now(),samples=[]
      while(performance.now()-start<5500){
        radio.sequence(ctx.currentTime,.25,.25,0,0,.32)
        const f=meter.sample(radio.g.radio,ctx,performance.now())
        samples.push({t:performance.now()-start,bass:f.bass,pulse:f.pulse,level:f.level,bands:[...f.bands],active:f.active})
        await new Promise(r=>setTimeout(r,16))
      }
      let pulses=0,was=false,active=0;const peaks=Array(16).fill(0),distinct=new Set()
      for(const row of samples){
        const hit=row.pulse>.22;if(hit&&!was)pulses++;was=hit
        if(row.active)active++
        row.bands.forEach((v,i)=>peaks[i]=Math.max(peaks[i],v));distinct.add(row.bands.map(v=>Math.round(v*100)).join(','))
      }
      const quiet=meter.release(),reset=!quiet.active&&quiet.bass===0&&quiet.pulse===0&&quiet.level===0&&quiet.bands.every(x=>x===0)
      radio.close();rows.push({id,samples:samples.length,active,pulses,peak:Math.max(...samples.map(x=>x.pulse)),peaks,distinct:distinct.size,reset})
    }
    return rows
  })
  console.log(JSON.stringify(result))
  for(const row of result){
    assert(row.active>row.samples*.6,'original audio reached the real analyser')
    assert(row.distinct>20,'the actual spectrum changes over the composition')
    assert(row.peaks.filter(x=>x>.04).length>=8,'broad spectrum of the original score')
    assert(row.pulses>=2&&row.peak>.22,'audible transients emit pulses')
    assert(row.reset,'release zeroes all measurements')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[])
}finally{await browser.close()}
