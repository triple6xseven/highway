import {createGhostDriftSmoke} from './ghost-drift-smoke.js'
import {applyGhostFinish,releaseGhostFinish} from './ghost-finish-render.js'
import {makeEffects} from './effects.js'
import {Group,Vector3} from 'three'
import {makeCar} from './cars.js'
import {chassisPose} from './tumble-presentation.js'
import {wrap} from './city/grid.js'
import {ghostPlateAnchor,stackGhostPlate} from './ghost-plate-anchor.js'

export function echoPaint(car,echo,prepare=true){
  // Match the striped horizon. Anchor the bands in body metres and fade
  // them below a pixel so the silhouette stays still at speed.
  const body=car.children[0].children[0]
  const glow=body.children[0],canopy=glow.material.uniforms?.echo
  if(canopy){
    // Replays tint the body with alpha: draw the glazing after it, but
    // suppress the real tail bloom without hiding the two-in-one mesh.
    canopy.value=echo?1:0
    glow.renderOrder=echo?1:0
  }
  else glow.visible=!echo
  if(prepare){
    const mat=body.material
    if(!mat.uniforms.replay){
      if(!echo)return
      mat.uniforms.replay={value:0}
      mat.vertexShader='varying vec2 sunsetXY;\n'+mat.vertexShader.replace(
        'vec4 mvPosition =','sunsetXY = p.xy;\n        vec4 mvPosition =')
      mat.needsUpdate=true
      mat.fragmentShader='uniform float replay;\nvarying vec2 sunsetXY;\n'+mat.fragmentShader.replace(
        '#include <tonemapping_fragment>',`
        if(replay>3.5){
          // Keep the actual paint, wheel colour, and printed layers. The
          // ghost signature is a narrow silhouette and translucent body.
          gl_FragColor.rgb+=vec3(.17,.08,.23)*pow(rim,4.);
          gl_FragColor.a=coverage.y;
        }else if(replay>.5){
          float sunsetY=sunsetXY.y;
          float h=clamp(sunsetY*.86,0.,1.);
          vec3 dusk=mix(vec3(.32,.021,.84),vec3(1.,.04,.37),smoothstep(.07,.49,h));
          dusk=mix(dusk,vec3(1.,.32,.058),smoothstep(.44,.77,h));
          dusk=mix(dusk,vec3(1.,.89,.34),smoothstep(.73,.98,h));
          if(replay>1.5&&(replay<2.5||sunsetXY.x>0.)){
            dusk=mix(vec3(.13,.015,.68),vec3(.85,.022,.78),smoothstep(.03,.46,h));
            dusk=mix(dusk,vec3(.34,.18,1.),smoothstep(.44,.8,h));
            dusk=mix(dusk,vec3(.14,1.,.98),smoothstep(.76,.97,h));
          }
          float v=sunsetY*9.5;
          float width=max(.008,fwidth(v));
          float stripe=1.-smoothstep(.09-width*.55,.09+width*.55,abs(fract(v)-.5));
          float gap=stripe*(1.-smoothstep(.14,.66,width))*(1.-smoothstep(.48,.79,h));
          float outline=rim*rim;
          float glossLight=dot(gl_FragColor.rgb,vec3(.26,.55,.19));
          vec3 light=dusk*(.29+min(.77,glossLight*1.65)+outline*.7);
          if(coat.a< -1.5)light*=vec3(.39,.21,.56);
          light+=mix(vec3(.27,.12,1.),vec3(1.,.83,.47),h)*outline*.57;
          gl_FragColor.rgb=(light+gl_FragColor.rgb*.19)*(1.-gap*.78);
          gl_FragColor.a=coverage.y;
        }
        #include <tonemapping_fragment>`)
    }
    mat.uniforms.replay.value=echo?1:0
  }
}

// Lazily create the second car only when different runs own the titles.
// No contact body or shadow; observed slides own one optical smoke layer.
export function leaderCar(u,camera,crests,at,projectOptics,compactOptics=()=>false){
  const time=slot(u,camera,'ghostPlate',crests,4,at,projectOptics,compactOptics),drift=slot(u,camera,'ghostDriftPlate',crests,5,at,projectOptics,compactOptics)
  let parent
  return {
    mount(root){parent=root;time.park();drift.park()},
    // The local recordings use the same car. Prepare one body while
    // choosing a pass. The second slot can reuse its buffers.
    warm(variant,metric){(metric==='drift'?drift:time).warm(variant,metric)},
    park(){time.park();drift.park()},
    dispose(){time.dispose();drift.dispose()},
    draw(scene,live,p,pose,w,h,reduced=false,eco=false){
      const a=live.metric==='drift'?null:live
      const b=a?live.other:live
      // Keep the true recorded positions. Where two trajectories overlap
      // use both colours on one shell, with separate labels and clocks.
      const overlap=a&&b&&a.variant===b.variant&&Math.abs(a.a-b.a)<.42&&Math.abs(a.b-b.b)<.17
      const distinct=!!(a&&b&&!overlap)
      if(live.showName!==false)camera.updateMatrixWorld()
      time.draw(scene,a,p,pose,w,h,parent,null,overlap,distinct,overlap?Math.max(a.recoveryFx||0,b.recoveryFx||0):a?.recoveryFx,reduced,eco)
      drift.draw(scene,b,p,pose,w,h,parent,time,overlap,distinct,overlap?0:b?.recoveryFx,reduced,eco)
      if(u.rideStats){
        // Bits 0/1 are Time/Drift poses and 2/3 are the local fallbacks.
        u.rideStats.mask=(a?1:0)|(b?2:0)|(a?.tape.reference?4:0)|(b?.tape.reference?8:0)
      }
    }
  }
}

function slot(u,camera,id,crests,crestSlot,at,projectOptics,compactOptics){
  const smoke=createGhostDriftSmoke(at,u.pcHeavyEffects)
  const tag=document.createElement('span')
  tag.id=id
  tag.className='recordPlate'
  tag.hidden=true
  let metric
  const badge=document.createElement('small')
  const nick=document.createElement('span')
  tag.append(badge,nick)
  let car,practice,official,tape
  const anchor=new Vector3(),bodyPoint=new Vector3(),roofPoint=new Vector3(),screen={}
  let fit,lastCompact=false,jet,jetRoot,jetTape,jetTime
  function stopJet(){
    if(!jetTape)return
    jet.retire();jetRoot.removeFromParent();jetTape=null
  }
  function flight(scene,live,reduced){
    if(!live.nitro||!car.visible)return stopJet()
    if(!jet){jetRoot=new Group();jet=makeEffects(jetRoot,true)}
    if(jetRoot.parent!==scene)scene.add(jetRoot)
    const now=live.filmMs||0,changed=live.tape!==jetTape||now<jetTime||now-jetTime>250
    jet.update(car,live,changed?0:(now-jetTime)*.001,false,reduced,false,true,u.submerged?.value||0,false,live.nitro,changed)
    jetTime=now;jetTape=live.tape
  }
  function release(model){
    if(!model)return
    releaseGhostFinish(model)
    model.userData.release()
  }
  function park(){
    smoke.retire()
    stopJet()
    // The label may reuse its DOM and shell, not the parked recording.
    tape=null
    crests?.hide(crestSlot)
    api.anchor=null
    if(car){
      car.visible=false
      // Hidden objects still participate in Three's matrix-world walk.
      // Keep the prepared shell and buffers, but not a parked scene subtree.
      if(car.parent)car.removeFromParent()
    }
    if(!tag.hidden)tag.hidden=true
  }
  function select(model){
    if(car===model)return
    car?.removeFromParent()
    car=model
  }
  function prepare(shape,category,local){
    if(practice?.shape===shape)return select(practice.model)
    if(official?.shape===shape){
      // A downloaded run can use the same car as the local line.
      if(local){
        release(practice?.model)
        practice=official
        official=null
        return select(practice.model)
      }
      return select(official.model)
    }
    const trace=u.rideStats,start=trace?performance.now():0
    // Keep the common local reference through official arrivals and board
    // refreshes. An older title is not a third resident per render slot.
    const previous=local?practice:official
    release(previous?.model)
    const model=makeCar(0xff674f,'hero',shape,u)
    applyGhostFinish(model,null,true)
    // Keep sunset stripes stable even as the bodies pass one another.
    const body=model.children[0].children[0],material=body.material
    material.defines.SOLID_COAT=1
    material.transparent=true
    echoPaint(model,true)
    material.uniforms.replay.value=category==='drift'?2:1
    if(trace){trace.ghostMs+=performance.now()-start;trace.ghostPrep++}
    body.onBeforeRender=()=>{if(u.rideStats)u.rideStats.ghosts++}
    if(local)practice={shape,model}
    else official={shape,model}
    select(model)
  }
  function warm(shape,category){
    if(!car)prepare(shape,category,true)
  }
  function draw(scene,live,p,pose,w,h,root,other,overlap,distinct,remaining,reduced,eco){
    api.anchor=null
    if(!live||Math.abs(live.gap)>142)return park()
    prepare(live.tape.variant??live.variant,live.metric,live.tape.reference||live.tape.personal)
    const look=live.tape.appearance
    applyGhostFinish(car,look,true)
    car.children[0].children[0].material.uniforms.replay.value=look?4:!other&&overlap?3:other?2:1
    const distance=Math.abs(live.gap)
    if(car.parent!==scene)scene.add(car)
    const lateral=live.separation
    const alpha=Math.min(.96,.13+.17*lateral,(142-distance)*.029)
    if(pose){
      pose(car,live,p.s,live.rack,0,alpha)
      if(!car.visible){smoke.retire();stopJet();crests?.hide(crestSlot);return conceal()}
    }else{
      car.visible=true
      car.userData.coverage.set(0,alpha)
      car.position.set(p.x+wrap(live.x-p.x),live.altitude,p.z+wrap(live.z-p.z))
      car.userData.drive(live.rack.angle??live.steer,live.rack.frontSpin,live.brake,live.roll,0,live.rack.rearSpin)
      const bank=live.banked?live.bank||0:0
      if(live.tumbleRoll||live.tumblePitch){
        // Moving City pass rivals come from ridgePoint, with its tangent,
        // slope and clearance ABOVE this deck (never altitude above sea).
        const grade=live.grade||0
        chassisPose(car,live,car.position.x,live.altitude,car.position.z,live.airPitch,-live.azimuth,bank,
          live.airPitch,live.airY,undefined,live.tumbleRoll,live.tumblePitch,
          live.banked?live.gx:(live.fx||0)*grade,live.banked?live.gz:(live.fz||0)*grade)
      }else car.rotation.set(live.airPitch,-live.azimuth,bank,'YXZ')
    }
    car.userData.shadow.visible=false
    if(overlap&&other?.anchor){
      // These two titles are painted on one car. Both labels must refer
      // to that visible body, not the suppressed second trajectory.
      car.visible=false
      anchor.copy(other.anchor)
    }else car.getWorldPosition(anchor)
    api.anchor=anchor
    flight(scene,live,reduced)
    smoke.update(scene,live,p,{time:live.filmMs,source:live.tape,epoch:live.cuts,onRoad:!!pose,
      enabled:car.visible,eco,reduced,opacity:alpha,wet:u.submerged?.value||0})
    crests?.draw(scene,crestSlot,car,remaining,reduced)
    // When two cars draw in the same view, both need their own name.
    // Otherwise the only visible plate looks like it belongs to its neighbor.
    const compact=compactOptics()
    if(live.showName===false||(!distinct&&(lateral<2.25||distance>117))||
      !ghostPlateAnchor(anchor,camera,w,h,bodyPoint,roofPoint,screen,crests?.labelHeight(overlap?4:crestSlot,1.85),projectOptics,compact))return conceal()
    const holder=root||document.getElementById('hud')
    if(tag.parentNode!==holder){
      tag.id=root?.previousElementSibling?.classList.contains('duoSide')?id+'P2':id
      holder.append(tag)
    }
    if(tape!==live.tape||metric!==live.metric){
      tape=live.tape
      metric=tag.dataset.metric=live.metric
      const code=metric==='both'?'Time + Drift':metric==='time'?'Time':'Drift'
      badge.textContent=code
      tag.setAttribute('aria-label',code+
        (tape.personal?' personal best · ':tape.reference?' reference · ':' world record · ')+tape.leader.name)
      nick.textContent=tape.personal?'PB · '+tape.leader.name:tape.leader.name
    }
    if(lastCompact!==compact){tag.classList.toggle('compactLensPlate',compact);lastCompact=compact}
    const x=screen.x,y=stackGhostPlate(x,screen.y,other)
    if(y<24)return conceal()
    if(metric==='both'&&screen.fit<96)return conceal()
    if(fit!==screen.fit){
      fit=screen.fit
      tag.style.maxWidth=fit+'px'
    }
    if(tag.hidden||api.x!==x||api.y!==y){
      api.x=x;api.y=y
      tag.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)'
    }
    if(tag.hidden)tag.hidden=false
  }
  function conceal(){if(!tag.hidden)tag.hidden=true}
  function dispose(){
    smoke.dispose()
    stopJet()
    for(const mesh of jetRoot?.children??[]){mesh.geometry.dispose();mesh.material.dispose()}
    release(practice?.model)
    release(official?.model)
    car=practice=official=tape=null
    tag.remove()
  }
  const api={park,warm,draw,dispose,anchor:null,x:0,y:0,get visible(){return !tag.hidden}}
  return api
}
