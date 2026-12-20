// Test-only Vite instrumentation. No clocks are replaced, no GPU stalls/readbacks,
// no per-frame highwayReport() snapshots. Observe calls made by the real draw.
export function streamProbePlugin(){
 return {name:'descent-stream-probe',enforce:'pre',transform(code,id){
  const file=id.split('?')[0]
  if(file.endsWith('/src/world.js')){
   const mark='get passBuilt()'
   if(code.split(mark).length!==2)throw Error('World stream fixture needs its narrow counter accessor')
   return code.replace(mark,'get streamFixtureCounters(){return u.passStream}, '+mark)
  }
  if(file.endsWith('/src/main.js')){
   const hooks=[
    ['world.renderer.setAnimationLoop(animate)',
     'window.__streamProbe=installStreamProbe(world,()=>crest-race.player.climb);world.renderer.setAnimationLoop(now=>window.__streamProbe.callback(animate,now))'],
    ['const simMs=performance.now()-before',
     'const simMs=performance.now()-before;window.__streamProbe.sim(before,simMs)'],
    ['      hud()\n      if(!race.city)world.markers(label)',
     '      window.__streamProbe.hud(hud)\n      if(!race.city)world.markers(label)'],
    ['        kind=2\n        return','        window.__streamProbe.paced();kind=2\n        return']
   ]
   for(const [mark,replacement] of hooks){
    if(code.split(mark).length!==2)throw Error('Missing/ambiguous stream fixture hook: '+mark)
    code=code.replace(mark,replacement)
   }
   return `import {installStreamProbe} from '../tests/descent-stream-probe.js'\n`+code
  }
 }}
}

export function specifiedBytes(source,offset=0,length=0){
 if(!ArrayBuffer.isView(source)&&!(source instanceof ArrayBuffer))return 0
 const stride=source.BYTES_PER_ELEMENT??1
 return length?length*stride:Math.max(0,source.byteLength-offset*stride)
}

export function installStreamProbe(world,station,eventTarget=document){
 const gl=world.renderer.getContext(),info=world.renderer.info
 let armed=false,active=false,drawing=false,uploads=0,bytes=0,storage=0,overflow=false
 const frames=[],callbacks=[]
 let current=null
 const eligible=target=>drawing&&(target===gl.ARRAY_BUFFER||target===gl.ELEMENT_ARRAY_BUFFER)
 for(const name of ['bufferData','bufferSubData']){
  const original=gl[name]
  gl[name]=function(...args){
   if(eligible(args[0])){
    const source=args[name==='bufferData'?1:2]
    if(typeof source==='number')storage+=source
    else if(source!=null){
      bytes+=specifiedBytes(source,args[3],args[4])
      uploads++
    }
   }
   return original.apply(this,args)
  }
 }
 const original=world.draw
 world.draw=function(...args){
  if(!active)return original.apply(this,args)
  const built=world.passBuilt,start=performance.now()
  uploads=bytes=storage=0;drawing=true
  try{return original.apply(this,args)}
  finally{
   drawing=false
   if(frames.length>=4096){overflow=true;active=false}
   else{
    const end=performance.now()
    frames.push({s:station(),callback:current?.index,start,ms:end-start,built:world.passBuilt-built,
      resident:world.streamFixtureCounters.resident,geometry:info.memory.geometries,uploads,bytes,storage})
   }
  }
 }
 eventTarget.addEventListener('pointerdown',e=>{
  if(armed&&e.isTrusted&&e.pointerType==='touch'&&e.target.closest?.('#gas')){armed=false;active=true}
 },true)
 return {arm(){callbacks.length=frames.length=0;overflow=false;active=false;armed=true},
  callback(fn,raf){
   if(!active)return fn(raf)
   if(callbacks.length>=8192){overflow=true;active=false;return fn(raf)}
   const c={start:performance.now(),raf,index:callbacks.length}
   callbacks.push(c);current=c
   try{return fn(raf)}finally{c.end=performance.now();current=null}
  },
  sim(start,ms){if(current){current.simStart=start;current.simEnd=start+ms}},
  hud(fn){
   if(!current)return fn()
   current.hudStart=performance.now()
   try{return fn()}finally{current.hudEnd=performance.now()}
  },
  paced(){if(current)current.paced=true},
  stop(){active=armed=false;return {frames,callbacks,overflow}}}
}

// Every duration in the partition is wall time on one performance.now() clock.
export function gapEvidence(frames,callbacks){
 const biggest=[],n=callbacks.length
 let longestCallback=null
 const draws=new Map(frames.map(f=>[f.callback,f]))
 for(let i=1;i<n;i++){
  const p=callbacks[i-1],c=callbacks[i],entryGapMs=c.start-p.start
  if(!longestCallback||entryGapMs>longestCallback.entryGapMs){
   const f=draws.get(i-1),previousDrawMs=f?.ms??0,previousCallbackMs=p.end-p.start,
    simMs=(p.simEnd??0)-(p.simStart??0),hudMs=(p.hudEnd??0)-(p.hudStart??0)
   longestCallback={from:i-1,to:i,entryGapMs,rafStampGapMs:c.raf-p.raf,previousCallbackMs,
    previousDrawMs,simMs,hudMs,otherCallbackMs:Math.max(0,previousCallbackMs-previousDrawMs-simMs-hudMs),
    outsideObservedCallbackMs:c.start-p.end,previousWasPaced:!!p.paced}
  }
 }
 for(let i=1;i<frames.length;i++){
  const p=frames[i-1],f=frames[i],gapMs=f.start-p.start,from=p.callback,to=f.callback
  if(!(Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to<n&&to>from))
   throw Error('Draws must belong to strictly ordered observed callbacks')
  if(biggest.length===3&&gapMs<=biggest.at(-1).gapMs)continue
  const clip=(s,e)=>Math.max(0,Math.min(f.start,e)-Math.max(p.start,s))
  let simMs=0,hudMs=0,inCallbackMs=0,pacedSkips=0,peakCallbackEntryGapMs=0
  for(let k=from;k<=to;k++){
   const c=callbacks[k]
   inCallbackMs+=clip(c.start,c.end)
   if(c.simStart!==undefined)simMs+=clip(c.simStart,c.simEnd)
   if(c.hudStart!==undefined)hudMs+=clip(c.hudStart,c.hudEnd)
   if(k>from)peakCallbackEntryGapMs=Math.max(peakCallbackEntryGapMs,c.start-callbacks[k-1].start)
   if(k>from&&k<to&&c.paced)pacedSkips++
  }
  const previousDrawMs=clip(p.start,p.start+p.ms)
  biggest.push({fromDraw:i,toDraw:i+1,gapMs,previousSections:p.built,previousUploadBytes:p.bytes,
   callbackIntervals:to-from,pacedSkips,peakCallbackEntryGapMs,previousDrawMs,simMs,hudMs,
   otherCallbackMs:Math.max(0,inCallbackMs-previousDrawMs-simMs-hudMs),
   outsideObservedCallbackMs:Math.max(0,gapMs-inCallbackMs)})
  biggest.sort((a,b)=>b.gapMs-a.gapMs);biggest.length=Math.min(3,biggest.length)
 }
 return {callbacks:n,longestCallback,longestDrawGaps:biggest}
}

export function streamSummary(frames,callbacks){
 const groups={},builds=[]
 let minResident=Infinity,maxResident=0,minGeometry=Infinity,maxGeometry=0,backtrack=0
 for(const [i,f] of frames.entries()){
  minResident=Math.min(minResident,f.resident);maxResident=Math.max(maxResident,f.resident)
  minGeometry=Math.min(minGeometry,f.geometry);maxGeometry=Math.max(maxGeometry,f.geometry)
  if(i)backtrack=Math.max(backtrack,frames[i-1].s-f.s)
  const key=(f.built?'complete':'no-complete')+(f.uploads?'+upload':'+no-upload')
  const g=groups[key]??={frames:0,sections:0,uploadCalls:0,uploadBytes:0,allocationOnlyBytes:0,
    peakSubmitMs:0,peakNextDrawStartGapMs:null}
  g.frames++;g.sections+=f.built;g.uploadCalls+=f.uploads;g.uploadBytes+=f.bytes;g.allocationOnlyBytes+=f.storage
  g.peakSubmitMs=Math.max(g.peakSubmitMs,f.ms)
  if(i+1<frames.length)g.peakNextDrawStartGapMs=Math.max(g.peakNextDrawStartGapMs??0,frames[i+1].start-f.start)
  if(f.built)builds.push({frame:i+1,metresFromFirst:Math.round(f.s-frames[0].s),sections:f.built,uploadBytes:f.bytes})
 }
 return {frames:frames.length,advance:frames.length?frames.at(-1).s-frames[0].s:0,backtrack,
  crossed120mBoundaries:frames.length?Math.floor(frames.at(-1).s/120)-Math.floor(frames[0].s/120):0,
  minResident,maxResident,minGeometry,maxGeometry,buildFrames:builds,groups,
  ...(callbacks?{wallClock:gapEvidence(frames,callbacks)}:{})}
}
