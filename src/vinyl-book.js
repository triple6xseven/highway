import {canvasSheet,paintSheet,cleanLayer} from './vinyl.js'

// The settings record only carries the current revision. Editing hundreds
// of layers never makes ordinary settings saves or LAN poses more expensive.
const storageKey=variant=>'highway.vinyl.v1.'+variant
// Two direct-mapped transfer slots for the whole origin, not one per car.
// A reader needs only one lookup; concurrent garage tabs cannot grow them.
const transferSlots=['highway.vinyl.transfer.v1.0','highway.vinyl.transfer.v1.1']
const slotFor=variant=>Number.isSafeInteger(variant)&&variant>=0&&variant<65536?transferSlots[variant%2]:null
export const isPrint=id=>typeof id==='string'&&id.length===16&&/^[a-f0-9]+$/.test(id)
export function readDesignRevision(variant,id){
  if(isPrint(id))try{
    const raw=JSON.parse(localStorage.getItem(storageKey(variant)))
    if(raw?.id===id&&Array.isArray(raw.layers)&&raw.layers.every(cleanLayer))return {variant,id,layers:raw.layers}
  }catch{}
  return null
}
export function readDesign(variant,id){return readDesignRevision(variant,id)?.layers??[]}

// The editable record, not the optional transfer slot, authorizes this ID.
// Absent, overwritten or corrupt optional data always falls back to the master.
export function localPrint(revision,canvas){
  if(!revision)return ''
  const {variant,id,layers}=revision
  if(layers.length>vectorLimit){
    const key=slotFor(variant),tag=variant+':'+id+'|'
    if(key)try{
      const cached=localStorage.getItem(key)
      if(cached?.startsWith(tag)&&cached.length<=tag.length+maxPrintBytes){
        const wire=cached.slice(tag.length)
        if((wire[0]==='0'||wire[0]==='1'||wire[0]==='2')&&fromWire(wire))return wire
      }
    }catch{}
  }
  return printWire(layers,canvas)
}
// Garage-only: update a derived transfer for this slot, never an editor save.
function rememberTransfer(variant,id,text){
  const key=slotFor(variant)
  if(!key)return
  try{
    if(text&&text.length<=maxPrintBytes)localStorage.setItem(key,variant+':'+id+'|'+text)
    else if(localStorage.getItem(key)?.startsWith(variant+':'))localStorage.removeItem(key)
  }catch{}
}
export function saveDesign(variant,layers,canvas){
  if(!layers.length){
    localStorage.removeItem(storageKey(variant))
    rememberTransfer(variant,null,null)
    return ''
  }
  if(!layers.every(cleanLayer))throw Error('Invalid layer')
  const id=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
  // Pay for packing while in the garage, never for every joining guest.
  const text=printWire(layers,canvas)
  const key=storageKey(variant),record=JSON.stringify({id,layers})
  try{localStorage.setItem(key,record)}
  catch(e){
    // If optional data used the last quota, give it back to the editable
    // master. A failed master retry is still reported to the garage.
    if(e?.name!=='QuotaExceededError')throw e
    for(const slot of transferSlots)try{localStorage.removeItem(slot)}catch{}
    localStorage.setItem(key,record)
  }
  rememberTransfer(variant,id,layers.length>vectorLimit?text:null)
  prints.put(id,text)
  return id
}

// Ordinary builds cross the wire as compact vectors. Flatten unusually
// large stacks on the author's device. Fixed RGBA4 runs avoid sending a
// new image format to a decoder. Even incompressible art has a hard bound.
export const maxPrintBytes=65537
const vectorLimit=96
const sides=[512,256,128]
// Send the same quantized, sometimes progressively downsampled artwork.
// The garage's live atlas is borrowed; scratch canvas backing stores belong
// to this encoder and must not survive it (including failed readbacks).
function flatten(layers,borrowed){
  let image=borrowed||canvasSheet()
  try{
    if(!borrowed)paintSheet(image,layers)
    for(const [index,n] of sides.entries()){
      if(n!==image.width){
        const previous=image
        image=document.createElement('canvas')
        try{
          image.width=image.height=n
          image.getContext('2d').drawImage(previous,0,0,n,n)
        }finally{
          if(previous!==borrowed)previous.width=previous.height=0
        }
      }
      const p=image.getContext('2d').getImageData(0,0,n,n).data
      let bytes='',last=-1,count=0
      const emit=()=>{bytes+=String.fromCharCode(count-1,last>>8,last&255)}
      for(let i=0;i<p.length;i+=4){
        const word=p[i+3]<8?0:(p[i]&240)<<8|(p[i+1]&240)<<4|p[i+2]&240|Math.max(1,p[i+3]>>4)
        if(word!==last||count===256){
          if(count)emit()
          if(bytes.length>49152)break
          count=0
          last=word
        }
        count++
      }
      if(count)emit()
      if(bytes.length<=49152)return index+btoa(bytes)
    }
    return ''
  }finally{
    if(image!==borrowed)image.width=image.height=0
  }
}

export function printWire(layers,canvas){
  if(!layers.length)return ''
  if(layers.length>vectorLimit)return flatten(layers,canvas)
  return JSON.stringify(layers)
}
function runs(text,render){
  const n=sides[text[0]]
  if(!n||!text.slice(1).match(/^[A-Za-z0-9+/]+$/)||text.length%4!==1)return
  const p=atob(text.slice(1))
  let count=0
  for(let i=0;i<p.length;i+=3)count+=p.charCodeAt(i)+1
  if(count!==n*n)return
  if(!render)return true
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n)
  let pos=0
  for(let i=0;i<p.length;i+=3){
    const len=p.charCodeAt(i)+1,rg=p.charCodeAt(i+1),ba=p.charCodeAt(i+2)
    for(let j=0;j<len;j++){
      image.data[pos++]=(rg>>4)*17
      image.data[pos++]=(rg&15)*17
      image.data[pos++]=(ba>>4)*17
      image.data[pos++]=(ba&15)*17
    }
  }
  ctx.putImageData(image,0,0)
  return canvas
}
export function fromWire(text,render=false){
  if(typeof text!=='string'||!text||text.length>maxPrintBytes)return
  try{
    if(text[0]!=='[')return runs(text,render)
    if(text.length>12288)return
    const layers=JSON.parse(text)
    if(layers.length>0&&layers.length<=vectorLimit&&layers.every(cleanLayer)){
      return render?canvasSheet(layers):true
    }
  }catch{}
}

// Cache only a handful of compact transfer strings, never GPU textures.
// Mesh owners release their own textures. A late packet updates only the
// car that is still displaying that revision. No per-frame polling.
export class PrintCache {
  records=new Map()
  waiting=new Map()
  put(id,text){
    if(!isPrint(id)||!fromWire(text))return false
    this.records.delete(id)
    this.records.set(id,text)
    if(this.records.size>8)this.records.delete(this.records.keys().next().value)
    const listeners=this.waiting.get(id)
    if(listeners){
      this.waiting.delete(id)
      for(const draw of listeners)draw(text)
    }
    return true
  }
  listen(id,draw){
    const raw=this.records.get(id)
    if(raw){draw(raw);return}
    const set=this.waiting.get(id)||new Set()
    set.add(draw)
    this.waiting.set(id,set)
    return ()=>{
      set.delete(draw)
      if(!set.size&&this.waiting.get(id)===set)this.waiting.delete(id)
    }
  }
}
export const prints=new PrintCache()
