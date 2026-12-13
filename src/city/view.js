import * as T from 'three'
import {makeAtmosphere} from './air.js'
import {makeGround} from './paving.js'
import {makeBlocks} from './blocks-view.js'
import {angle,clamp,elevation,wrap} from './atlas.js'
import {insideSolid} from './blocks.js'
import {makeEffects} from '../effects.js'
import {SteeringPose} from '../steering-pose.js'

export function makeCityView(u,lens,camera,cockpit,dash){
  const scene=new T.Scene()
  const sky=makeAtmosphere(scene,u)
  u.groundTint={value:new T.Vector3()}
  u.carEye={value:new T.Vector3()}
  const ground=makeGround(scene,u),blocks=makeBlocks(scene,u),jets=makeEffects(scene)
  const rack=new SteeringPose()
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),target=new T.Vector3()
  let yaw=0,base=0,last=null,warp=-1,previousView=''
  return (g,hero,view,w,h,quality,dt,flow,reduced,emerald,eco)=>{
    const p=g.player
    const reset=g!==last||g.warps!==warp||view!==previousView
    last=g;warp=g.warps;previousView=view
    const fp=view==='cockpit'&&!g.lookBack
    const comfort=reduced?0:1,portrait=w/h<1
    if(hero.parent!==scene)scene.add(hero)
    u.clock.value+=dt
    u.reach.value=eco?250:370
    u.passRoad.value=0
    u.distanceM.value=p.s%960
    u.flow.value=flow
    u.nitro.value=p.nitro
    u.lift.value=p.airY
    u.carEye.value.set(p.brake,0,0)
    rack.update(p,dt,reset,reduced,g.time,g.setup.radius)
    hero.visible=!fp
    hero.children[0].position.y=.347
    hero.position.set(p.x,p.altitude+p.strut,p.z)
    hero.rotation.set(p.airPitch,-p.azimuth,p.bank,'YXZ')
    hero.userData.shadow.visible=p.airY<.1
    hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
    hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)
    const direction=p.azimuth-(fp||p.reverse?0:clamp(p.slip,-1.2,1.2)*.44)+(g.lookBack?Math.PI:0)
    const vertical=p.altitude+.45*p.strut*comfort
    if(reset){yaw=direction;base=vertical}
    else{
      yaw=angle(yaw+angle(direction-yaw)*(1-Math.exp(-dt*(fp?35:10))))
      base=T.MathUtils.damp(base,vertical,p.airborne?13:19,dt)
    }
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const speed=clamp(p.v/66,0,1)
    camera.clearViewOffset()
    camera.fov=(fp?64:portrait?63:53)+comfort*(7*speed+5*p.nitro)
    if(fp){
      camera.position.set(p.x+.41*sn,p.altitude+1.23+p.strut*.52,p.z-.41*cs)
      camera.rotation.set(p.airPitch*.8,-yaw,(p.bank+p.roll)*.35*comfort,'YXZ')
    }else{
      let length=(portrait?8.8:6.96)+.83*speed
      const height=(portrait?3.29:2.79)+.27*speed
      for(let d=1.5;d<=length;d+=.42){
        if(insideSolid(p.x-d*sn,base+1+(height-1)*d/length,p.z+d*cs,.24)){
          length=Math.max(1.3,d-.52)
          break
        }
      }
      const x=p.x-length*sn,z=p.z+length*cs
      camera.position.set(x,Math.max(elevation(x,z)+.71,base+height-p.grade*length),z)
      target.set(p.x+5*sn,base+.91+5*p.grade,p.z-5*cs)
      camera.lookAt(target)
      camera.rotateZ(p.roll*comfort*.34)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    sky(p,camera,eco)
    u.groundTint.value.copy(u.haze.value).multiplyScalar(.52)
    blocks(p)
    ground(p,frustum)
    jets.update(hero,p,dt,fp,reduced,false,eco,u.submerged.value)
    lens.draw(scene,camera)
    if(fp){
      if(dash.hidden)cockpit.resize(w,h,devicePixelRatio,quality)
      cockpit.draw(rack.angle,p.v*3.6,p.rpm,p.gear,p.roll*comfort,p.pitch*comfort,emerald,p)
    }
    dash.hidden=!fp
  }
}
