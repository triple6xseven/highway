import {DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter} from 'three'

// Single repeating, trilinear noise field for the asphalt grain, puddles,
// streak reflections and mist. All channels use different spatial scales.
function* bake() {
  const N=512, size=N*N
  const pixels=new Uint8Array(size*4)
  let seed=147
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.fround(seed/4294967296)
  }
  // The finest octave samples its own lattice exactly. Keep the same
  // float32 rounding and advance the same deterministic noise stream.
  function fine(from){
    for(let i=from;i<from+8192;i++)pixels[i*4]=255*noise()
  }
  for(let from=0;from<size;from+=8192){fine(from);yield}
  let top=new Float64Array(N),bottom=new Float64Array(N)
  function* octave(n,channel,amp){
    // The seeded row stream is consumed in order. Retain the first row
    // for the periodic seam and just one other row for expansion, rather
    // than every sample of the octave's n*n lattice.
    const first=new Float32Array(n),next=new Float32Array(n)
    function sample(row){
      for(let x=0;x<n;x++)row[x]=noise()
      return row
    }
    function expand(row,out){
      for(let x=0;x<N;x++){
        const f=x*n/N,a=Math.floor(f),u=f-a
        out[x]=row[a]*(1-u)+row[(a+1)%n]*u
      }
    }
    sample(first)
    let previous=-1
    function band(from){
      for(let y=from;y<from+8;y++){
        const f=y*n/N,b=Math.floor(f),v=f-b
        if(b!==previous){
          if(!y)expand(first,top)
          else{const tmp=top;top=bottom;bottom=tmp}
          expand(b+1===n?first:sample(next),bottom)
          previous=b
        }
        for(let x=0,i=y*N*4+channel;x<N;x++,i+=4)
          pixels[i]+=amp*(top[x]*(1-v)+bottom[x]*v)
      }
    }
    for(let from=0;from<N;from+=8){band(from);yield}
  }
  yield* octave(16,1,87); yield* octave(32,1,60); yield* octave(64,1,46); yield* octave(128,1,32); yield* octave(256,1,30)
  yield* octave(4,2,123); yield* octave(11,2,70); yield* octave(32,2,42); yield* octave(64,2,20)
  return pixels
}

// Only the immutable RGBA bytes may be shared by live worlds. Every renderer
// owns its own texture, filtering and disposal; nothing pins a closed world.
let cached
function remember(pixels){
  if(typeof WeakRef==='function')cached=new WeakRef(pixels)
  return pixels
}
export function asphalt(){
  let pixels=cached?.deref()
  if(!pixels){
    const steps=bake()
    let step
    do{step=steps.next()}while(!step.done)
    pixels=remember(step.value)
  }
  return texture(pixels)
}
// A cold atlas used to block the rest of the menu for the entire 512² bake.
// Check the budget only between small bands, and publish no partial image.
export async function prepareAsphalt(pause,clock=()=>performance.now()){
  const cachedPixels=cached?.deref()
  if(cachedPixels)return texture(cachedPixels)
  const steps=bake()
  let start=clock()
  try{
    while(true){
      const step=steps.next()
      if(step.done)return texture(remember(step.value))
      if(clock()-start>=4){
        await pause()
        start=clock()
      }
    }
  }finally{steps.return()}
}
function texture(pixels){
  const tex=new DataTexture(pixels,512,512)
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=LinearMipmapLinearFilter
  tex.magFilter=LinearFilter
  tex.needsUpdate=true
  return tex
}
