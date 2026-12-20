import {block} from './atlas.js'

// The vaulted gallery is a passage along the nave, not through its side
// walls. The two existing flank streets lead to the open court crossing.
const courtCenter=4*block,westX=3*block,eastX=5*block,blockedZ=3*block,bypassZ=4*block
export const basilicaGalleryBypass=Object.freeze({
  courtCenter,westX,eastX,blockedZ,bypassZ,
  points:Object.freeze([[westX,blockedZ],[westX,bypassZ],[eastX,bypassZ],[eastX,blockedZ]].map(Object.freeze)),
  signs:Object.freeze([
    Object.freeze({x:westX-18,z:blockedZ+18,heading:1,turn:1,axis:'x',note:'SOUTH 120M',accent:0xd7b4ff}),
    Object.freeze({x:eastX+18,z:blockedZ+18,heading:-1,turn:-1,axis:'x',note:'SOUTH 120M',accent:0xd7b4ff})
  ])
})
// Break the false horizontal line without breaking the central Seven Bells
// route (the perpendicular north/south segment is still drawn).
export const basilicaGalleryGap=Object.freeze({axis:'x',road:blockedZ,start:westX+12,end:eastX-12})
