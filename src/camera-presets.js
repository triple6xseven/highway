import {rideCameras} from './cabin.js'
import {DEV_CAMERAS} from './dev-cameras.js'

const descriptions={
  chase:'Follow the car from behind.',
  close:'Stay close behind the car.',
  bonnet:'Look forward over the bonnet.',
  cockpit:'See the road from inside the cockpit.',
  driver:'Look out from the driver’s seat.'
}

// Keep the same five-step cycle used by saves that predate editable presets.
export const DEFAULT_CAMERA_ORDER=Object.freeze(Object.keys(rideCameras))
export const CAMERA_OPTIONS=Object.freeze([
  ...DEFAULT_CAMERA_ORDER.map(id=>({id,label:rideCameras[id],description:descriptions[id],advanced:false})),
  ...DEV_CAMERAS.map(({id,label,description})=>({id,label,description,advanced:true}))
].map(Object.freeze))
const byId=new Map(CAMERA_OPTIONS.map(camera=>[camera.id,camera]))

// Saved lists may contain stale IDs after an update. Preserve every surviving
// choice in its authored order; only reset if no usable camera remains.
export function normalizeCameraOrder(source){
  const ids=new Set()
  if(Array.isArray(source))for(const id of source){
    if(byId.has(id))ids.add(id)
    if(ids.size===byId.size)break
  }
  return ids.size?[...ids]:[...DEFAULT_CAMERA_ORDER]
}

export function nextCamera(current,order){
  const ids=normalizeCameraOrder(order)
  return ids[(ids.indexOf(current)+1)%ids.length]
}
export const cameraLabel=id=>byId.get(id)?.label??rideCameras.chase
export const isAdvancedCamera=id=>byId.get(id)?.advanced===true
