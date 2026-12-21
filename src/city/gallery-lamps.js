import {columnShape,columnContact,columnBoom,inColumn} from './column-profile.js'

// The brass shafts that stand proud of the Basilica nave wall. The glass,
// cord and flame belong to the decorative light, not the contact hull.
export const galleryLamp=Object.freeze({offset:10.94,y:1,width:1.22,height:3.61,taper:.51,n:6})
const shape=columnShape(galleryLamp.n)
export function galleryLampSolid(x,z,scale){
  const w=galleryLamp.width*scale,d=w/shape.apothem
  return {x,z,y:galleryLamp.y*scale,h:galleryLamp.height*scale,w:d,d:w,
    kind:'sceneProp',galleryLamp:true}
}
export const inGalleryLamp=(b,x,y,z,margin)=>inColumn(shape,b.h,b.w*.5,b.w*.5*galleryLamp.taper,x,y-b.y,z,margin)
export const galleryLampBoom=(b,x,y,z,dx,dy,dz,limit,pad)=>
  columnBoom(shape,b.h,b.w*.5,b.w*.5*galleryLamp.taper,x,y-b.y,z,dx,dy,dz,limit,pad)
export const galleryLampContact=(out,b,bottom,x,z,s,c,length,width,radius)=>
  columnContact(out,shape,b.h,b.w*.5,b.w*.5*galleryLamp.taper,bottom-b.y,x,z,s,c,length,width,radius)
