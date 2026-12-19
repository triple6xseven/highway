import {Vector3} from 'three'
import {makeCar} from './cars.js'
import {wrap} from './city/grid.js'

export function echoPaint(car,echo,prepare=true){
  // The light mesh is a child of the suspended body. Suppress it on
  // replays, with a luminous cyan edge and screen-space scanlines instead.
  const body=car.children[0].children[0]
  body.children[0].visible=!echo
  if(prepare){
    const mat=body.material
    if(!mat.uniforms.replay){
      mat.uniforms.replay={value:0}
      mat.fragmentShader='uniform float replay;\n'+mat.fragmentShader.replace(
        '#include <tonemapping_fragment>',`
        if(replay>.5){
          float band=mod(gl_FragCoord.y,5.);
          if(band<1.) discard;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.09,.91,1.),.38)
            +vec3(.08,.52,.56)*(rim+step(4.,band)*.35);
        }
        #include <tonemapping_fragment>`)
    }
    mat.uniforms.replay.value=echo?1:0
  }
}

// One optional, non-colliding car. It takes no multiplayer seat and has
// no particle system, contact shadow, headlights or challenge triggers.
export function leaderCar(u,camera){
  const tag=document.createElement('span')
  tag.id='ghostPlate'
  tag.hidden=true
  let car,variant,tape
  const point=new Vector3()
  function park(){
    if(car)car.visible=false
    if(!tag.hidden)tag.hidden=true
  }
  function draw(scene,live,p,pose,w,h){
    if(!live||Math.abs(live.gap)>142)return
    if(!tag.isConnected)document.getElementById('hud').append(tag)
    if(!car||variant!==live.variant){
      car?.userData.release()
      variant=live.variant
      car=makeCar(0x71dada,'hero',variant,u)
      car.userData.customize(0x41bdbc,true,0xeafdfa,'WORLD')
      echoPaint(car,true)
    }
    if(tape!==live.tape){
      tape=live.tape
      tag.textContent='#1  ·  '+tape.leader.name
    }
    const distance=Math.abs(live.gap)
    if(car.parent!==scene)scene.add(car)
    const lateral=live.separation
    const alpha=Math.min(.87,.22+.18*lateral,(142-distance)*.029)
    if(pose){
      pose(car,live,p.s,live.rack,0,alpha)
      if(!car.visible)return
      camera.updateMatrixWorld()
    }else{
      car.visible=true
      car.userData.coverage.set(0,alpha)
      car.position.set(p.x+wrap(live.x-p.x),live.altitude,p.z+wrap(live.z-p.z))
      car.rotation.set(live.airPitch,-live.azimuth,0,'YXZ')
      car.userData.drive(live.steer,live.rack.frontSpin,live.brake,live.roll,0,live.rack.rearSpin)
    }
    car.userData.shadow.visible=false
    if(lateral<2.8)return
    point.copy(car.position)
    point.y+=1.85
    point.project(camera)
    if(point.z>1||point.z<0||Math.abs(point.x)>.92||point.y>.7||point.y<-.4)return
    tag.hidden=false
    tag.style.transform='translate3d('+Math.round((1+point.x)*w*.5)+'px,'+Math.round((1-point.y)*h*.5)+'px,0) translate(-50%,-100%)'
  }
  return {park,draw}
}
