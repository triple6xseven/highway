import * as T from 'three'
import {driverCluster} from './driver-cluster.js'
import {driverMaterial,dashboardTrim,driverWheel,windscreen} from './driver-trim.js'
import {columnAngle} from './steering-pose.js'

const {smoothstep,clamp,damp}=T.MathUtils

// Per-view camera rig. Both worlds consume the same eye motion in metres.
// No spring, look input or display value feeds back into the steering rack.
export class DriverHead {
  lateral=0
  longitudinal=0
  counter=0
  pitch=0
  bounce=0
  load=0
  update(p,dt,reset,quiet,look,side){
    const speed=Math.abs(p.v)
    const active=quiet?0:smoothstep(speed,1.3,9)
    const lateral=clamp((p.roll||0)*6+(p.dynamics?.ay||0)*.041,-1,1)*active
    const fore=clamp((p.pitch||0)*6+(p.dynamics?.ax||0)*.046,-1,1)*active
    const slide=p.reverse?0:Math.sin(p.slip||0)*active
    const time=reset||quiet?10:Math.min(dt,.1)
    this.lateral=damp(this.lateral,lateral,9.3,time)
    this.longitudinal=damp(this.longitudinal,fore,8.2,time)
    this.counter=damp(this.counter,slide,10.8,time)
    this.pitch=damp(this.pitch,(p.pitch||0)*active,12.7,time)
    this.bounce=damp(this.bounce,quiet?0:clamp((p.strut||0)*.38-(p.dynamics?.landing||0)*.00115,-.035,.035),19,time)
    this.load=damp(this.load,active*(.64*smoothstep(speed,8,66)+.36*(p.nitro||0)),6.1,time)
    this.pan=Math.tanh((look?.yaw||0)*.86)*1.13
    this.nod=(look?.pitch||0)*.52
    this.yaw=this.pan-this.counter*.355
    this.tilt=this.nod-this.pitch*.37
    this.roll=this.lateral*.022
    this.side=side==='right'?1:side==='left'?-1:0
    this.offset=.336*this.side-this.lateral*.036
    this.eye=.19-this.longitudinal*.038
    this.height=1.135+this.bounce
    this.fov=61+this.load*10.8
  }
}

function trim(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.025,4.6)
  const material=driverMaterial()
  const panel=new T.Group(),cluster=driverCluster(),pivot=new T.Group()
  panel.add(cluster.mesh,pivot)
  scene.add(panel)
  return {scene,camera,material,panel,pivot,cluster}
}

export class DriverSeat extends DriverHead {
  constructor(rim){
    super()
    this.rim=rim
    this.redline=8500
    this.point=new T.Vector3()
  }
  // Build one geometry stage at a time; each seat owns its partial work.
  build(){
    const t=this.trim??=trim()
    if(!t.frame)t.scene.add(t.frame=windscreen(t.material))
    else if(!t.dash)t.panel.add(t.dash=dashboardTrim(t.material))
    else if(!t.hub)t.pivot.add(t.hub=driverWheel(t.material))
  }
  warm(renderer,lens,limit=this.redline){
    if(this.ready===limit)return true
    this.ready=undefined // A replacement dial can invalidate the last completed limit.
    if(!this.trim?.hub){
      this.build()
      return false
    }
    const {cluster,scene,camera}=this.trim
    if(this.faceLimit!==limit){
      if(cluster.prepare(limit,true))this.faceLimit=limit
      return false
    }
    const map=cluster.mesh.material.map
    if(this.uploaded!==map){
      renderer.initTexture(map)
      this.uploaded=map
      return false
    }
    if(!this.linked){
      if(!this.programs){
        this.programs=new Set()
        lens.warm(scene,camera,this.programs)
        this.warmUntil=performance.now()+1500
        return false
      }
      // Like the city, poll shader completion without stalling the road. Resolve
      // at most one program per frame; an unresponsive driver uses normal draw.
      if(performance.now()<this.warmUntil)for(const program of this.programs){
        if(!renderer.info.programs.includes(program)){this.programs.delete(program);continue}
        if(!program.isReady())continue
        program.getUniforms()
        this.programs.delete(program)
        return false
      }
      if(this.programs.size&&performance.now()<this.warmUntil)return false
      this.programs=null
      this.linked=true
    }
    this.ready=limit
    return true
  }
  render(renderer,p,angle,paint,water,w,h,limit=this.redline){
    while(!this.trim?.hub)this.build()
    this.ready=this.faceLimit=limit
    this.programs=null
    this.linked=true
    const {scene,camera,material,frame,panel,pivot,hub,cluster}=this.trim
    const aspect=w/h,portrait=1-smoothstep(aspect,.58,1.23)
    const half=.546+.125*portrait+.024*this.load
    const factor=Math.min(1,aspect*half*2.08)
    const side=this.side*factor*(1-.52*portrait)
    camera.aspect=aspect
    camera.fov=Math.atan(half)*360/Math.PI
    camera.position.set(-side*.141-this.lateral*.03,this.bounce,.025*this.longitudinal)
    camera.rotation.set(-this.tilt*.53,-(this.pan*.69-this.counter*.215),-this.roll,'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frame.scale.set(half*aspect,half/.546,1)
    frame.position.set(-side*.162,this.bounce*.4,0)
    panel.scale.set(factor,factor,1)
    const drop=.242*(1-factor)
    panel.position.set(0,-drop,0)
    const scale=Math.min(1.156,aspect*half*3.45)
    pivot.scale.set(scale/factor,scale/factor,scale)
    pivot.position.set(-.044*side/factor,(-.257+drop)/factor,-.573)
    pivot.rotation.x=-.149
    const {uniforms}=material
    if(paint)uniforms.paint.value.copy(paint)
    const boost=p.nitro||0
    uniforms.shift.value=this.lateral*.36+this.counter*.29
    uniforms.light.value.set(.01*(p.brake||0)+.004*boost,.008*water+.014*boost,.016*water+.023*boost)
    cluster.update(p,limit)
    pivot.updateWorldMatrix(true,false)
    const v=this.point,m=pivot.matrixWorld
    v.set(0,0,0).applyMatrix4(m).project(camera)
    const x=v.x,y=v.y
    const rx=Math.abs(v.set(.17,0,0).applyMatrix4(m).project(camera).x-x)*w*.5
    const ry=Math.abs(v.set(0,.17,0).applyMatrix4(m).project(camera).y-y)*h*.5
    const physical=columnAngle(angle,false)
    hub.rotation.z=-(this.rim?.project((1+x)*w*.5,(1-y)*h*.5,rx,ry,false,physical)??physical)
    const auto=renderer.autoClear
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=auto
  }
  // The atlas and geometry still exist in CPU memory after a WebGL restore.
  resetGPU(){
    this.ready=undefined
    this.uploaded=this.programs=null
    this.linked=false
  }
  parkGPU(){
    this.trim?.cluster.parkGPU()
    this.uploaded=this.ready=undefined
  }
  dispose(){
    if(!this.trim)return
    const {scene,material,cluster}=this.trim
    scene.traverse(o=>o.geometry?.dispose())
    cluster.dispose()
    cluster.mesh.material.dispose()
    material.dispose()
    this.trim=null
    this.faceLimit=undefined
    this.resetGPU()
  }
}
