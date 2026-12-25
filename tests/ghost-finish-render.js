import {Scene,PerspectiveCamera,WebGLRenderer} from 'three'
import {leaderCar} from '../src/leader-car.js'
import {ghostFinishSource} from '../src/ghost-finish-capture.js'
import {saveDesign} from '../src/vinyl-book.js'
import {setNitroLook} from '../src/nitro-looks.js'

export function finishFrameProof(){
  const scene=new Scene(),camera=new PerspectiveCamera(35,1.8,.1,100),ghost=leaderCar({},camera)
  camera.position.set(5,2.4,6);camera.lookAt(0,.5,0);camera.updateMatrixWorld()
  const render=new WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
  render.setSize(360,200);render.setClearColor(0x16121c)
  const saved={variant:1,plate:'NOVA',tunes:[null,{paint:2,rim:2,stripe:false,coat:0x228844,kit:0x900}]}
  setNitroLook(saved,1,{color:0x33ffaa,effect:'stars'})
  const take=ghostFinishSource(saved),plain=take(1)
  saved.tunes[1].ink=saveDesign(1,[[27,0,500,500,125,0,16777215],[27,1,500,500,125,0,16777215],[16,3,480,500,80,0,0xff8844,'НОЧЬ']])
  const inked=take(1),input={x:0,z:0},pose={variant:1,metric:'time',gap:0,separation:9,a:0,b:0,x:0,z:0,
    altitude:0,rack:{frontSpin:0,rearSpin:0},steer:0,roll:0,brake:0,airPitch:0,azimuth:0,v:24,filmMs:0,showName:false}
  function frame(appearance,nitro=0){
    pose.nitro=nitro;pose.filmMs+=50
    if(pose.tape?.appearance!==appearance||!pose.tape)pose.tape={variant:1,appearance,leader:{name:'Example'}}
    ghost.draw(scene,pose,input,null,360,200)
    render.render(scene,camera)
    const gl=render.getContext(),p=new Uint8Array(360*200*4)
    gl.readPixels(0,0,360,200,gl.RGBA,gl.UNSIGNED_BYTE,p)
    return {p,calls:render.info.render.calls,ink:scene.children[0].children[0].children[0].material.uniforms.inked.value}
  }
  function delta(a,b){
    let n=0
    for(let i=0;i<a.p.length;i+=4)if(a.p[i]!==b.p[i]||a.p[i+1]!==b.p[i+1]||a.p[i+2]!==b.p[i+2])n++
    return n
  }
  try{
    const archive=frame(null),real=frame(plain),vinyl=frame(inked),boost=frame(inked,1),off=frame(inked),old=frame(null)
    return {bodyPixels:delta(archive,real),decalPixels:delta(real,vinyl),jetPixels:delta(boost,off),
      restoredPixels:delta(archive,old),idleDraws:real.calls,boostDraws:boost.calls,ink:[real.ink,vinyl.ink,old.ink],
      kit:inked.kit,nitro:inked.nitroLook}
  }finally{ghost.dispose();render.dispose()}
}
