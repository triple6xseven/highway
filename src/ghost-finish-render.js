// Recorded vinyl is the actual bounded drawing, not a local revision ID:
// playback never borrows the viewer's garage/cache even for identical cars.
import {fromWire} from './vinyl-book.js'
const mounted=new WeakMap()
export function applyGhostFinish(model,appearance,pacer=false){
  const before=mounted.get(model),look=appearance??null
  if(before?.appearance===look&&before.pacer===pacer)return
  const sheet=look?.art?fromWire(look.art,true):null
  model.userData.customize(look?.color??(pacer?0xff4b76:0x45daca),look?.stripe??!pacer,
    look?.rims??(pacer?0xffdb94:0xe3f6ff),look?.plate??'WORLD',look?.kit??0,sheet??undefined)
  model.userData.nitroLook=pacer?null:look?.nitroLook??null
  model.userData.remoteNitroLook=pacer?look?.nitroLook??null:null
  if(before?.sheet)before.sheet.width=before.sheet.height=0
  mounted.set(model,{appearance:look,sheet,pacer})
}
export function releaseGhostFinish(model){
  const before=mounted.get(model)
  if(before?.sheet)before.sheet.width=before.sheet.height=0
  mounted.delete(model)
}
