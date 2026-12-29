import * as T from 'three'
import {makeCar} from '../../../../../../src/cars.js'

// Only the source lamp pass, just before post processing, in linear RGBA8.
// Uses the actual object's original material, Three renderer and blend state.
export function capture(){
  const width=192,height=64,renderer=new T.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:false})
  renderer.setSize(width,height,false);renderer.toneMapping=T.NoToneMapping
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
  const target=new T.WebGLRenderTarget(width,height,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true})
  target.texture.colorSpace=T.LinearSRGBColorSpace
  const rgb=[14/255,19/255,22/255],alpha=32/255
  renderer.setRenderTarget(target);renderer.setClearColor(new T.Color(...rgb),alpha)
  const camera=new T.OrthographicCamera(-1.25,1.25,.25,-.25,.1,10)
  const cases=[]
  try{
    for(let id=0;id<33;id++){
      if(id===31)continue
      const car=makeCar(0xffffff,'hero',id,{},true),scene=new T.Scene()
      try{
        let lamp
        car.traverse(o=>{if(o.isMesh && o.material.isMeshBasicMaterial && o.material.vertexColors){if(lamp)throw Error('multiple halos');lamp=o}})
        if(!lamp||lamp.material.blending!==T.AdditiveBlending || lamp.material.depthWrite || !lamp.material.depthTest ||
          lamp.material.side!==T.FrontSide || lamp.material.premultipliedAlpha || lamp.material.fog || !lamp.material.transparent)throw Error('lamp material changed')
        // Isolate only this real source draw; keep the car alive for drive().
        car.updateMatrixWorld(true);scene.attach(lamp);lamp.geometry.computeBoundingBox()
        const bounds=lamp.geometry.boundingBox,center=bounds.getCenter(new T.Vector3())
        camera.position.set(0,center.y,center.z+3);camera.lookAt(0,center.y,center.z);camera.updateMatrixWorld()
        const mvp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(lamp.matrixWorld)
        for(const [brake,coverage] of [[0,1],[1,1],[.3,.5],[1,0]]){
          car.userData.coverage.set(0,coverage);car.userData.drive(0,0,brake)
          if(Math.abs(lamp.material.opacity-(.57+.41*brake)*coverage)>1e-12)throw Error('source opacity changed')
          renderer.render(scene,camera)
          const b=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(target,0,0,width,height,b)
          const background=Array.from(b.subarray(0,4))
          const pixels=[]
          for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
            const offset=4*(y*width+x)
            if(b[offset]>background[0]+2)pixels.push({x,y,r:b[offset]})
          }
          if(coverage && pixels.length<8 || !coverage && pixels.length)throw Error('unexpected footprint '+id)
          // Verify one background and deterministic points spread across the
          // interior, not a crop specifically chosen to match Metal.
          pixels.sort((a,b)=>a.r-b.r||a.y-b.y||a.x-b.x)
          const locations=[[0,0],[width-1,height-1]]
          for(let n=0;n<Math.min(24,pixels.length);n++){
            const p=pixels[Math.floor((n+.5)*pixels.length/24)]
            locations.push([p.x,p.y])
          }
          cases.push({vehicle:id,brake,coverage,glClipFromModel:mvp.toArray().map(Math.fround),
            background,visible:pixels.length,samples:locations.map(([x,y])=>[x,y,...b.slice((y*width+x)*4,(y*width+x)*4+4)])})
        }
      }finally{car.userData.release()}
    }
    return {schema:1,width,height,clear:[...rgb,alpha],sourceTree:'bdbde5d7dbbece7035d350a02891de8e59e17daf',
      threeRevision:T.REVISION,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),cases}
  }finally{target.dispose();renderer.dispose()}
}
