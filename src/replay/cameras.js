import * as T from 'three'
import {wrap,elevation,clamp,ramps,rampLevel} from '../city/atlas.js'
import {insideSolid} from '../city/blocks.js'

export const cameraNames={chase:'Chase',orbit:'Orbit',side:'Tracking',road:'Low road',front:'Front',fixed:'Trackside',rear:'Rear',cockpit:'Cockpit',driver:'Driver'}
export const shots=Object.keys(cameraNames)
export function rearFacing(g){
  return g.shot==='rear'||g.shot==='front'||
    g.shot==='fixed'&&g.anchor.s>g.player.s||
    g.shot==='orbit'&&Math.cos(orbit(g))<0
}
const orbit=g=>g.presentAt*.64-.86
const target=new T.Vector3(),position=new T.Vector3()
const stretch=(fov,aspect,span=.86)=>2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,span/aspect))*180/Math.PI

// Coordinates in the linear worlds are relative to the driver's station.
// City shots instead have an absolute centre and cross both map seams.
export function positionShot(cam,g,at){
  const shot=g.shot
  if(!shot||shot==='chase'||shot==='cockpit'||shot==='driver')return
  const p=g.player,city=g.city,angle=city?p.azimuth:0
  const px=p.x,pz=city?p.z:0,py=city?p.altitude:p.airY
  const sn=Math.sin(angle),cs=Math.cos(angle)
  const span=g.course?4.7:g.freeway?15.42:7.39
  let lateral=0,back=0,height=0,fov=48
  let aim=.74
  if(shot==='rear'){
    position.set(px-sn*1.72,py+1.35,pz+cs*1.72)
    target.set(px-sn*11,py+.72-(p.grade||0)*11,pz+cs*11)
    if(!city&&at){
      at(-11,p.x,target)
      target.y+=.88+py
    }
    cam.position.copy(position)
    cam.lookAt(target)
    cam.fov=stretch(61,cam.aspect)
    return
  }
  if(shot==='fixed'){
    const a=g.anchor
    if(city){
      const offset=5.8
      position.set(px+wrap(a.x+offset*Math.cos(a.azimuth)-px),a.altitude+1.18,pz+wrap(a.z+offset*Math.sin(a.azimuth)-pz))
    }else{
      const offset=a.x>span-4.2?-1:1
      at(a.s-p.s,clamp(a.x+offset*5,-span,span),position)
      position.y+=1.02
    }
    const d=Math.hypot(position.x-px,position.z-pz)
    if(d<2.8)position.y+=2.7-d*.86
    fov=clamp(157/Math.max(2.4,d)+12,18,59)
  }else{
    if(shot==='side'){
      lateral=city?5.39:p.x>.7?-5.75:5.75
      back=-1.52
      height=1.07
      fov=39
    }else if(shot==='road'){
      lateral=city?-1.5:p.x>0?-1.57:1.57
      back=4.5
      height=.42
      aim=.78
      fov=56
    }else if(shot==='front'){
      back=-6.1
      height=1.26
      fov=41
    }else{
      const a=orbit(g)
      lateral=5.97*Math.sin(a)
      back=5.97*Math.cos(a)
      height=2.06+.94*Math.sin(1.23*a)
      fov=42
    }
    if(!city){
      let dx=lateral
      if(shot==='orbit'){
        // Rail-side views rise as the lens passes over a barrier.
        const margin=span-Math.abs(px+dx)
        if(margin<.4)height+=1.3*clamp(.4-margin,0,1.3)
      }else dx=clamp(px+lateral,-span,span)-px
      at(-back,px+dx,position)
      position.y+=py+height
    }else position.set(px+lateral*cs-back*sn,py+height,pz+lateral*sn+back*cs)
  }
  if(city&&!p.ridge){
    // Shorten the boom on contact with a building, including the inside
    // faces of the glass tunnel. A second check lifts it above the terrain.
    const dx=position.x-px,dz=position.z-pz,dy=position.y-py-1
    const d=Math.max(1,Math.hypot(dx,dz,dy))
    for(let i=1.4;i<d+.35;i+=.42){
      const t=Math.min(1,i/d)
      if(!insideSolid(px+dx*t,py+1+dy*t,pz+dz*t,.18))continue
      const u=Math.max(.65,i-.57)/d
      position.set(px+dx*u,py+1+dy*u,pz+dz*u)
      if(i<3.2)position.y+=1.29
      fov+=14
      break
    }
    position.y=Math.max(elevation(position.x,position.z)+.37,position.y)
    for(const ramp of ramps){
      const d=wrap(position.z-ramp.z)
      if(d<0||d>ramp.d||Math.abs(wrap(position.x-ramp.x))>ramp.w*.5||py<ramp.base-1)continue
      position.y=Math.max(position.y,rampLevel(ramp,position.z)+.47)
    }
  }
  target.set(px,py+aim,pz)
  cam.position.copy(position)
  cam.lookAt(target)
  const coverage=shot==='side'||shot==='orbit'||shot==='fixed'?1.33:.94
  cam.fov=stretch(fov,cam.aspect,coverage)
}
