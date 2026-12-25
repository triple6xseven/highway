import {Matrix4,Mesh,InstancedMesh,InstancedBufferAttribute,ShaderMaterial,Vector3,Vector4,DynamicDrawUsage} from 'three'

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
const shutter=1/30,maxMetres=2.4,maxPixels=18,minPixels=1.5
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
function batchMesh(source,row,roadBatch=false){
  const mat=source?.material
  if(!(source?.isInstancedMesh&&source.visible&&Number.isInteger(row)&&row>=0&&row<source.count&&
    mat?.isShaderMaterial&&!mat.transparent&&mat.depthTest&&mat.depthWrite&&
    main.test(mat.fragmentShader)&&main.test(mat.vertexShader)&&!('pcShutterTap' in mat.uniforms)&&
    !source.instanceColor&&!source.morphTexture))return false
  const attributes=source.geometry.attributes
  if(!roadBatch)return Object.values(attributes).every(a=>!a.isInstancedBufferAttribute&&!a.data?.isInstancedInterleavedBuffer)
  // Ordinary Highway traffic compacts rows on each frame. Only its known
  // float metadata layout is supported; a partially dissolved row cannot
  // safely be partitioned again into shutter samples.
  const layout={livery:4,hwOpacity:1}
  for(const name in attributes){
    const a=attributes[name]
    if(a.data?.isInstancedInterleavedBuffer)return false
    if(a.isInstancedBufferAttribute&&!(layout[name]===a.itemSize&&a.meshPerAttribute===1&&
      a.count>=source.count&&!a.normalized&&a.array instanceof Float32Array))return false
  }
  for(const name in layout)if(!attributes[name]?.isInstancedBufferAttribute)return false
  const opacity=attributes.hwOpacity,livery=attributes.livery
  if(opacity.getX(row)!==1)return false
  for(let i=0;i<4;i++)if(!Number.isFinite(livery.array[row*4+i]))return false
  return true
}
function rowGeometry(source){
  // Private vertex/index copies prevent disposal of a motion sample from
  // invalidating a live fleet VAO. Only a single selected row is retained
  // in the dynamic per-instance attributes, shared among its three taps.
  const geometry=source.geometry.clone()
  for(const [name,attribute] of Object.entries(source.geometry.attributes))if(attribute.isInstancedBufferAttribute)
    geometry.setAttribute(name,new InstancedBufferAttribute(new Float32Array(attribute.itemSize),attribute.itemSize)
      .setUsage(DynamicDrawUsage))
  return geometry
}
function copyRow(source,geometry,row){
  for(const name of ['livery','hwOpacity']){
    const from=source.geometry.attributes[name],to=geometry.attributes[name],offset=row*from.itemSize
    let changed=false
    for(let i=0;i<from.itemSize;i++){
      const value=from.array[offset+i]
      if(to.array[i]!==value){to.array[i]=value;changed=true}
    }
    if(changed)to.needsUpdate=true
  }
}

function derive(base,tap,mode){
  const uniforms={...base.uniforms,pcShutterTap:{value:tap}}
  let vertexShader=base.vertexShader,fragmentShader=base.fragmentShader.replace(main,mask)
  if(mode!=='road'){
    // City traffic reconstructs face normals using dFdx/dFdy(v), and close
    // cars use derivatives for print and coat filtering. Discarding before
    // those evaluations leaves derivatives undefined on a 2x2 shutter tile.
    const currentBatch=(mode==='batch'||mode==='roadBatch')&&tap===0
    const rowGuard=currentBatch?'pcShutterInstance==pcShutterRow&&':''
    fragmentShader='uniform float pcShutterTap;\n'+base.fragmentShader.replace(/}\s*$/, `
      vec2 pcCell=mod(floor(gl_FragCoord.xy),2.);
      if(${rowGuard}mod(2.*pcCell.x+3.*pcCell.y,4.)!=pcShutterTap)discard;
    }`)
    if(currentBatch){
      // Full City traffic batch at current time. Only one selected row uses
      // shutter sample zero; all unrelated rows retain every pixel.
      uniforms.pcShutterRow={value:-1}
      vertexShader='flat varying int pcShutterInstance;\n'+vertexShader.replace(main,'$& pcShutterInstance=gl_InstanceID;')
      fragmentShader='flat varying int pcShutterInstance; uniform int pcShutterRow;\n'+fragmentShader
    }
  }
  const material=new ShaderMaterial({name:'Highway object shutter',defines:base.defines,uniforms,vertexShader,fragmentShader,
    side:base.side,fog:base.fog,toneMapped:base.toneMapped,depthTest:true,depthWrite:true})
  if(mode==='roadBatch'){
    // fadeBatch installs its coverage interface at compile time. Keep that
    // hook in both the current full batch and private one-row samples, so
    // unrelated rows still dissolve exactly as in the stock material.
    material.onBeforeCompile=(shader,renderer)=>base.onBeforeCompile.call(base,shader,renderer)
    material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-road-shutter'
  }
  return material
}
function sampleMesh(source,material,batch=false,geometry=source.geometry){
  // Keep the source vertex/index streams; cloned wheel matrices are private
  // so retiring the feature never disposes a live wheel's instance buffer.
  const sample=source.isInstancedMesh?new InstancedMesh(geometry,material,batch?1:source.instanceMatrix.count):new Mesh(geometry,material)
  if(sample.isInstancedMesh)sample.instanceMatrix.setUsage(DynamicDrawUsage)
  sample.visible=false;sample.matrixAutoUpdate=false;sample.frustumCulled=false;sample.renderOrder=source.renderOrder
  return sample
}

export function createObjectMotionBlur(scene,at,{capacity=3,worldPeriod=0}={}){
  capacity=Number.isFinite(capacity)?Math.max(1,Math.min(8,Math.trunc(capacity))):3
  const period=Number.isFinite(worldPeriod)&&worldPeriod>0?worldPeriod:0
  const wrapDistance=d=>period?d-period*Math.floor(d/period+.5):d
  const slots=Array.from({length:capacity},()=>({seen:0,parts:[],materials:new Map(),prior:null}))
  const from=new Vector3(),to=new Vector3(),centre=new Vector3(),delta=new Vector3(),a=new Vector4(),b=new Vector4()
  const inverse=new Matrix4(),clip=new Matrix4(),m=new Matrix4(),rowPose=new Matrix4(),rowWorld=new Matrix4(),instance=new Matrix4(),rowInverse=new Matrix4(),rowDelta=new Vector3()
  const claimed=new Set()
  let frame=0,active=false,origin=0,elapsed=0,width=0,height=0
  function restore(slot){
    for(const part of slot.parts){
      if(part.source.material===part.taps[0])part.source.material=part.base
      for(const sample of part.samples)sample.visible=false
    }
  }
  function retire(slot){
    restore(slot)
    for(const part of slot.parts){
      for(const sample of part.samples){sample.removeFromParent();if(sample.isInstancedMesh)sample.dispose()}
      part.privateGeometry?.dispose()
    }
    for(const mats of slot.materials.values())for(const mat of mats)mat.dispose()
    slot.parts.length=0;slot.materials.clear();slot.prior=null;slot.seen=0
  }
  function end(){
    if(active)for(const slot of slots){if(slot.seen!==frame)retire(slot);else restore(slot)}
    active=false;claimed.clear()
  }
  function dispose(){for(const slot of slots)retire(slot);active=false;claimed.clear()}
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
    return observePose(index,model,actor,owner,epoch,'road')
  }
  function observeWorld(index,model,actor,owner,epoch=0){
    return observePose(index,model,actor,owner,epoch,'world')
  }
  // The City traffic shader consumes the actual WORLD coordinates of the
  // instance matrix's xyz, with palette/brake metadata in spare w entries.
  // One moving actor per source batch; the caller selects it by stable ID.
  function observeInstanceWorld(index,source,row,actor,owner,epoch=0){
    return observePose(index,source,actor,owner,epoch,'batch',row)
  }
  function observeInstanceRoad(index,source,row,actorRoad,owner,epoch=0){
    return observePose(index,source,actorRoad,owner,epoch,'roadBatch',row)
  }
  function observePose(index,model,actor,owner,epoch,mode,row){
    if(!active||!slots[index])return 0
    const slot=slots[index],previous=slot.prior,roadBatch=mode==='roadBatch',batch=mode==='batch'||roadBatch,road=mode==='road'||roadBatch
    if(claimed.has(model))return 0
    const air=actor?.airY??0
    if(!model?.visible||!actor||actor.alive===false||
        !(road?[actor.s,actor.x,air]:[actor.x,actor.y,actor.z]).every(Number.isFinite)||
        batch&&!batchMesh(model,row,roadBatch)){retire(slot);return 0}
    if(slot.seen===frame)return 0
    claimed.add(model)
    const prior=slot.prior=road?{s:actor.s,x:actor.x,air,model,owner,epoch,mode}:
      {x:actor.x,y:actor.y,z:actor.z,model,owner,epoch,mode}
    const consecutive=slot.seen===frame-1
    slot.seen=frame
    // LOD swaps, packet warps, reappearing actors and dropped frames must
    // not inherit another object's previous pose. Skip screen-door fades,
    // which already partition the current close/far model between pixels.
    if(!previous||!consecutive||previous.model!==model||previous.owner!==owner||previous.epoch!==epoch||previous.mode!==mode){
      if(slot.parts.length){retire(slot);slot.prior=prior;slot.seen=frame}
      return 0
    }
    const coverage=model.userData.coverage
    if(!batch&&(!coverage||coverage.x!==0||coverage.y!==1))return 0
    let motion
    if(road){
      motion=Math.hypot(previous.s-prior.s,previous.x-prior.x,previous.air-prior.air)
      if(!(motion>.02&&motion<elapsed*180+.3))return 0
      // The highway frame follows the player's station. Both samples are
      // evaluated under the CURRENT origin and road basis.
      at(previous.s-origin,previous.x,from);from.y+=previous.air
      at(prior.s-origin,prior.x,to);to.y+=prior.air
      delta.subVectors(from,to)
    }else{
      // The City wraps x/z through a square world; both positions use the
      // nearest physical image. Current model pose still determines the
      // shutter's actual location, not the previous camera position.
      delta.set(wrapDistance(previous.x-prior.x),previous.y-prior.y,wrapDistance(previous.z-prior.z))
      motion=delta.length()
      if(!(motion>.02&&motion<elapsed*180+.3))return 0
    }
    const distance=delta.length()
    if(!(distance>.02&&Number.isFinite(distance)))return 0
    model.updateWorldMatrix(true,true)
    let pose=model.matrixWorld,halfX=1,halfZ=2.25,bodyY=.7
    if(batch){
      model.getMatrixAt(row,rowPose)
      // These are affine coordinates for projection, not spare matrix
      // metadata used by the City traffic vertex shader.
      const e=rowPose.elements
      e[3]=e[7]=e[11]=0;e[15]=1
      pose=roadBatch?rowWorld.multiplyMatrices(model.matrixWorld,rowPose):rowPose
      if(!model.geometry.boundingBox)model.geometry.computeBoundingBox()
      const box=model.geometry.boundingBox
      halfX=Math.max(Math.abs(box.min.x),Math.abs(box.max.x))
      halfZ=Math.max(Math.abs(box.min.z),Math.abs(box.max.z))
      bodyY=(box.max.y+box.min.y)*.5
      if(!Number.isFinite(halfX+halfZ+bodyY))return 0
    }
    centre.setFromMatrixPosition(pose);centre.y+=batch?bodyY:.8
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
        centre.set(i&1?-halfX:halfX,bodyY,i&2?-halfZ:halfZ).applyMatrix4(pose)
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
    const current=batch?[model]:sources(model)
    if(!current)return 0
    const same=slot.parts.length===current.length&&slot.parts[0]?.batch===batch&&slot.parts.every((part,i)=>part.source===current[i]&&part.base===current[i].material&&part.geometry===current[i].geometry)
    if(!same){
      retire(slot);slot.seen=frame;slot.prior=prior
      for(const source of current){
        const base=source.material
        let taps=slot.materials.get(base)
        if(!taps){taps=[0,1,2,3].map(tap=>derive(base,tap,mode));slot.materials.set(base,taps)}
        const privateGeometry=roadBatch?rowGeometry(source):null
        const samples=taps.slice(1).map(mat=>sampleMesh(source,mat,batch,privateGeometry??source.geometry));scene.add(...samples)
        slot.parts.push({source,base,taps,samples,batch,geometry:source.geometry,privateGeometry})
      }
    }
    delta.multiplyScalar(exposure/3)
    for(const {source,taps,samples,privateGeometry} of slot.parts){
      source.material=taps[0]
      if(batch)taps[0].uniforms.pcShutterRow.value=row
      if(privateGeometry){
        copyRow(source,privateGeometry,row)
        const e=rowInverse.copy(source.matrixWorld).invert().elements
        rowDelta.set(e[0]*delta.x+e[4]*delta.y+e[8]*delta.z,
          e[1]*delta.x+e[5]*delta.y+e[9]*delta.z,e[2]*delta.x+e[6]*delta.y+e[10]*delta.z)
      }
      for(let i=0;i<samples.length;i++){
        const sample=samples[i],t=i+1
        m.copy(source.matrixWorld);const e=m.elements
        e[12]+=t*delta.x;e[13]+=t*delta.y;e[14]+=t*delta.z
        if(roadBatch){
          // Highway uses modelMatrix * instanceMatrix. Translate the
          // selected row in the source batch's local basis, retaining
          // its steering/slope and the exact stock vertex arithmetic.
          source.getMatrixAt(row,instance)
          const e=instance.elements
          e[12]+=t*rowDelta.x;e[13]+=t*rowDelta.y;e[14]+=t*rowDelta.z
          sample.count=1;sample.setMatrixAt(0,instance);sample.instanceMatrix.needsUpdate=true
          sample.matrix.multiplyMatrices(inverse,source.matrixWorld)
        }else if(batch){
          // The City shader intentionally ignores modelMatrix; move the
          // individual private row itself, preserving paint/brake metadata.
          source.getMatrixAt(row,instance)
          const e=instance.elements
          e[12]+=t*delta.x;e[13]+=t*delta.y;e[14]+=t*delta.z
          sample.count=1;sample.setMatrixAt(0,instance);sample.instanceMatrix.needsUpdate=true
          sample.matrix.identity()
        }else{
          sample.matrix.multiplyMatrices(inverse,m)
          if(sample.isInstancedMesh){sample.count=source.count;sample.instanceMatrix.array.set(source.instanceMatrix.array);sample.instanceMatrix.needsUpdate=true}
        }
        sample.matrixWorldNeedsUpdate=true;sample.visible=true
        // City disables scene.matrixWorldAutoUpdate; these new root samples
        // are created after its usual matrix updates.
        sample.updateMatrixWorld(true)
      }
    }
    return 3*slot.parts.length
  }
  return {begin,observe,observeWorld,observeInstanceWorld,observeInstanceRoad,end,dispose}
}
