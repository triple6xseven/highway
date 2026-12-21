import {Vector3} from 'three'
import {makeCar} from './cars.js'
import {wrap} from './city/grid.js'
import {ghostPlateAnchor} from './ghost-plate-anchor.js'

// The opponent is a solid car. Record projections are separately selectable and
// use their own renderer. Never infer wheel, yaw or drift motion from elapsed time.
export function reflexRivalView(u,camera){
  let car,shape,tag,holder,lastX,lastY,lastFit
  const anchor=new Vector3(),body=new Vector3(),roof=new Vector3(),screen={}
  function conceal(){if(tag&&!tag.hidden)tag.hidden=true}
  function park(){
    if(car?.parent)car.removeFromParent()
    conceal()
  }
  function draw(scene,live,p,pose,w,h){
    const distance=Math.abs(live.gap)
    if(!Number.isFinite(distance)||distance>142){park();return false}
    let close
    if(pose)close=Math.abs(live.s-p.s)<3.8&&Math.abs(live.x-p.x)<1.55&&Math.abs((live.airY||0)-(p.airY||0))<1.6
    else{
      // The grid starts cars abreast. A radius would wrongly hide the AI one
      // lane to the side; test actual fore/aft and lateral chassis separation.
      const dx=wrap(live.x-p.x),dz=wrap(live.z-p.z),heading=p.azimuth??0
      const sn=Math.sin(heading),cs=Math.cos(heading)
      close=Math.abs(dx*cs+dz*sn)<1.55&&Math.abs(dx*sn-dz*cs)<3.8&&Math.abs(live.altitude-p.altitude)<1.6
    }
    if(close){park();return false}
    if(!car||shape!==live.variant){
      car?.userData.release()
      shape=live.variant
      car=makeCar(0x24cab9,'hero',shape,u)
      car.userData.customize(0x24cab9,true,0xffcf82,'REFLEX')
    }
    if(car.parent!==scene)scene.add(car)
    if(pose)pose(car,live,p.s,live.rack)
    else{
      car.visible=true
      car.userData.coverage.set(0,1)
      car.position.set(p.x+wrap(live.x-p.x),live.altitude,p.z+wrap(live.z-p.z))
      car.rotation.set(live.airPitch||0,-live.azimuth,0,'YXZ')
      car.userData.drive(live.rack.angle,live.rack.frontSpin,live.brake,live.roll,live.pitch,live.rack.rearSpin)
      car.userData.shadow.visible=!(live.airY>.05)
    }
    if(!car.visible){park();return false}
    camera.updateMatrixWorld()
    car.getWorldPosition(anchor)
    if(distance>117||!ghostPlateAnchor(anchor,camera,w,h,body,roof,screen)){conceal();return true}
    if(!tag){
      tag=document.createElement('span')
      tag.className='recordPlate reflexRivalPlate'
      const ai=document.createElement('small'),name=document.createElement('span')
      ai.textContent='AI';name.textContent='ReflexCore'
      tag.setAttribute('aria-label','ReflexCore · AI opponent')
      tag.append(ai,name)
    }
    const root=holder||document.getElementById('hud')
    if(tag.parentNode!==root)root.append(tag)
    if(lastFit!==screen.fit){lastFit=screen.fit;tag.style.maxWidth=lastFit+'px'}
    if(lastX!==screen.x||lastY!==screen.y){
      lastX=screen.x;lastY=screen.y
      tag.style.transform='translate3d('+lastX+'px,'+lastY+'px,0) translate(-50%,-100%)'
    }
    if(tag.hidden)tag.hidden=false
    return true
  }
  return {draw,park,mount(root){holder=root;park()},dispose(){car?.userData.release();car=null;tag?.remove();tag=null}}
}
