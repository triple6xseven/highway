import * as T from 'three'
import {makeTouge} from '../touge-scenery.js'
import {tougeCourse,tougeLength,mountainSampler} from '../touge-track.js'
import {skies} from '../touge-sky.js'
import {climbByIndex,ridgeOf,crest,end,mountain} from './climbs.js'
import {ridgeAnchor,sampleRoad,mouthHeight,validLocation} from './ridge-road.js'
import {paintMouth,deckSteps} from './ridge-art.js'
import {size,smooth} from './atlas.js'
import {makeReturnLens} from './return-lens.js'
import {TileWriter} from './blocks-view.js'
import {packedWindowSteps,drawPassWindow} from '../draw-window.js'

function tint(c,rgb){
  c.set((rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255)
}

// A pair of lit vapour screens closes the far mouth while streaming the valley.
// Both views have the same road, rings, camera, tyre marks and car transforms.
function vapour(scene,u){
  const curtains=new T.Group()
  const mat=new T.ShaderMaterial({
    uniforms:{mist:{value:0},ink:{value:new T.Vector3()},clock:u.clock},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 ink;
      uniform float mist,clock;
      varying vec2 coord;
      void main(){
        float wave=sin(clock*1.1+coord.x*12.+coord.y*4.)*.06;
        float light=dot(coord-.5,coord-.5);
        vec3 hue=mix(ink,vec3(.21,.89,1.),coord.x);
        vec3 color=hue*(.23+wave+.57*exp(-light*7.))+vec3(.46,.42,.49)*exp(-light*11.);
        gl_FragColor=sRGBTransferEOTF(vec4(color,mist));
      }`,
    side:T.DoubleSide,transparent:true,depthWrite:false
  })
  const front=new T.Mesh(new T.PlaneGeometry(14,7.4),mat)
  const back=front.clone()
  curtains.add(front,back)
  scene.add(curtains)
  return (g,d)=>{
    const fade=g?smooth(31,53,d)*(1-smooth(63,80,d)):0
    curtains.visible=fade>0
    if(!fade)return
    mat.uniforms.mist.value=fade
    tint(mat.uniforms.ink.value,g.ink)
    front.position.set(g.x,mouthHeight(g,85)+3.28,g.z+g.dir*85)
    back.position.set(g.x,mouthHeight(g,23)+3.28,g.z+g.dir*23)
  }
}

// Only warm a visible approach that the driver is on course to enter.
function aim(p,g){
  const approach=(g.z-p.z)*g.dir
  const forward=p.mz*g.dir
  if(forward<3||approach>forward*1.6||p.prototype>1)return
  const x=(p.x-g.x+p.mx*Math.max(0,approach)/forward)*g.dir
  if(Math.abs(x)>8)return
  return x>1?0:tougeLength
}

export function makeRidge(scene,u,facade,inner,mobileResidency=false){
  const root=new T.Group()
  // The City root stays at identity; a moving lens is not a moving ridge.
  root.matrixAutoUpdate=false
  scene.add(root)
  const effect=vapour(scene,u),lens=makeReturnLens(scene)
  const anchor={},q={}
  const draw=makeTouge(root,u,{section,sectionSteps,showDeck,cancelSection:()=>writer?.reset()},0,mobileResidency)
  root.visible=false
  let writer,framesAway=0,residentGate,preparing
  function section(s,t,index){return sectionSteps(s,t,false,index).next().value}
  function* sectionSteps(s,t,sliced,index){
    const g=climbByIndex(index),path=ridgeAnchor(g)
    writer??=new TileWriter()
    if(t===tougeLength)paintMouth(writer,g,true)
    yield* deckSteps(writer,g,crest-t,s?crest-s:end,sliced)
    if(sliced)yield
    const deckMesh=new T.Mesh(writer.finish(),facade)
    const sign=g.dir
    deckMesh.scale.set(sign,1,sign)
    deckMesh.position.set(-path.X*sign,-path.Y,-path.Z*sign)
    deckMesh.matrixAutoUpdate=false
    deckMesh.updateMatrix()
    // Lane paint stays in city coordinates. Transform bounds only once
    // into the same local frame as the rest of the folded valley.
    const geo=deckMesh.geometry
    if(sliced)yield
    deckMesh.userData.window=yield* packedWindowSteps(geo,deckMesh.matrix,sliced)
    deckMesh.userData.sphere=geo.boundingSphere.clone().applyMatrix4(deckMesh.matrix)
    return deckMesh
  }
  function showDeck(mesh,offset,frustum,eye,range){
    const {window,sphere}=mesh.userData
    mesh.visible=drawPassWindow(mesh.geometry,window,offset,frustum,eye,range)
    if(!mesh.visible)return
    const margin=range*.88*.76-sphere.radius-.05
    mesh.material=margin>0&&eye.distanceToSquared(sphere.center)<margin*margin?inner:facade
    mesh.renderOrder=mesh.material===inner?0:1
  }
  // Prepare a single section between road frames without drawing it in
  // front of the city. Borrow the actual geometry, so its usual disposal
  // releases the buffers even if the driver turns away from this gate.
  const staged=[],preview=new T.Group(),blank=new T.BufferGeometry()
  scene.add(preview)
  preview.visible=false
  function upload(part){
    // A replacement may arrive after an interrupted render. Return every
    // previous borrow before another proxy can save its temporary zero.
    finish()
    preview.visible=true
    for(let i=0;i<part.children.length;i++){
      const src=part.children[i]
      let obj=preview.children[i]
      if(!obj){
        obj=src.isPoints?new T.Points(blank,src.material):new T.Mesh(blank,src.material)
        obj.frustumCulled=false
        preview.add(obj)
      }
      obj.material=src.material
      obj.geometry=src.geometry
      obj.userData.borrowed=src.geometry
      obj.userData.count=src.geometry.drawRange.count
      src.geometry.drawRange.count=0
    }
  }
  function finish(){
    if(!preview.visible)return
    for(const obj of preview.children){
      const source=obj.userData.borrowed
      if(!source)continue
      source.drawRange.count=obj.userData.count
      obj.userData.borrowed=null
      obj.geometry=blank
    }
    preview.visible=false
    if(preview.parent!==scene)scene.add(preview)
  }
  function stage(g,station,range){
    residentGate=g
    return draw.prepare(station,range,g.index)
  }
  function cancelPreview(entering=null,station=null){
    if(!preparing)return
    const job=preparing
    preparing=null
    job.roadSteps?.return()
    if(job.gate!==entering||station!==null&&station!==job.station)draw.discard()
  }
  function warmPreview(gate,station,range,chooser=false,urgent=false){
    const now=performance.now()
    if(!preparing||preparing.gate!==gate||preparing.station!==station){
      if(preparing)cancelPreview()
      else draw.discard() // The previous live valley may have warmed a distant section.
      preparing={gate,station,chooser,at:now+(chooser?140:0),ready:false,roadReady:false}
    }else if(preparing.chooser!==chooser){
      // Aiming for the same endpoint inherits the map's partial work. A
      // moving driver need not wait for the UI debounce or the 3-piece cap.
      preparing.chooser=chooser
      preparing.at=now+(chooser?140:0)
      preparing.ready=false
    }
    const job=preparing
    if(now<job.at||job.ready&&range<=job.range)return
    job.range=range
    if(residentGate&&residentGate!==gate&&draw.trim(gate.index))return
    // CPU assembly and GPU upload never share an optional preview frame.
    if(job.uploadNext){upload(job.uploadNext);job.uploadNext=null;return}
    // A portal jumps straight to the summit instead of taking the long
    // lower ramp. Allow its last approach a little more budget.
    const deadline=now+(chooser?2.6:urgent?2.35:1.2)
    for(let i=0,steps=urgent?24:chooser?18:10;i<steps&&performance.now()<deadline;i++){
      if(!job.roadReady){
        job.roadSteps??=mountainSampler(gate.index).prepare()
        if(!job.roadSteps.next().done)continue
        job.roadReady=true
        job.roadSteps=null
      }
      residentGate=gate
      const part=draw.prepareStep(station,range,chooser?3:Infinity,gate.index)
      if(part===false)continue
      if(part)job.uploadNext=part
      else job.ready=true
      break
    }
  }
  function render(game,camera,visibility,reduced,summit,viewProjection){
    finish()
    staged.length=0
    const p=game.player
    const gate=ridgeOf(p)
    const opening=lens.city(gate,game,camera,reduced)
    root.visible=mountain(p)
    effect(gate,p.climb)
    if(!gate){
      if(opening){
        const station=aim(p,opening)
        if(station!==undefined){
          framesAway=0
          const urgent=station===0&&(opening.z-p.z)/p.mz<1.05
          warmPreview(opening,station,visibility.valley,false,urgent)
          return false
        }
      }
      // A parked map can prewarm its chosen summit, but the road owns
      // the same writer as soon as the driver is actually approaching.
      if(summit&&Math.hypot(p.mx,p.mz)<1.25){
        framesAway=0
        warmPreview(summit,0,visibility.valley,true)
        return false
      }
      cancelPreview()
      // A quick U-turn reuses the loaded view. Once clear, release one
      // mountain section per frame instead of deleting the whole valley.
      if(framesAway>=72&&framesAway<96&&!render.trim())framesAway=96
      if(framesAway<96)framesAway++
      return false
    }
    framesAway=0
    if(!root.visible){
      if(p.mz*gate.dir>0){
        const station=p.climb<17&&(p.x-gate.x)*gate.dir>1?0:tougeLength
        warmPreview(gate,station,visibility.valley)
      }else cancelPreview()
      return false
    }
    // A real valley frame never waits for optional work to complete.
    // The existing writer can finish its partial section if it's visible.
    const path=ridgeAnchor(gate)
    cancelPreview(gate)
    const [fog,accent,sky]=skies[gate.index]
    scene.fog.color.setHex(fog)
    scene.fog.near=23
    scene.fog.far=visibility.valley*(.84-.38*u.storm.value.z)
    u.reach.value=visibility.valley
    u.abyss.value=u.submerged.value=u.magic.value=0
    u.twilight.value=.9
    tint(u.zenith.value,sky)
    tint(u.haze.value,fog)
    tint(u.accent.value,accent)
    u.horizonColor.value.copy(u.haze.value)
    sampleRoad(gate,p.climb,q)
    // Translate the whole valley over the wrap, not the driver's local frame.
    anchor.turn=gate.dir>0?0:Math.PI
    anchor.x=path.X+size*Math.round((p.x-q.x)/size)
    anchor.y=path.Y
    anchor.z=path.Z+size*Math.round((p.z-q.z)/size)
    residentGate=gate
    draw(camera,tougeCourse(1,gate.index),crest-p.climb,anchor,viewProjection)
    return true
  }
  render.reflectionFrame=()=>root.visible?draw.reflectionFrame():null
  render.shadowReceivers=()=>draw.shadowReceivers()
  render.headlightReceivers=()=>draw.headlightReceivers()
  render.finish=finish
  render.pausePreview=()=>{finish();cancelPreview()}
  render.resume=(park,range)=>{
    if(!park?.ridge||!mountain(park)||!validLocation(park))return true
    cancelPreview(ridgeOf(park))
    const station=T.MathUtils.clamp(crest-park.climb,0,tougeLength)
    const part=stage(ridgeOf(park),station,range)
    if(part)staged.push(part)
    return !part
  }
  render.menu=target=>{
    // A quick launch never waits for this queue. The regular scene
    // uploads any sections left over as they actually enter view.
    while(staged.length){
      const part=staged.shift()
      if(!part.parent)continue
      upload(part)
      target.add(preview)
      return true
    }
    return false
  }
  render.trim=()=>{
    finish()
    staged.length=0
    cancelPreview()
    if(draw.trim())return true
    residentGate=null
    writer=null
    return false
  }
  render.parkGPU=()=>{
    render.pausePreview()
    draw.parkGPU()
  }
  render.release=()=>{finish();staged.length=0;cancelPreview();residentGate=null;writer=null;draw.release()}
  return render
}
