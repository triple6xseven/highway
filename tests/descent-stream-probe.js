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
   const mark='world.renderer.setAnimationLoop(animate)'
   if(code.split(mark).length!==2)throw Error('World stream fixture needs its native animation-loop entry')
   return `import {installStreamProbe} from '../tests/descent-stream-probe.js'\n`+
    code.replace(mark,'window.__streamProbe=installStreamProbe(world,()=>crest-race.player.climb);'+mark)
  }
 }}
}

export function specifiedBytes(source,offset=0,length=0){
 if(!ArrayBuffer.isView(source)&&!(source instanceof ArrayBuffer))return 0
 const stride=source.BYTES_PER_ELEMENT??1
 return length?length*stride:Math.max(0,source.byteLength-offset*stride)
}

export function installStreamProbe(world,station){
 const gl=world.renderer.getContext(),info=world.renderer.info
 let armed=false,active=false,drawing=false,uploads=0,bytes=0,storage=0,overflow=false
 const frames=[]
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
   else frames.push({s:station(),start,ms:performance.now()-start,built:world.passBuilt-built,
      resident:world.streamFixtureCounters.resident,geometry:info.memory.geometries,uploads,bytes,storage})
  }
 }
 document.addEventListener('pointerdown',e=>{
  if(armed&&e.isTrusted&&e.pointerType==='touch'&&e.target.closest?.('#gas')){armed=false;active=true}
 },true)
 return {arm(){frames.length=0;overflow=false;active=false;armed=true},
  stop(){active=armed=false;return {frames,overflow}}}
}

export function streamSummary(frames){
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
  minResident,maxResident,minGeometry,maxGeometry,buildFrames:builds,groups}
}
