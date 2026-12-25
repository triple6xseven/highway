// An optional optical finish card. HWG1 remains the pose/score contract: no
// extension to a sample, physics value, leaderboard row or winning grant.
import {ghostMax,ghostHeader} from './world-ghost.js'
import {kitValue} from './body-kit-code.js'
import {plateText} from './plate.js'
import {validCoat} from './paint.js'
import {fromWire} from './vinyl-book.js'
import {nitroEffects} from './nitro-looks.js'

const magic=0x47414631 // GAF1; 8-byte envelope, original HWG1, UTF-8 card
export const finishMax=66560,filmMax=8+ghostMax+finishMax
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true})
const looks=new Set(nitroEffects.map(([id])=>id))
const keys=['v','variant','color','rims','stripe','kit','plate','art','nitroLook']
const captured=new WeakMap()
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
export function cleanGhostFinish(a,variant){
  if(!object(a)||a.v!==1||a.variant!==variant||!Number.isInteger(variant)||variant<0||variant>254||
    Object.keys(a).length!==keys.length||keys.some(k=>!Object.hasOwn(a,k))||
    !validCoat(a.color)||!validCoat(a.rims)||typeof a.stripe!=='boolean'||kitValue(a.kit)!==a.kit||
    typeof a.plate!=='string'||a.plate!==plateText(a.plate)||
    typeof a.art!=='string'||a.art&&!fromWire(a.art))return null
  let look=a.nitroLook
  if(look!==null){
    if(!object(look)||Object.keys(look).length!==2||!Object.hasOwn(look,'color')||!Object.hasOwn(look,'effect')||
      look.color!==null&&!validCoat(look.color)||!looks.has(look.effect)||look.color===null&&look.effect==='stock')return null
    look=Object.freeze({color:look.color,effect:look.effect})
  }
  return Object.freeze({v:1,variant,color:a.color,rims:a.rims,stripe:a.stripe,kit:a.kit,plate:a.plate,art:a.art,nitroLook:look})
}
// This relation is scoped to the exact recording returned to finish handlers;
// nothing enumerable on the Uint8Array, no lookup by player or mutable garage.
export function withGhostFinish(tape,appearance){
  if(tape&&appearance?.variant===tape[6])captured.set(tape,appearance)
  return tape
}
export const capturedFinish=tape=>captured.get(tape)??null
export function packGhostFilm(tape,appearance){
  if(!(tape instanceof Uint8Array)||tape.byteLength<ghostHeader||tape.byteLength>ghostMax||
    !cleanGhostFinish(appearance,tape[6]))return null
  const side=encoder.encode(JSON.stringify(appearance))
  if(side.length>finishMax)return null
  const out=new Uint8Array(8+tape.length+side.length),v=new DataView(out.buffer)
  v.setUint32(0,magic);v.setUint32(4,tape.length)
  out.set(tape,8);out.set(side,8+tape.length)
  return out
}
export function unpackGhostFilm(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<ghostHeader||buffer.byteLength>filmMax)return null
  const v=new DataView(buffer)
  if(v.getUint32(0)!==magic)return buffer.byteLength<=ghostMax?{bytes:buffer,appearance:null}:null
  const n=v.getUint32(4),side=buffer.byteLength-8-n
  if(n<ghostHeader||n>ghostMax||side<2||side>finishMax)return null
  try{
    const appearance=cleanGhostFinish(JSON.parse(decoder.decode(new Uint8Array(buffer,8+n,side))),v.getUint8(8+6))
    return appearance?{bytes:buffer.slice(8,8+n),appearance}:null
  }catch{return null}
}
