import {Scene,PerspectiveCamera,WebGLRenderer} from 'three'
import {PassGhosts} from '../src/pass-ghosts.js'
import {leaderCar} from '../src/leader-car.js'

// Render the exact same sampled car twice (same model, recorded pose and
// metric) with different provenance. The world pixels are allowed no cosmetic
// variation; the projected DOM name is the only expected difference.
export function ghostAppearance(trace){
  const root=document.getElementById('hud')
  const renderer=new WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
  const scene=new Scene(),camera=new PerspectiveCamera(65,2,.1,500)
  camera.position.set(0,2,8)
  renderer.setPixelRatio(1)
  renderer.setSize(400,200)
  const ghost=leaderCar({},camera)
  const sample=clip=>{
    const elapsed=3000,spot=clip.sample(elapsed,{})
    const run={active:true,index:clip.index,direction:clip.direction,lap:0,elapsed,previous:spot.a-18}
    const pack=new PassGhosts()
    pack.time=clip
    const player={s:run.previous,x:0},live=pack.pace({player},run)
    function place(shell,live,start,rack,lo,hi){
      shell.visible=true
      shell.position.set(live.x,live.airY||0,-(live.s-start))
      shell.rotation.y=live.yaw
      shell.userData.coverage.set(lo,hi)
      shell.userData.drive(rack.angle,rack.frontSpin,live.brake,live.roll,live.pitch,rack.rearSpin)
    }
    ghost.draw(scene,live,player,place,400,200)
    renderer.render(scene,camera)
    const gl=renderer.getContext(),pixels=new Uint8Array(4*400*200)
    gl.readPixels(0,0,400,200,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let painted=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]||pixels[i+1]||pixels[i+2])painted++
    const tag=root.querySelector('#ghostPlate'),mat=scene.children[0].children[0].children[0].material
    return {visible:!tag.hidden,attr:tag.getAttribute('aria-label'),name:tag.lastChild.textContent,
      badge:tag.firstChild.textContent,class:tag.className,color:getComputedStyle(tag).color,
      image:renderer.domElement.toDataURL(),transparent:mat.transparent,draws:renderer.info.render.calls,painted}
  }
  try{
    const {image:officialImage,...official}=sample(trace)
    const {image:humanImage,...human}=sample({...trace,official:undefined,leader:{...trace.leader,name:'Circuit Driver'}})
    return {official,human,samePixels:officialImage===humanImage}
  }finally{ghost.dispose();renderer.dispose()}
}
