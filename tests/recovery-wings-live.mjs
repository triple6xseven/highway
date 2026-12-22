// Exercise the actual HUD art/CSS and the recovery instrument on Chromium's
// native audio clock, independent of GPU/software rasterizer performance.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const base='http://127.0.0.1',root=new URL('../',import.meta.url)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']})
try{
  const c=await browser.newContext({viewport:{width:896,height:414}}),p=await c.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await c.route('**/*',async r=>{
    const {pathname,origin}=new URL(r.request().url())
    if(origin!==base)return r.abort()
    if(pathname==='/')return r.fulfill({contentType:'text/html',body:`<style>body{background:#211c34}#hud{position:fixed;inset:0}button{position:absolute;inset:50% 30% 10%}</style><link rel="stylesheet" href="/src/recovery-wings.css"><div id="hud"><button>Road</button></div>`})
    if(!/^\/src\/(?:[\w-]+\/)*[\w-]+\.(?:js|css)$/.test(pathname))return r.abort()
    return r.fulfill({contentType:pathname.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL(pathname.slice(1),root))})
  })
  await p.goto(base)
  const rows=[]
  for(const mode of ['unfold','game reduced','os reduced']){
    await p.emulateMedia({reducedMotion:mode==='os reduced'?'reduce':'no-preference'})
    const report=await p.evaluate(async mode=>{
      const {showRecoveryWings,clearRecoveryWings}=await import('/src/recovery-wings.js')
      const hud=document.querySelector('#hud')
      if(!showRecoveryWings(hud,null,mode==='game reduced'))throw Error('missing feedback')
      const node=hud.querySelector('.recovery-wings'),wing=node.querySelector('g'),r=node.getBoundingClientRect()
      const artifact={mode,root:getComputedStyle(node).animationName,wing:getComputedStyle(wing).animationName,
        clickable:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).tagName,
        width:r.width,height:r.height,decorative:node.getAttribute('aria-hidden')}
      clearRecoveryWings()
      return artifact
    },mode)
    assert.equal(report.clickable,'BUTTON');assert.equal(report.decorative,'true')
    assert(report.width<=112&&report.height<=36)
    assert.equal(report.wing,mode==='unfold'?'recovery-unfold':'none')
    assert.equal(report.root,mode==='unfold'?'recovery-rise':'recovery-still')
    rows.push(report)
  }
  const sounds=await p.evaluate(async()=>{
    const {Radio}=await import('/src/audio.js')
    const rows=[]
    for(const mode of ['normal','half','muted','chimes off','cancel','spam']){
      const rate=48000,ctx=new OfflineAudioContext(1,rate,rate),r=new Radio(),bus=ctx.createGain(),nodes=[]
      let waves=0
      r.ctx=new Proxy(ctx,{get(o,k){
        if(k==='state')return 'running'
        const v=Reflect.get(o,k,o)
        if(typeof v!=='function')return v
        return (...args)=>{const a=v.apply(o,args);if(a instanceof AudioNode)nodes.push(a);if(k==='createPeriodicWave')waves++;return a}
      }})
      r.g={buses:{signals:bus}};r.sfx=mode!=='muted'
      r.volumes.signals=mode==='chimes off'?0:mode==='half'?50:100
      bus.gain.value=r.volumes.signals/100;bus.connect(ctx.destination)
      const stop=r.recoveryChime()
      if(mode==='cancel')stop()
      if(mode==='spam')for(let i=0;i<20;i++)r.recoveryChime()
      const pcm=(await ctx.startRendering()).getChannelData(0)
      let peak=0,power=0,tail=0
      for(let i=0;i<pcm.length;i++){peak=Math.max(peak,Math.abs(pcm[i]));power+=pcm[i]**2;if(i>rate*.43)tail=Math.max(tail,Math.abs(pcm[i]))}
      rows.push({mode,peak,rms:Math.sqrt(power/pcm.length),tail,nodes:nodes.length,waves,retained:r.transient.size})
    }
    return rows
  })
  assert(sounds[0].peak>.04&&sounds[0].peak<.25,'present but below clipping')
  assert(Math.abs(sounds[1].rms/sounds[0].rms-.5)<.0001)
  for(const i of [2,3,4])assert.equal(sounds[i].peak,0)
  for(const i of [2,3])assert.equal(sounds[i].nodes,0)
  assert.equal(sounds[0].rms,sounds[5].rms)
  assert.equal(sounds[0].nodes,4);assert.equal(sounds[5].nodes,4)
  assert(sounds.every(s=>s.tail===0&&s.retained===0))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({visual:rows,pcm:sounds},null,2))
}finally{await browser.close()}
