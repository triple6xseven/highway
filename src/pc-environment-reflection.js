import * as T from 'three'
import {packedWindowStride} from './draw-window.js'

// A frozen, bounded geometry snapshot is rendered one cube face at a time.
// This is an actual environment probe, not the live gameplay scene: the
// selected opaque meshes contribute authored geometry and baked colors with
// simplified shading. The car, water, sky, decals, motion/shadow proxies and
// original material callbacks never enter this private scene.
export const pcReflectionBudget=Object.freeze({size:64,triangles:12000,facesPerFrame:1,sourceTriangles:48000,
  candidateScan:384,passWindows:4096,sources:8,treeRows:256,trees:4,radius:72,faceInterval:1/30,cycleInterval:.55,staleDistance:15,staleTime:1.6})
const B=pcReflectionBudget,structural=new Set([0,1,2,4,5,33])
const linear=new Float32Array(256)
for(let i=0;i<256;i++){const c=i/255;linear[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}
const linearByte=v=>Math.round(255*Math.max(0,Math.min(1,v)))
function visible(mesh,hero,excluded){
  for(let node=mesh;node;node=node.parent)if(!node.visible||node===hero||excluded?.has(node))return false
  return true
}
function opaque(mesh){
  const m=mesh?.material,coverage=m?.uniforms?.coverage?.value
  return mesh?.isMesh&&!mesh.isSkinnedMesh&&!mesh.isBatchedMesh&&!mesh.isReflector&&m&&!Array.isArray(m)&&
    m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.opacity===1&&!m.alphaTest&&!m.alphaHash&&(!coverage||coverage.x===0&&coverage.y===1)
}
function cityTile(mesh){
  const cpu=mesh.userData.source||mesh.geometry
  return !mesh.isInstancedMesh&&mesh.userData.window&&cpu?.userData.compact&&cpu.attributes.tint?.array&&cpu.boundingBox?cpu:null
}
function cityTree(mesh){
  const m=mesh.material
  return mesh.isInstancedMesh&&mesh.count>0&&mesh.geometry.attributes.position?.array&&mesh.geometry.attributes.color?.array&&m.isShaderMaterial&&
    m.vertexShader.includes('v=(instanceMatrix*vec4(position,1.)).xyz;')&&m.fragmentShader.includes('if(dissolve(d,.37*reach,.61*reach))discard;')&&Number.isFinite(m.uniforms.reach?.value)
}
function plain(mesh){
  const m=mesh.material,g=mesh.geometry
  // Explicit ordinary static sources only. A map, shader override, alpha
  // material, custom deformation or instanced ride object is not inferred.
  return !mesh.isInstancedMesh&&m.isMeshBasicMaterial&&!m.map&&!m.alphaMap&&!m.lightMap&&!m.aoMap&&!m.envMap&&
    m.type==='MeshBasicMaterial'&&!Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')&&g?.attributes.position?.array&&g.attributes.position.count<=B.sourceTriangles*3&&
    !(g.morphAttributes.position?.length)&&(!m.vertexColors||g.attributes.color?.array)?g:null
}
function passGeometry(mesh,reach){
  const m=mesh.material,g=mesh.geometry
  // Only the owning pass renderer nominates ordinary static vertex-colored
  // bodies; animated landmarks, music materials and the City deck are never
  // nominated. The distance gate reproduces the opaque radial-fade interval.
  return Number.isFinite(reach)&&reach>0&&!mesh.isInstancedMesh&&m.isMeshBasicMaterial&&m.vertexColors&&
    !m.map&&!m.alphaMap&&!m.lightMap&&!m.aoMap&&!m.envMap&&g?.attributes.position?.array&&g.attributes.color?.array&&
    g.index?.array&&!(g.morphAttributes.position?.length)?g:null
}
function geometryCount(g){const count=g.index?.count??g.attributes.position.count;return Math.floor(Math.max(0,Math.min(count-g.drawRange.start,g.drawRange.count))/3)}
function emptyStats(){return {ready:false,faces:0,completed:0,reused:0,faceDraws:0,snapshotTriangles:0,snapshotSources:0,passSources:0,passWindows:0,passBlocks:0,treeInstances:0,sourceTriangles:0,candidates:0,failures:0,invalidations:0,size:B.size}}

function makeSnapshot(){
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(B.triangles*9),3).setUsage(T.DynamicDrawUsage),
    colors=new T.BufferAttribute(new Uint8Array(B.triangles*9),3,true).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions);geometry.setAttribute('color',colors);geometry.setDrawRange(0,0)
  const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false,
    vertexShader:'varying vec3 radiance,world;void main(){radiance=color;world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 radiance,world;void main(){
      vec3 face=cross(dFdx(world),dFdy(world));float n2=dot(face,face);
      float shade=.68;if(n2>1.e-12){vec3 n=face*inversesqrt(n2);shade=.65+.35*abs(dot(n,normalize(vec3(-.25,.78,-.46))));}
      gl_FragColor=vec4(clamp(radiance*shade,0.,1.),1.);
    }`})
  const scene=new T.Scene(),mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh)
  const box=new T.Box3(),localBox=new T.Box3(),sphere=new T.Sphere(),instance=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),mainEye=new T.Vector3()
  const candidates=[],trees=[],rows=[],passRanges=[],localAnchor=new T.Vector3(),inverse=new T.Matrix4()
  let used=0,identical=false
  function getBox(g,out){return g.boundingBox?out.copy(g.boundingBox):out.setFromBufferAttribute(g.attributes.position)}
  function copy(g,matrix,anchor,eye,stats,kind,mat,reach,limit,range=null){
    const p=g.attributes.position,index=g.index,tint=g.attributes.tint,color=g.attributes.color
    if(!p.array||p.itemSize!==3||kind!=='pass'&&p.count>B.sourceTriangles*3)return false
    const count=range?range.count/3:kind==='tile'?Math.floor(index.count/3):geometryCount(g)
    if(count<=0||count>B.sourceTriangles-stats.sourceTriangles)return false
    stats.sourceTriangles+=count
    const start=range?range.start:kind==='tile'?0:g.drawRange.start,finish=start+count*3,base=used
    const inner=kind==='tile'&&mat.defines?.INSIDE_FACADE,fade=inner?Infinity:reach*.6688-.05
    for(let i=start;i<finish;i+=3){
      const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2
      let tag=0
      if(kind==='tile'){
        tag=tint.getW(ia)
        if(!structural.has(tag)||tint.getW(ib)!==tag||tint.getW(ic)!==tag)continue
        // The actual substantial side faces are the safe static subset of
        // the packed tile. Do not copy roadway, water, signs or movable tags.
        const ay=p.getY(ia),by=p.getY(ib),cy=p.getY(ic)
        if(Math.max(ay,by,cy)-Math.min(ay,by,cy)<(tag===2?.12:.6))continue
        const ux=p.getX(ib)-p.getX(ia),uy=by-ay,uz=p.getZ(ib)-p.getZ(ia),vx=p.getX(ic)-p.getX(ia),vy=cy-ay,vz=p.getZ(ic)-p.getZ(ia)
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area2=nx*nx+ny*ny+nz*nz
        if(!(area2>.025&&ny*ny<.42*area2))continue
      }
      a.fromBufferAttribute(p,ia).applyMatrix4(matrix);b.fromBufferAttribute(p,ib).applyMatrix4(matrix);c.fromBufferAttribute(p,ic).applyMatrix4(matrix)
      if(!Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z+c.x+c.y+c.z))continue
      if(kind==='tile'&&!inner&&Math.max(a.distanceTo(eye),b.distanceTo(eye),c.distanceTo(eye))>=fade)continue
      if(kind==='pass'&&Math.max(a.distanceToSquared(eye),b.distanceToSquared(eye),c.distanceToSquared(eye))>=reach*reach)continue
      box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
      if(box.distanceToPoint(anchor)>B.radius)continue
      // A budget is per source, not a random prefix of its triangle order.
      if(used+1>limit){used=base;return false}
      let out=used++*9
      for(let j=0;j<3;j++){
        const point=j===0?a:j===1?b:c,id=j===0?ia:j===1?ib:ic
        const x=point.x-anchor.x,y=point.y-anchor.y,z=point.z-anchor.z
        const k=kind==='tile'?(tag===2?1.2:1):1
        let red,green,blue
        if(kind==='tile'){red=linear[tint.getX(id)];green=linear[tint.getY(id)];blue=linear[tint.getZ(id)]}
        else if(kind==='tree'){red=color.getX(id);green=color.getY(id);blue=color.getZ(id)}
        else {red=mat.color.r;green=mat.color.g;blue=mat.color.b;if(mat.vertexColors){red*=color.getX(id);green*=color.getY(id);blue*=color.getZ(id)}}
        const cr=linearByte(k*red),cg=linearByte(k*green),cb=linearByte(k*blue)
        // The last completed capture already owns these float/byte streams.
        // Compare the exact input to the GPU (not source IDs or an approximate
        // motion threshold). A discarded candidate may force a harmless redraw.
        if(identical&&positions.array[out]===Math.fround(x)&&positions.array[out+1]===Math.fround(y)&&positions.array[out+2]===Math.fround(z)&&
          colors.array[out]===cr&&colors.array[out+1]===cg&&colors.array[out+2]===cb){out+=3;continue}
        identical=false
        positions.array[out]=x;positions.array[out+1]=y;positions.array[out+2]=z
        colors.array[out++]=cr;colors.array[out++]=cg;colors.array[out++]=cb
      }
    }
    return used>base
  }
  function passBlocks(g,matrix,anchor,window,stats){
    passRanges.length=0
    // Reuse the section's immutable spatial index rather than scanning a
    // huge camera draw range. The mesh frame is rigid; the local radius
    // equals the world radius. A whole nearby 64-triangle block is ranked
    // before copying any geometry. No arbitrary partial giant section.
    if(!window?.bounds||window.count!==g.index.count){
      const count=geometryCount(g)*3
      if(count>0)passRanges.push({start:g.drawRange.start,count,distance:0})
      return passRanges
    }
    const b=window.bounds
    if(b.length/6>B.passWindows-stats.passWindows)return passRanges
    stats.passWindows+=b.length/6
    localAnchor.copy(anchor).applyMatrix4(inverse.copy(matrix).invert())
    for(let i=0;i<b.length;i+=6){
      box.min.fromArray(b,i);box.max.fromArray(b,i+3)
      const distance=box.distanceToPoint(localAnchor)
      if(distance>B.radius)continue
      const start=i/6*packedWindowStride,count=Math.min(packedWindowStride,window.count-start)
      if(count>0)passRanges.push({start,count,distance})
    }
    passRanges.sort((a,b)=>a.distance-b.distance||a.start-b.start)
    return passRanges
  }
  function build(sources,passSources,hero,excluded,view,anchor,stats,canReuse){
    const previousCount=used;identical=canReuse
    used=0;candidates.length=trees.length=rows.length=0;stats.snapshotTriangles=stats.snapshotSources=stats.passSources=stats.passWindows=stats.passBlocks=stats.treeInstances=stats.sourceTriangles=stats.candidates=0
    mainEye.setFromMatrixPosition(view.matrixWorld)
    const skipSet=new Set(excluded||[]),seen=new Set()
    const passReach=new Map(passSources.map(source=>[source.mesh,source]))
    for(const source of [...sources,...passReach.keys()]){
      if(stats.candidates>=B.candidateScan)break
      if(!source||seen.has(source))continue
      seen.add(source);stats.candidates++
      if(!visible(source,hero,skipSet)||!opaque(source))continue
      if(cityTree(source)){trees.push(source);continue}
      const cpu=cityTile(source),pass=passReach.get(source),reach=pass?.reach,
        g=cpu||(pass?pass.matrix?.isMatrix4&&passGeometry(source,reach):plain(source))
      if(!g||!g.attributes.position||cpu&&!Number.isFinite(source.material.uniforms?.reach?.value))continue
      // City owns a frozen, nearest wrapped matrixWorld; plain providers
      // are explicit standard meshes and can safely update their own pose.
      if(!cpu&&!pass)source.updateWorldMatrix(true,false)
      const matrix=pass?pass.matrix:source.matrixWorld
      if(pass&&g.boundingSphere)g.boundingSphere.getBoundingBox(localBox);else getBox(g,localBox)
      box.copy(localBox).applyMatrix4(matrix)
      const distance=box.distanceToPoint(anchor)
      if(distance<=B.radius)candidates.push({source,g,cpu,pass,reach,matrix,distance})
    }
    candidates.sort((a,b)=>a.distance-b.distance)
    const staticSources=trees.length?B.sources-1:B.sources
    for(const {source,g,cpu,pass,reach,matrix} of candidates){
      if(stats.snapshotSources>=staticSources||used>=9000)break
      if(pass&&!cpu){
        let admitted=false
        for(const range of passBlocks(g,matrix,anchor,pass.window,stats)){
          if(used>=9000||range.count/3>B.sourceTriangles-stats.sourceTriangles)break
          if(copy(g,matrix,anchor,mainEye,stats,'pass',source.material,reach,9000,range)){
            stats.passBlocks++;admitted=true
          }
        }
        if(admitted){stats.snapshotSources++;stats.passSources++}
      }else if(copy(g,source.matrixWorld,anchor,mainEye,stats,cpu?'tile':'plain',source.material,source.material.uniforms?.reach?.value,9000))stats.snapshotSources++
    }
    let scanned=0
    for(const source of trees){
      if(stats.treeInstances>=B.trees||scanned>=B.treeRows||used>=B.triangles||stats.snapshotSources>=B.sources)break
      const g=source.geometry,reach=source.material.uniforms.reach.value
      if(!(reach>0)||g.attributes.position.count>B.sourceTriangles*3)continue
      getBox(g,localBox);const radius=reach*.37-.05
      rows.length=0
      for(let i=0;i<source.count&&scanned<B.treeRows;i++,scanned++){
        source.getMatrixAt(i,instance);localBox.getBoundingSphere(sphere).applyMatrix4(instance)
        if(sphere.center.distanceTo(mainEye)+sphere.radius>=radius||sphere.center.distanceTo(anchor)-sphere.radius>B.radius)continue
        rows.push({i,distance:sphere.center.distanceTo(anchor)})
      }
      rows.sort((a,b)=>a.distance-b.distance||a.i-b.i)
      let admitted=0
      for(const row of rows){
        if(stats.treeInstances>=B.trees)break
        source.getMatrixAt(row.i,instance)
        if(copy(g,instance,anchor,mainEye,stats,'tree',source.material,reach,B.triangles)){admitted++;stats.treeInstances++}
      }
      if(admitted)stats.snapshotSources++
    }
    stats.snapshotTriangles=used
    // The frozen private buffer owns the result, not the live route meshes.
    candidates.length=trees.length=rows.length=passRanges.length=0
    geometry.setDrawRange(0,used*3)
    if(used&&identical&&used===previousCount)return 'unchanged'
    if(used){for(const attr of [positions,colors]){attr.clearUpdateRanges();attr.addUpdateRange(0,used*9);attr.needsUpdate=true}}
    return used?'changed':'empty'
  }
  return {scene,build,dispose(){geometry.dispose();material.dispose()}}
}

export function makePcEnvironmentReflection(renderer){
  const uniforms={pcEnvironmentMap:{value:null},pcEnvironmentReady:{value:0},pcEnvironmentMaxMip:{value:Math.log2(B.size)},pcEnvironmentRotation:{value:new T.Vector2(1,0)}}
  const anchor=new T.Vector3(),motionAnchor=new T.Vector3(),snapshotAnchor=new T.Vector3(),publishedAnchor=new T.Vector3(),inverseFrame=new T.Matrix4(),viewport=new T.Vector4(),restoredViewport=new T.Vector4(),globalViewport=new T.Vector4(),scissor=new T.Vector4(),clearColor=new T.Color()
  let targets,cube,snapshot,working=0,published=-1,face=0,nextStart=-Infinity,nextFace=-Infinity,lastTime=-Infinity,lastPublish=-Infinity,sceneId,epochId,frameId,routeId,snapshotYaw=0,publishedYaw=0,active=false,stats=emptyStats()
  function ready(){uniforms.pcEnvironmentReady.value=0;uniforms.pcEnvironmentMap.value=null;uniforms.pcEnvironmentRotation.value.set(1,0);stats.ready=false}
  function resetCapture(){active=false;face=0;stats.faces=0;nextStart=nextFace=-Infinity;published=-1;lastPublish=-Infinity;ready()}
  function dispose(){
    resetCapture();sceneId=epochId=frameId=routeId=undefined;lastTime=-Infinity
    if(targets)for(const t of targets)t.dispose()
    snapshot?.dispose();targets=cube=snapshot=undefined;working=0;stats=emptyStats()
  }
  function ensure(){
    if(targets)return
    targets=Array.from({length:2},()=>new T.WebGLCubeRenderTarget(B.size,{type:T.UnsignedByteType,colorSpace:T.LinearSRGBColorSpace,
      minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:true,stencilBuffer:false}))
    // CubeCamera supplies the actual WebGL face conventions. Its six child
    // cameras stay at the frozen probe origin in the recentered snapshot.
    cube=new T.CubeCamera(.15,B.radius*1.5,targets[0]);cube.coordinateSystem=renderer.coordinateSystem;cube.updateCoordinateSystem();cube.updateMatrixWorld(true)
    snapshot=makeSnapshot()
  }
  function renderFace(){
    const dst=renderer.getRenderTarget(),cubeFace=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled,
      shadows=renderer.shadowMap.autoUpdate,alpha=renderer.getClearAlpha(),auto=renderer.autoClear,autoColor=renderer.autoClearColor,
      autoDepth=renderer.autoClearDepth,autoStencil=renderer.autoClearStencil,globalScissorTest=renderer.getScissorTest(),gl=renderer.getContext()
    renderer.getClearColor(clearColor);renderer.getCurrentViewport(viewport);renderer.getViewport(globalViewport)
    // Normal prepasses enter with the default framebuffer. Rebinding it
    // restores Three's global scissor; no synchronous driver queries. A
    // bound caller target may have a separate, explicitly overridden box.
    renderer.getScissor(scissor)
    const dpr=renderer.getPixelRatio()
    // Three rounds explicit setScissor but floors the logical box upon
    // rebinding the canvas. Only a genuinely fractional box is ambiguous.
    const ambiguous=dst||!Number.isInteger(scissor.x*dpr)||!Number.isInteger(scissor.y*dpr)||!Number.isInteger(scissor.z*dpr)||!Number.isInteger(scissor.w*dpr)
    const actualScissor=ambiguous?gl.getParameter(gl.SCISSOR_BOX):null,actualScissorTest=dst&&gl.isEnabled(gl.SCISSOR_TEST)
    const target=targets[working],lastFace=face===5
    try{
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false
      renderer.autoClear=true;renderer.autoClearColor=true;renderer.autoClearDepth=true;renderer.autoClearStencil=false
      renderer.setClearColor(0,0)
      target.texture.mipmapsAutoUpdate=lastFace
      renderer.setRenderTarget(target,face,0);renderer.render(snapshot.scene,cube.children[face])
    }finally{
      renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows
      renderer.autoClear=auto;renderer.autoClearColor=autoColor;renderer.autoClearDepth=autoDepth;renderer.autoClearStencil=autoStencil
      renderer.setClearColor(clearColor,alpha);renderer.setRenderTarget(dst,cubeFace,mip)
      if(!renderer.getCurrentViewport(restoredViewport).equals(viewport))renderer.setViewport(globalViewport)
      // setRenderTarget has just rebound the target- or canvas-owned box.
      if(actualScissor&&(!dst||!dst.scissor.equals(scissor.fromArray(actualScissor))))renderer.state.scissor(scissor.fromArray(actualScissor))
      if(dst&&dst.scissorTest!==actualScissorTest)renderer.state.setScissorTest(actualScissorTest)
      // Do not change the renderer's public/global scissor preference.
      if(renderer.getScissorTest()!==globalScissorTest)renderer.setScissorTest(globalScissorTest)
    }
  }
  function draw(enabled,scene,view,hero,{sources=[],passSources=[],frame=null,exclude=[],time,epoch}={}){
    const now=Number.isFinite(time)?time:performance.now()/1000,gl=renderer.getContext()
    if(!enabled||!scene||!view||!hero?.visible||gl.isContextLost()){dispose();return false}
    hero.updateWorldMatrix(true,false);view.updateWorldMatrix(true,false)
    anchor.setFromMatrixPosition(hero.matrixWorld);anchor.y+=.75
    // Standalone passes rebase and rotate the entire valley every frame.
    // Distance must be measured in the stable route frame, not the hero's
    // nearly stationary render coordinates. Faces retain capture axes;
    // only a direction rotation is needed at lookup after a curve.
    const yaw=frame?.yaw??0,key=frame?.key,route=frame?.route
    motionAnchor.copy(anchor)
    if(frame){
      if(!Number.isFinite(yaw)||!frame.matrix){resetCapture();return false}
      motionAnchor.applyMatrix4(inverseFrame.copy(frame.matrix).invert())
    }
    if(!Number.isFinite(motionAnchor.x+motionAnchor.y+motionAnchor.z)){resetCapture();return false}
    if(sceneId!==scene||epochId!==epoch||frameId!==key||routeId!==route||now<lastTime){
      resetCapture();sceneId=scene;epochId=epoch;frameId=key;routeId=route;stats.invalidations++
    }
    lastTime=now
    if(stats.ready&&(now-lastPublish>B.staleTime||motionAnchor.distanceTo(publishedAnchor)>B.staleDistance)){ready();stats.invalidations++}
    if(active&&motionAnchor.distanceTo(snapshotAnchor)>B.staleDistance){active=false;face=0;stats.faces=0;nextStart=-Infinity;stats.invalidations++}
    if(!sources.length&&!passSources.length){resetCapture();stats.snapshotTriangles=stats.snapshotSources=stats.passSources=stats.passWindows=stats.passBlocks=stats.treeInstances=stats.sourceTriangles=stats.candidates=0;return false}
    if(stats.ready){const turn=publishedYaw-yaw;uniforms.pcEnvironmentRotation.value.set(Math.cos(turn),Math.sin(turn))}
    if(!active){
      if(now+1e-8<nextStart)return false
      ensure();snapshotAnchor.copy(motionAnchor);snapshotYaw=yaw;nextStart=now+B.cycleInterval
      const canReuse=stats.ready&&stats.faces===6&&publishedYaw===yaw&&publishedAnchor.equals(motionAnchor)
      const change=snapshot.build(sources,passSources,hero,exclude,view,anchor,stats,canReuse)
      if(change==='unchanged'){stats.reused++;lastPublish=now;return false}
      if(change==='empty'){
        face=0;stats.faces=0;published=-1;ready();return false
      }
      active=true;face=0;stats.faces=0;nextFace=now
      // Publish only into the inactive texture. Previous complete map stays
      // immutable while the six working faces are produced over frames.
      working=published===0?1:0
    }
    if(now+1e-8<nextFace)return false
    try{renderFace()}catch{
      const failed=stats.failures+1;dispose();stats.failures=failed;sceneId=scene;epochId=epoch;frameId=key;routeId=route;lastTime=now;nextStart=now+B.cycleInterval;return false
    }
    stats.faceDraws++;face++;stats.faces=face;nextFace=now+B.faceInterval
    if(face===6){
      active=false;published=working;lastPublish=now;publishedAnchor.copy(snapshotAnchor);publishedYaw=snapshotYaw
      const turn=publishedYaw-yaw;uniforms.pcEnvironmentRotation.value.set(Math.cos(turn),Math.sin(turn))
      uniforms.pcEnvironmentMap.value=targets[published].texture;uniforms.pcEnvironmentReady.value=1;stats.ready=true;stats.completed++
    }
    return true
  }
  return {uniforms,draw,dispose,report:()=>({...stats})}
}
