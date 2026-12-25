import {Matrix4,Mesh,InstancedMesh,ShaderMaterial,Vector3,Vector4,DynamicDrawUsage} from 'three'

// Four temporal positions, compared at the same camera pose. A 2x2
// ordered sample tile selects exactly one exposure instant per pixel.
// This is an interleaved spatial resolve of a short object-only shutter,
// not a fullscreen convolution: ordinary scene depth testing resolves the
// closest visible surface independently for each sample. It cannot recover
// old occluder motion, subpixel radiance or wheel rotation between two poses.
const mask=`uniform float pcShutterTap;
  void main(){
    vec2 cell=mod(floor(gl_FragCoord.xy),2.);
    if(mod(2.*cell.x+3.*cell.y,4.)!=pcShutterTap)discard;
`
const shutter=1/30,maxMetres=2.4,maxPixels=18,minPixels=1.5,capacity=3
const main=/void\s+main\s*\(\s*\)\s*\{/

function carMesh(source){
  const mat=source?.material
  return source?.isMesh&&source.visible&&mat?.isShaderMaterial&&!mat.transparent&&mat.depthTest&&mat.depthWrite&&
    main.test(mat.fragmentShader)&&!('pcShutterTap' in mat.uniforms)&&(!source.isInstancedMesh||source.count<=4&&!source.instanceColor)
}
function sources(model){
  const body=model.children[0]?.children[0]
  if(!carMesh(body))return null
  const meshes=[body]
  // Far rivals already bake the tyres into the body. Remote close models
  // have one independent four-wheel instance batch; sample that too.
  for(const child of model.children){if(child.isInstancedMesh){if(!carMesh(child))return null;meshes.push(child)}}
  return meshes.length<=2?meshes:null
}
function derive(base,tap){
  return new ShaderMaterial({name:'Highway object shutter',defines:base.defines,uniforms:{...base.uniforms,pcShutterTap:{value:tap}},
    vertexShader:base.vertexShader,fragmentShader:base.fragmentShader.replace(main,mask),
    side:base.side,fog:base.fog,toneMapped:base.toneMapped,depthTest:true,depthWrite:true})
}
function sampleMesh(source,material){
  // Keep the source vertex/index streams; cloned wheel matrices are private
  // so retiring the feature never disposes a live wheel's instance buffer.
  const sample=source.isInstancedMesh?new InstancedMesh(source.geometry,material,source.instanceMatrix.count):new Mesh(source.geometry,material)
  if(sample.isInstancedMesh)sample.instanceMatrix.setUsage(DynamicDrawUsage)
  sample.visible=false;sample.matrixAutoUpdate=false;sample.frustumCulled=false;sample.renderOrder=source.renderOrder
  return sample
}

export function createObjectMotionBlur(scene,at){
  const slots=Array.from({length:capacity},()=>({seen:0,parts:[],materials:new Map(),prior:null}))
  const from=new Vector3(),to=new Vector3(),centre=new Vector3(),delta=new Vector3(),a=new Vector4(),b=new Vector4()
  const inverse=new Matrix4(),clip=new Matrix4(),m=new Matrix4()
  let frame=0,active=false,origin=0,elapsed=0,width=0,height=0
  function restore(slot){
    for(const part of slot.parts){
      if(part.source.material===part.taps[0])part.source.material=part.base
      for(const sample of part.samples)sample.visible=false
    }
  }
  function retire(slot){
    restore(slot)
    for(const part of slot.parts)for(const sample of part.samples){sample.removeFromParent();if(sample.isInstancedMesh)sample.dispose()}
    for(const mats of slot.materials.values())for(const mat of mats)mat.dispose()
    slot.parts.length=0;slot.materials.clear();slot.prior=null;slot.seen=0
  }
  function end(){
    if(active)for(const slot of slots){if(slot.seen!==frame)retire(slot);else restore(slot)}
    active=false
  }
  function dispose(){for(const slot of slots)retire(slot);active=false}
  function begin(camera,station,dt,resolution,enabled,reset=false){
    end()
    if(!enabled){dispose();return false}
    frame++;origin=station;elapsed=dt;width=resolution.x;height=resolution.y
    if(reset||!(dt>0&&dt<=.09)||!Number.isFinite(station)||!(width>0&&height>0)){
      for(const slot of slots){slot.prior=null;slot.seen=0}
      if(!Number.isFinite(station)||!(width>0&&height>0)||!(dt>0&&dt<=.09))return false
    }
    camera.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,false)
    inverse.copy(scene.matrixWorld).invert();clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    active=true
    return true
  }
  function observe(index,model,actor,owner,epoch=0){
    if(!active||!slots[index])return 0
    const slot=slots[index],previous=slot.prior
    const air=actor?.airY??0
    if(!model?.visible||!actor||![actor.s,actor.x,air].every(Number.isFinite)||actor.alive===false){retire(slot);return 0}
    if(slot.seen===frame)return 0
    const prior=slot.prior={s:actor.s,x:actor.x,air,model,owner,epoch}
    const consecutive=slot.seen===frame-1
    slot.seen=frame
    // LOD swaps, packet warps, reappearing actors and dropped frames must
    // not inherit another object's previous pose. Skip screen-door fades,
    // which already partition the current close/far model between pixels.
    if(!previous||!consecutive||previous.model!==model||previous.owner!==owner||previous.epoch!==epoch){
      if(slot.parts.length){retire(slot);slot.prior=prior;slot.seen=frame}
      return 0
    }
    const coverage=model.userData.coverage
    if(!coverage||coverage.x!==0||coverage.y!==1)return 0
    const motion=Math.hypot(previous.s-prior.s,previous.x-prior.x,previous.air-prior.air)
    if(!(motion>.02&&motion<elapsed*180+.3))return 0
    // The highway frame follows the player's station. Both samples are
    // evaluated under the CURRENT origin and road basis, so a moving camera
    // or player rebase alone cannot produce a motion vector for a static car.
    at(previous.s-origin,previous.x,from);from.y+=previous.air
    at(prior.s-origin,prior.x,to);to.y+=prior.air
    delta.subVectors(from,to)
    const distance=delta.length()
    if(!(distance>.02&&Number.isFinite(distance)))return 0
    model.updateWorldMatrix(true,true)
    centre.setFromMatrixPosition(model.matrixWorld);centre.y+=.8
    a.set(centre.x,centre.y,centre.z,1).applyMatrix4(clip)
    b.set(centre.x+delta.x,centre.y+delta.y,centre.z+delta.z,1).applyMatrix4(clip)
    // Near clipping, offscreen and teleport cases need no exposure mesh.
    if(!(a.w>2&&b.w>2)||Math.abs(a.x/a.w)>1.25||Math.abs(a.y/a.w)>1.25||Math.abs(a.z/a.w)>1)return 0
    let exposure=Math.min(1,shutter/elapsed,maxMetres/distance),pixels=0
    // Centre flow vanishes on the optical axis even when a fast car's
    // near silhouette is expanding. Include the four chassis corners.
    // Perspective interpolation is rational, not linear in screen space:
    // for a fractional world offset f, screen displacement is multiplied
    // by f*w1/((1-f)*w0+f*w1). Solve that inequality for the pixel cap.
    for(let i=-1;i<4;i++){
      if(i>=0){
        centre.set(i&1?-1:1,.7,i&2?-2.25:2.25).applyMatrix4(model.matrixWorld)
        a.set(centre.x,centre.y,centre.z,1).applyMatrix4(clip)
        b.set(centre.x+delta.x,centre.y+delta.y,centre.z+delta.z,1).applyMatrix4(clip)
        if(!(a.w>1&&b.w>1))return 0
      }
      const shift=.5*Math.hypot(width*(a.x/a.w-b.x/b.w),height*(a.y/a.w-b.y/b.w))
      pixels=Math.max(pixels,shift)
      if(shift>maxPixels){
        const ratio=maxPixels/shift
        exposure=Math.min(exposure,ratio*a.w/((1-ratio)*b.w+ratio*a.w))
      }
    }
    if(!(pixels*exposure>=minPixels))return 0
    const current=sources(model)
    if(!current)return 0
    const same=slot.parts.length===current.length&&slot.parts.every((part,i)=>part.source===current[i]&&part.base===current[i].material&&part.samples[0].geometry===current[i].geometry)
    if(!same){
      retire(slot);slot.seen=frame;slot.prior=prior
      for(const source of current){
        const base=source.material
        let taps=slot.materials.get(base)
        if(!taps){taps=[0,1,2,3].map(tap=>derive(base,tap));slot.materials.set(base,taps)}
        const samples=taps.slice(1).map(mat=>sampleMesh(source,mat));scene.add(...samples)
        slot.parts.push({source,base,taps,samples})
      }
    }
    delta.multiplyScalar(exposure/3)
    for(const {source,taps,samples} of slot.parts){
      source.material=taps[0]
      for(let i=0;i<samples.length;i++){
        const sample=samples[i],t=i+1
        m.copy(source.matrixWorld);const e=m.elements
        e[12]+=t*delta.x;e[13]+=t*delta.y;e[14]+=t*delta.z
        sample.matrix.multiplyMatrices(inverse,m);sample.matrixWorldNeedsUpdate=true;sample.visible=true
        if(sample.isInstancedMesh){sample.count=source.count;sample.instanceMatrix.array.set(source.instanceMatrix.array);sample.instanceMatrix.needsUpdate=true}
      }
    }
    return 3*slot.parts.length
  }
  return {begin,observe,end,dispose}
}
