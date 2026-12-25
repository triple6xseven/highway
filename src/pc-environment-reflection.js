import * as T from 'three'

// A frozen, bounded geometry snapshot is rendered one cube face at a time.
// This is an actual environment probe, not the live gameplay scene: the
// selected opaque meshes contribute authored geometry and baked colors with
// simplified shading. The car, water, sky, decals, motion/shadow proxies and
// original material callbacks never enter this private scene.
export const pcReflectionBudget=Object.freeze({size:64,triangles:12000,facesPerFrame:1,sourceTriangles:48000,
  candidateScan:384,sources:8,treeRows:256,trees:4,radius:72,faceInterval:1/30,cycleInterval:.55,staleDistance:15,staleTime:1.6})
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
function geometryCount(g){const count=g.index?.count??g.attributes.position.count;return Math.floor(Math.max(0,Math.min(count-g.drawRange.start,g.drawRange.count))/3)}
function emptyStats(){return {ready:false,faces:0,completed:0,faceDraws:0,snapshotTriangles:0,snapshotSources:0,treeInstances:0,sourceTriangles:0,candidates:0,failures:0,invalidations:0,size:B.size}}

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
  const candidates=[],trees=[],rows=[]
  let used=0
  function getBox(g,out){return g.boundingBox?out.copy(g.boundingBox):out.setFromBufferAttribute(g.attributes.position)}
  function copy(g,matrix,anchor,eye,stats,kind,mat,reach,limit){
    const p=g.attributes.position,index=g.index,tint=g.attributes.tint,color=g.attributes.color
    if(!p.array||p.itemSize!==3||p.count>B.sourceTriangles*3)return false
    const count=kind==='tile'?Math.floor(index.count/3):geometryCount(g)
    if(count<=0||count>B.sourceTriangles-stats.sourceTriangles)return false
    stats.sourceTriangles+=count
    const start=kind==='tile'?0:g.drawRange.start,finish=start+count*3,base=used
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
      box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
      if(box.distanceToPoint(anchor)>B.radius)continue
      // A budget is per source, not a random prefix of its triangle order.
      if(used+1>limit){used=base;return false}
      let out=used++*9
      for(let j=0;j<3;j++){
        const point=j===0?a:j===1?b:c,id=j===0?ia:j===1?ib:ic
        positions.array[out]=point.x-anchor.x;positions.array[out+1]=point.y-anchor.y;positions.array[out+2]=point.z-anchor.z
        const k=kind==='tile'?(tag===2?1.2:1):1
        let red,green,blue
        if(kind==='tile'){red=linear[tint.getX(id)];green=linear[tint.getY(id)];blue=linear[tint.getZ(id)]}
        else if(kind==='tree'){red=color.getX(id);green=color.getY(id);blue=color.getZ(id)}
        else {red=mat.color.r;green=mat.color.g;blue=mat.color.b;if(mat.vertexColors){red*=color.getX(id);green*=color.getY(id);blue*=color.getZ(id)}}
        colors.array[out++]=linearByte(k*red);colors.array[out++]=linearByte(k*green);colors.array[out++]=linearByte(k*blue)
      }
    }
    return used>base
  }
  function build(sources,hero,excluded,view,anchor,stats){
    used=0;candidates.length=trees.length=rows.length=0;stats.snapshotTriangles=stats.snapshotSources=stats.treeInstances=stats.sourceTriangles=stats.candidates=0
    mainEye.setFromMatrixPosition(view.matrixWorld)
    const skipSet=new Set(excluded||[]),seen=new Set()
    for(const source of sources||[]){
      if(stats.candidates>=B.candidateScan)break
      if(!source||seen.has(source))continue
      seen.add(source);stats.candidates++
      if(!visible(source,hero,skipSet)||!opaque(source))continue
      if(cityTree(source)){trees.push(source);continue}
      const cpu=cityTile(source),g=cpu||plain(source)
      if(!g||!g.attributes.position||cpu&&!Number.isFinite(source.material.uniforms?.reach?.value))continue
      // City owns a frozen, nearest wrapped matrixWorld; plain providers
      // are explicit standard meshes and can safely update their own pose.
      if(!cpu)source.updateWorldMatrix(true,false)
      getBox(g,localBox);box.copy(localBox).applyMatrix4(source.matrixWorld)
      const distance=box.distanceToPoint(anchor)
      if(distance<=B.radius)candidates.push({source,g,cpu,distance})
    }
    candidates.sort((a,b)=>a.distance-b.distance)
    const staticSources=trees.length?B.sources-1:B.sources
    for(const {source,g,cpu} of candidates){
      if(stats.snapshotSources>=staticSources||used>=9000)break
      if(copy(g,source.matrixWorld,anchor,mainEye,stats,cpu?'tile':'plain',source.material,source.material.uniforms?.reach?.value,9000))stats.snapshotSources++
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
    geometry.setDrawRange(0,used*3)
    if(used){for(const attr of [positions,colors]){attr.clearUpdateRanges();attr.addUpdateRange(0,used*9);attr.needsUpdate=true}}
    return used>0
  }
  return {scene,build,dispose(){geometry.dispose();material.dispose()}}
}

export function makePcEnvironmentReflection(renderer){
  const uniforms={pcEnvironmentMap:{value:null},pcEnvironmentReady:{value:0},pcEnvironmentMaxMip:{value:Math.log2(B.size)}}
  const anchor=new T.Vector3(),snapshotAnchor=new T.Vector3(),publishedAnchor=new T.Vector3(),viewport=new T.Vector4(),globalViewport=new T.Vector4(),scissor=new T.Vector4(),clearColor=new T.Color()
  let targets,cube,snapshot,working=0,published=-1,face=0,nextStart=-Infinity,nextFace=-Infinity,lastTime=-Infinity,lastPublish=-Infinity,sceneId,epochId,active=false,stats=emptyStats()
  function ready(){uniforms.pcEnvironmentReady.value=0;uniforms.pcEnvironmentMap.value=null;stats.ready=false}
  function resetCapture(){active=false;face=0;stats.faces=0;nextStart=nextFace=-Infinity;published=-1;lastPublish=-Infinity;ready()}
  function dispose(){
    resetCapture();sceneId=epochId=undefined;lastTime=-Infinity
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
    renderer.getClearColor(clearColor);renderer.getCurrentViewport(viewport);renderer.getViewport(globalViewport);renderer.getScissor(scissor)
    // A caller can explicitly override scissor while a target is bound.
    const actualScissor=gl.getParameter(gl.SCISSOR_BOX),actualScissorTest=gl.isEnabled(gl.SCISSOR_TEST)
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
      if(!renderer.getCurrentViewport(new T.Vector4()).equals(viewport))renderer.setViewport(globalViewport)
      const sc=gl.getParameter(gl.SCISSOR_BOX)
      if(sc.some((v,i)=>v!==actualScissor[i]))renderer.setScissor(scissor)
      if(gl.isEnabled(gl.SCISSOR_TEST)!==actualScissorTest)renderer.state.setScissorTest(actualScissorTest)
      // Do not change the renderer's public/global scissor preference.
      if(renderer.getScissorTest()!==globalScissorTest)renderer.setScissorTest(globalScissorTest)
    }
  }
  function draw(enabled,scene,view,hero,{sources=[],exclude=[],time,epoch}={}){
    const now=Number.isFinite(time)?time:performance.now()/1000,gl=renderer.getContext()
    if(!enabled||!scene||!view||!hero?.visible||gl.isContextLost()){dispose();return false}
    hero.updateWorldMatrix(true,false);view.updateWorldMatrix(true,false)
    anchor.setFromMatrixPosition(hero.matrixWorld);anchor.y+=.75
    if(!Number.isFinite(anchor.x+anchor.y+anchor.z)){resetCapture();return false}
    if(sceneId!==scene||epochId!==epoch||now<lastTime){resetCapture();sceneId=scene;epochId=epoch;stats.invalidations++}
    lastTime=now
    if(stats.ready&&(now-lastPublish>B.staleTime||anchor.distanceTo(publishedAnchor)>B.staleDistance)){ready();stats.invalidations++}
    if(active&&anchor.distanceTo(snapshotAnchor)>B.staleDistance){active=false;face=0;stats.faces=0;nextStart=-Infinity;stats.invalidations++}
    if(!sources.length){resetCapture();stats.snapshotTriangles=stats.snapshotSources=stats.treeInstances=stats.sourceTriangles=stats.candidates=0;return false}
    if(!active){
      if(now+1e-8<nextStart)return false
      ensure();snapshotAnchor.copy(anchor);nextStart=now+B.cycleInterval
      if(!snapshot.build(sources,hero,exclude,view,snapshotAnchor,stats)){
        face=0;stats.faces=0;published=-1;ready();return false
      }
      active=true;face=0;stats.faces=0;nextFace=now
      // Publish only into the inactive texture. Previous complete map stays
      // immutable while the six working faces are produced over frames.
      working=published===0?1:0
    }
    if(now+1e-8<nextFace)return false
    try{renderFace()}catch{
      const failed=stats.failures+1;dispose();stats.failures=failed;sceneId=scene;epochId=epoch;lastTime=now;nextStart=now+B.cycleInterval;return false
    }
    stats.faceDraws++;face++;stats.faces=face;nextFace=now+B.faceInterval
    if(face===6){
      active=false;published=working;lastPublish=now;publishedAnchor.copy(snapshotAnchor)
      uniforms.pcEnvironmentMap.value=targets[published].texture;uniforms.pcEnvironmentReady.value=1;stats.ready=true;stats.completed++
    }
    return true
  }
  return {uniforms,draw,dispose,report:()=>({...stats})}
}
