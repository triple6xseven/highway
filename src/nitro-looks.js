import {profiles} from './physics/profiles.js'

const options=rows=>Object.freeze(rows.map(Object.freeze))
export const nitroPalette=options([
  ['Stock',null],['Ice',0x7ef7ff],['Azure',0x4ea7ff],['Violet',0xa278ff],
  ['Rose',0xff70bc],['Amber',0xffb559],['Jade',0x64ffb7],['Pearl',0xf3eeff]
])
export const nitroEffects=options([
  ['stock','Stock'],['bubbles','Bubbles'],['butterflies','Butterflies'],
  ['hearts','Hearts'],['stars','Stars']
])
const effects=new Set(nitroEffects.map(([id])=>id))
const validVariant=id=>Number.isInteger(id)&&id>=0&&id<profiles.length
function record(value){
  if(!value||typeof value!=='object')return false
  const proto=Object.getPrototypeOf(value)
  return proto===Object.prototype||proto===null
}
// Preferences are saved JSON data. An inherited property or accessor is
// not a preference, even if it happens to contain a valid-looking color.
const own=(source,key)=>Object.getOwnPropertyDescriptor(source,key)?.value

export function readNitroLook(look){
  if(!record(look))return null
  const rgb=own(look,'color'),id=own(look,'effect')
  const color=Number.isInteger(rgb)&&rgb>=0&&rgb<=0xffffff?rgb|0:null
  const effect=effects.has(id)?id:'stock'
  return color===null&&effect==='stock'?null:Object.freeze({color,effect})
}

// Cosmetic only, stored separately from tuning/paint/driver profiles.
// In particular an old save is stock, without creating any settings.
export function nitroLook(saved,variant){
  if(!validVariant(variant)||!record(saved))return null
  const looks=own(saved,'nitroLooks')
  return record(looks)?readNitroLook(own(looks,variant)):null
}

// Replace this car's appearance only. Null (or both stock values) removes
// the override; other cars and preferences are never modified in place.
export function setNitroLook(saved,variant,config){
  if(!validVariant(variant)||!record(saved))return null
  const look=readNitroLook(config),looks=own(saved,'nitroLooks')
  const key=String(variant),hasLooks=record(looks)
  if(!look&&(!hasLooks||!Object.hasOwn(looks,key)))return null
  const next={}
  if(hasLooks)for(const id of Object.keys(looks)){
    if(id===key||String(+id)!==id||!validVariant(+id))continue
    const other=own(looks,id)
    if(other!==undefined)next[id]=other
  }
  if(look)next[key]=look
  if(Object.keys(next).length)saved.nitroLooks=next
  else delete saved.nitroLooks
  return look
}
