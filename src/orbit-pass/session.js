import * as T from 'three'
import {OrbitRun} from './engine.js'
import {orbitTrack} from './track.js'
import {makeOrbitView} from './view.js'
import {makeOrbitOverlay} from './overlay.js'

const tick=1/120,maxFrame=8*tick,maxPixels=920000

export function openOrbitSession(renderer,leave,onClear=()=>{},{standalone=false}={}){
  const run=new OrbitRun(orbitTrack)
  const {scene,camera,update,dispose:freeScene}=makeOrbitView(orbitTrack)
  let overlay
  try{
    overlay=makeOrbitOverlay({
      length:orbitTrack.finish,standalone,
      start:()=>run.start(),retry:()=>{overlay.resetInput?.();run.retry();run.start()},leave
    })
  }catch(error){freeScene();throw error}

  // The host renderer's default framebuffer intentionally has no depth.
  // Borrow the single WebGL context, give this scene its own depth target,
  // then present one textured quad through the default framebuffer.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false})
  target.texture.colorSpace=T.LinearSRGBColorSpace
  const screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,2)
  eye.position.z=1
  const geometry=new T.PlaneGeometry(2,2)
  const paint=new T.MeshBasicMaterial({map:target.texture,depthTest:false,depthWrite:false,toneMapped:false})
  const quad=new T.Mesh(geometry,paint)
  quad.frustumCulled=false
  screen.add(quad)
  const size=new T.Vector2(),viewport={width:1,height:1}
  let previous=null,elapsed=0,closed=false,cleared=false
  let snapshot=run.snapshot
  function suspend(){
    previous=null
    elapsed=0
    overlay.resetInput?.()
  }
  function frame(now){
    if(closed)return
    const dt=previous===null?0:Math.min(maxFrame,Math.max(0,(now-previous)/1000))
    previous=now
    elapsed=Math.min(maxFrame,elapsed+dt)
    const input=overlay.input()
    while(elapsed+1e-8>=tick){
      run.step(tick,input)
      elapsed=Math.max(0,elapsed-tick)
    }
    snapshot=run.snapshot
    overlay.update(snapshot)
    if(snapshot.status==='finished'&&!cleared){cleared=true;onClear()}

    renderer.getDrawingBufferSize(size)
    const scale=Math.min(1,Math.sqrt(maxPixels/Math.max(1,size.x*size.y)))
    viewport.width=Math.max(1,Math.round(size.x*scale))
    viewport.height=Math.max(1,Math.round(size.y*scale))
    if(target.width!==viewport.width||target.height!==viewport.height)
      target.setSize(viewport.width,viewport.height)
    update(snapshot,dt,viewport)

    const oldTarget=renderer.getRenderTarget(),autoClear=renderer.autoClear
    try{
      renderer.autoClear=true
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.render(screen,eye)
    }finally{
      renderer.setRenderTarget(oldTarget)
      renderer.autoClear=autoClear
    }
  }
  function dispose(){
    if(closed)return
    closed=true
    overlay.destroy()
    freeScene()
    target.dispose()
    geometry.dispose()
    paint.dispose()
  }
  return {frame,suspend,dispose,report:()=>({...snapshot,length:orbitTrack.finish})}
}
