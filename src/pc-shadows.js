import * as T from 'three'

// Two overlapping view-depth slices. Explicit opaque vehicles and a bounded
// static subset of actual City structures/near trees and pass side faces may cast. No terrain,
// water, fade, skyline or contact-blob proxies. Receivers use WORLD positions.
const split=18,blend=2,far=56,mapSize=512,lightDepth=256
const nearBounds=[.1,split+blend],farBounds=[split-blend,far]
const defaultDirection=new T.Vector3(-.43,.78,-.46).normalize()

// Directional CSM is a direct-light effect, not another contact shadow.
// A stylized nighttime disk, moon, aura or sky glow does not imply a sun.
// These three standalone skies explicitly author a single solar axis; the
// Saffron glow is antipodal (sign(ray.z)) and has no unique incident direction.
const solarCourses=Object.freeze({
  3:Object.freeze({axis:[.48,.16,-1],power:.46}), // Pearl Viaduct dawn
  8:Object.freeze({axis:[-.55,.09,-.835],power:.38}), // Saltglass low sun
  11:Object.freeze({axis:[.025,.145,-1],power:.42}) // Sunline FM world sun
})
const minimumSunShadow=.015
const unit=n=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0
function smooth(a,b,n){const t=unit((n-a)/(b-a));return t*t*(3-2*t)}

// Read already-published lighting/forecast uniforms, never the player's
// camera direction. A rear view or camera orbit must not toggle sunlight.
// Pass heading is the SAME Y rotation as passSky (City uses anchor.turn).
export function pcDirectionalShadow(u,mode,routeIndex=-1,tunnel=false,directionOut=null,heading=0){
  directionOut?.set(0,0,0)
  if(tunnel)return 0
  let x=0,y=0,z=0,power=0
  if(mode==='city'){
    x=-.171;y=.19;z=-1
    // City atmosphere publishes .34+.66*night from its actual zone/biome
    // blending. Keep a softer sunset shadow and retire it in moonlit areas.
    const twilight=u?.twilight?.value??.34
    if(!Number.isFinite(twilight))return 0
    power=.52*(1-smooth(.53,.94,twilight))
  }else if(mode==='highway'){
    // Highway's disk is a decorative camera-framed sunset. Do not copy its
    // screen motion to the scene light, and keep only a soft dry dusk shadow.
    x=-.44;y=.39;z=-.81
    const dusk=u?.dusk?.value??0
    if(!Number.isFinite(dusk))return 0
    power=.42*(1-smooth(.52,.96,dusk))
  }else if(mode==='pass'){
    const sun=Number.isInteger(routeIndex)?solarCourses[routeIndex]:null
    if(!sun||!Number.isFinite(heading))return 0
    const axis=sun.axis,c=Math.cos(heading),s=Math.sin(heading)
    x=c*axis[0]+s*axis[2];y=axis[1];z=c*axis[2]-s*axis[0];power=sun.power
  }else return 0
  // Weather's dusk is the actual cloud front darkness; road surface wetness
  // is deliberately NOT used. Sun may return while a road is still slick.
  const storm=u?.storm?.value,squall=u?.squall?.value
  const overcast=Math.max(unit(storm?.x),unit(storm?.z),unit(storm?.w),.78*unit(squall?.x),unit(squall?.w))
  const water=Math.max(unit(u?.submerged?.value),unit(u?.abyss?.value))
  const eclipse=mode==='highway'?unit(u?.magic?.value):0
  power*= (1-smooth(.20,.82,overcast))*(1-smooth(.05,.58,water))*(1-smooth(.12,.48,eclipse))
  // Skip both existing GPU passes when the darkest change is <1%.
  if(power<minimumSunShadow)return 0
  directionOut?.set(x,y,z).normalize()
  return power
}
export const pcShadowGLSL=`
  uniform float pcShadowReady,pcShadowStrength;
  uniform sampler2D pcShadowNear,pcShadowFar;
  uniform mat4 pcShadowNearView,pcShadowFarView;
  float pcShadowSample(sampler2D image,mat4 lightView,vec3 world,float bias){
    vec4 projected=lightView*vec4(world,1.);
    vec3 uvz=.5+.5*projected.xyz/projected.w;
    if(any(lessThan(uvz,vec3(.004,.004,0.)))||any(greaterThan(uvz,vec3(.996,.996,1.))))return 1.;
    float count=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      float stored=texture2D(image,uvz.xy+vec2(float(x),float(y))/${mapSize}.).r;
      count+=step(uvz.z-bias,stored);
    }
    return count/9.;
  }
  float pcShadow(vec3 world){
    if(pcShadowReady<.5)return 1.;
    float d=-(viewMatrix*vec4(world,1.)).z;
    if(d<0.||d>=${far}.)return 1.;
    // Depth is orthographic. Bias is bounded in world metres and the same
    // depth interval is used in each map. Keep near detail and blend the
    // overlap continuously instead of popping at a camera-dependent seam.
    float nearVisibility=1.,farVisibility=1.;
    if(d<${split+blend}.)nearVisibility=pcShadowSample(pcShadowNear,pcShadowNearView,world,.045/${lightDepth}.);
    if(d>${split-blend}.)farVisibility=pcShadowSample(pcShadowFar,pcShadowFarView,world,.11/${lightDepth}.);
    float visible=mix(nearVisibility,farVisibility,smoothstep(${split-blend}.,${split+blend}.,d));
    return 1.-.56*pcShadowStrength*(1.-visible)*(1.-smoothstep(${far-5}.,${far}.,d));
  }
`
// Concatenate after pcShadowGLSL in fragment receivers only. The caller
// owns already-computed world-position derivatives outside its kind/LOD
// branch; atmospheric vertex shaders never import this helper.
export const pcSurfaceShadowGLSL=`
  // Surface-only receiver-plane depth correction. The existing volume/road
  // helper above deliberately keeps its original interface and compares at
  // a fixed depth; a fog ray is not a rasterized planar receiving surface.
  vec2 pcReceiverSlope(mat4 light,vec3 worldDX,vec3 worldDY){
    // The light matrices are orthographic, w is 1. Apply their linear
    // part directly to the caller's fragment derivatives.
    vec3 dx=.5*(light*vec4(worldDX,0.)).xyz,dy=.5*(light*vec4(worldDY,0.)).xyz;
    float determinant=dx.x*dy.y-dx.y*dy.x;
    if(abs(determinant)<1.e-12)return vec2(0.);
    return clamp(vec2(dx.z*dy.y-dy.z*dx.y,dx.x*dy.z-dy.x*dx.z)/determinant,vec2(-2.),vec2(2.));
  }
  float pcSurfaceSample(sampler2D image,vec3 uvz,vec2 slope,float bias){
    if(any(lessThan(uvz,vec3(.004,.004,0.)))||any(greaterThan(uvz,vec3(.996,.996,1.))))return 1.;
    ivec2 anchor=ivec2(floor(uvz.xy*${mapSize}.));
    float count=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      ivec2 texel=anchor+ivec2(x,y);
      vec2 uv=(vec2(texel)+.5)/${mapSize}.;
      float expected=uvz.z+dot(slope,uv-uvz.xy);
      count+=step(expected-bias,texelFetch(image,texel,0).r);
    }
    return count/9.;
  }
  float pcSurfaceShadow(vec3 world,vec3 worldDX,vec3 worldDY){
    if(pcShadowReady<.5)return 1.;
    float d=-(viewMatrix*vec4(world,1.)).z;
    if(d<0.||d>=${far}.)return 1.;
    float nearVisibility=1.,farVisibility=1.;
    // Compute only the participating cascade(s). The caller already took
    // its screen derivatives unconditionally, before its material branch.
    if(d<${split+blend}.){
      vec4 n=pcShadowNearView*vec4(world,1.);
      nearVisibility=pcSurfaceSample(pcShadowNear,.5+.5*n.xyz/n.w,pcReceiverSlope(pcShadowNearView,worldDX,worldDY),.045/${lightDepth}.);
    }
    if(d>${split-blend}.){
      vec4 f=pcShadowFarView*vec4(world,1.);
      farVisibility=pcSurfaceSample(pcShadowFar,.5+.5*f.xyz/f.w,pcReceiverSlope(pcShadowFarView,worldDX,worldDY),.11/${lightDepth}.);
    }
    float visible=mix(nearVisibility,farVisibility,smoothstep(${split-blend}.,${split+blend}.,d));
    return 1.-.56*pcShadowStrength*(1.-visible)*(1.-smoothstep(${far-5}.,${far}.,d));
  }
`

// Production receiver for the ordinary vertex-colored pass body. Do not
// copy its paint/visibility callbacks into the depth caster. The lit shader
// retains its original color pipeline and only attenuates direct sunlight.
export function passShadowReceiver(material,uniforms){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()+'-pc-pass-shadow-v1'
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    for(const name of ['pcShadowReady','pcShadowStrength','pcShadowNear','pcShadowFar','pcShadowNearView','pcShadowFarView'])shader.uniforms[name]=uniforms[name]
    shader.vertexShader='varying vec3 pcPassWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'pcPassWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
    shader.fragmentShader='varying vec3 pcPassWorld;\n'+pcShadowGLSL+pcSurfaceShadowGLSL+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\nvec3 pcPassDX=dFdx(pcPassWorld),pcPassDY=dFdy(pcPassWorld);\ndiffuseColor.rgb*=pcSurfaceShadow(pcPassWorld,pcPassDX,pcPassDY);')
  }
  return material
}

// A projection fitted to an actual camera-frustum slice, including the
// framing offset used by the road and City cameras. No changes to the game
// camera. Snap the light-space window centre to a texel on the WORLD grid.
function fit(light,camera,bounds,direction,scratch){
  const {corners,point,center,right,up}=scratch
  let i=0
  center.set(0,0,0)
  for(const z of bounds)for(const y of [-1,1])for(const x of [-1,1]){
    const p=corners[i++]
    p.set(x,y,-1).applyMatrix4(camera.projectionMatrixInverse)
    if(camera.isPerspectiveCamera)p.multiplyScalar(-z/p.z)
    else p.z=-z
    p.applyMatrix4(camera.matrixWorld)
    center.add(p)
  }
  center.multiplyScalar(1/8)
  light.position.copy(center).addScaledVector(direction,lightDepth*.5)
  light.up.set(0,1,0)
  if(Math.abs(direction.y)>.96)light.up.set(0,0,1)
  light.lookAt(center)
  light.updateMatrixWorld(true)
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
  for(const p of corners){
    point.copy(p).applyMatrix4(light.matrixWorldInverse)
    minX=Math.min(minX,point.x);minY=Math.min(minY,point.y)
    maxX=Math.max(maxX,point.x);maxY=Math.max(maxY,point.y)
  }
  const rx=(maxX-minX)*.5+2,ry=(maxY-minY)*.5+2
  right.setFromMatrixColumn(light.matrixWorld,0)
  up.setFromMatrixColumn(light.matrixWorld,1)
  const texelX=2*rx/mapSize,texelY=2*ry/mapSize
  const originX=right.dot(light.position),originY=up.dot(light.position)
  const cx=Math.round((originX+(maxX+minX)*.5)/texelX)*texelX-originX
  const cy=Math.round((originY+(maxY+minY)*.5)/texelY)*texelY-originY
  light.left=cx-rx;light.right=cx+rx;light.bottom=cy-ry;light.top=cy+ry
  light.near=.1;light.far=lightDepth;light.updateProjectionMatrix()
}
function target(){
  // Three needs an attached colour texture, but neither depth caster ever
  // writes it and no receiver samples it. R8 instead of RGBA8 saves three
  // requested bytes per texel across both 512² maps; keep depth unchanged.
  const map=new T.WebGLRenderTarget(mapSize,mapSize,{format:T.RedFormat,depthBuffer:true,stencilBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  map.depthTexture=new T.DepthTexture(mapSize,mapSize,T.UnsignedIntType)
  map.depthTexture.minFilter=map.depthTexture.magFilter=T.NearestFilter
  return map
}
function opaque(mesh){
  // Shared body material carries coverage for faded multiplayer ghosts.
  const m=mesh.material,c=m?.uniforms?.coverage?.value
  return mesh.isMesh&&!mesh.isSkinnedMesh&&!mesh.isBatchedMesh&&mesh.geometry?.attributes.position&&
    m&&!Array.isArray(m)&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&
    m.opacity===1&&!(m.alphaTest>0)&&!m.alphaHash&&(!c||c.x===0&&c.y===1)
}
function shown(object){for(let node=object;node;node=node.parent)if(!node.visible)return false;return true}

// Per-cascade environment ceilings are independent of the vehicle budget.
// A tile upload/copy has its own cap as well; reserve room for nearby trees.
export const pcEnvironmentShadowBudget=Object.freeze({draws:8,triangles:12000,tileDraws:6,tileTriangles:9000,
  tileCapacity:4096,cacheTiles:8,builds:2,sourceTriangles:48000,candidates:64,candidateScan:384,treeRows:256,treeInstances:6})
const B=pcEnvironmentShadowBudget
const structuralKinds=new Set([0,1,4,5,33])

// The packed City authoring grid mixes curb decks, walls, water, signs,
// illuminated details and vertex-tag-deformed destructible structures. Use
// only substantial static side faces. In particular no flat asphalt, roof
// guesses, texture-based occluders, thin decals or movable arch/shelter tags.
// Copy the actual authored indexed triangles into an owned position stream:
// the live GPU tile can be evicted/recycled independently by tileBuffers.
export function cityShadowGeometry(cpu){
  const p=cpu?.attributes.position,tint=cpu?.attributes.tint,idx=cpu?.index
  if(!cpu?.userData.compact||p?.itemSize!==3||tint?.itemSize!==4||!p.array||!tint.array||!idx?.array||
    idx.count/3>B.sourceTriangles)return null
  const src=p.array,t=tint.array,index=idx.array,out=new Float32Array(Math.min(B.tileCapacity,idx.count/3)*9)
  let at=0
  for(let i=0;i<index.length;i+=3){
    const ia=index[i],ib=index[i+1],ic=index[i+2],kind=t[ia*4+3]
    if(!structuralKinds.has(kind)||t[ib*4+3]!==kind||t[ic*4+3]!==kind)continue
    const a=ia*3,b=ib*3,c=ic*3,ay=src[a+1],by=src[b+1],cy=src[c+1]
    // Ground/bevels/ramp decks remain receivers only. The vertical extent
    // also removes low curb faces and the thin coplanar decorative strips.
    if(Math.max(ay,by,cy)-Math.min(ay,by,cy)<.9)continue
    const ux=src[b]-src[a],uy=by-ay,uz=src[b+2]-src[a+2],vx=src[c]-src[a],vy=cy-ay,vz=src[c+2]-src[a+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area2=nx*nx+ny*ny+nz*nz
    if(!(area2>.06&&ny*ny<.36*area2))continue
    // Never cut a tile at a budget-dependent triangle midpoint.
    if(at+9>out.length)return null
    out[at++]=src[a];out[at++]=ay;out[at++]=src[a+2]
    out[at++]=src[b];out[at++]=by;out[at++]=src[b+2]
    out[at++]=src[c];out[at++]=cy;out[at++]=src[c+2]
  }
  if(!at)return null
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(out.slice(0,at),3));g.computeBoundingBox()
  return g
}
// The pass owner nominates only ordinary static, vertex-colored body
// sections. Use the complete immutable index, not a camera-dependent draw
// range. Filter terrain, low rails, roofs and degenerate triangles; retain
// actual substantial near-vertical walls/structures (not replacement boxes).
// All-or-nothing per section; never manufacture a partial wall.
export function passShadowGeometry(cpu){
  const p=cpu?.attributes.position,idx=cpu?.index
  if(p?.itemSize!==3||!p.array||!idx?.array||idx.count/3>B.sourceTriangles||
    cpu.attributes.eclipseId||cpu.attributes.bassSignal||cpu.morphAttributes.position?.length)return null
  const src=p.array,index=idx.array,out=new Float32Array(Math.min(B.tileCapacity,idx.count/3)*9)
  let at=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3,ay=src[a+1],by=src[b+1],cy=src[c+1]
    if(Math.max(ay,by,cy)-Math.min(ay,by,cy)<.9)continue
    const ux=src[b]-src[a],uy=by-ay,uz=src[b+2]-src[a+2],vx=src[c]-src[a],vy=cy-ay,vz=src[c+2]-src[a+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area2=nx*nx+ny*ny+nz*nz
    if(!(area2>.06&&ny*ny<.36*area2))continue
    if(at+9>out.length)return null
    out[at++]=src[a];out[at++]=ay;out[at++]=src[a+2]
    out[at++]=src[b];out[at++]=by;out[at++]=src[b+2]
    out[at++]=src[c];out[at++]=cy;out[at++]=src[c+2]
  }
  if(!at)return null
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(out.slice(0,at),3));g.computeBoundingBox()
  return g
}
function cityTile(mesh){
  const cpu=mesh.userData.source||mesh.geometry
  // Only actual City tile owners (not a similarly coloured prop, ridge or
  // terrain mesh). The CPU source stays stable while its GLBuffer is leased.
  return !mesh.isInstancedMesh&&mesh.userData.window&&cpu?.userData.compact&&cpu.attributes.tint?.array&&cpu.boundingBox?cpu:null
}
function cityTrees(mesh){
  const mat=mesh.material
  // These two authored batches transform the palm/fir vertices by the
  // stored world instanceMatrix. Their PC transmission variant changes
  // lighting only; both versions have the same explicit distance dissolve.
  return mesh.isInstancedMesh&&mesh.count>0&&mesh.geometry.attributes.position?.array&&mat?.isShaderMaterial&&
    mat.vertexShader.includes('v=(instanceMatrix*vec4(position,1.)).xyz;')&&
    mat.fragmentShader.includes('if(dissolve(d,.37*reach,.61*reach))discard;')&&Number.isFinite(mat.uniforms.reach?.value)
}
function zeroEnvironment(){return {candidates:0,tiles:0,passSections:0,passTriangles:0,treeInstances:0,draws:0,triangles:0,nearDraws:0,farDraws:0,nearTriangles:0,farTriangles:0,sourceTriangles:0,built:0,cacheBytes:0}}
function makeEnvironmentCasterPass(scene){
  const cache=new Map(),trees=new Map(),admitted=[],candidates=[],rows=[]
  const frusta=[new T.Frustum(),new T.Frustum()],matrices=[new T.Matrix4(),new T.Matrix4()]
  const box=new T.Box3(),sphere=new T.Sphere(),instance=new T.Matrix4(),eye=new T.Vector3()
  // In an outside facade, only fragments certainly inside the original
  // solid/dissolve threshold cast, even if a tall tile straddles the fade.
  // The actual MAIN eye is used, not the mirrored light camera.
  const material=new T.ShaderMaterial({side:T.DoubleSide,colorWrite:false,uniforms:{eye:{value:eye},radius:{value:0}},
    vertexShader:`varying vec3 point;void main(){vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      vec4 world=modelMatrix*p;point=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:'varying vec3 point;uniform vec3 eye;uniform float radius;void main(){if(distance(eye,point)>=radius)discard;gl_FragColor=vec4(0.);}'})
  const maskBox=b=>(frusta[0].intersectsBox(b)?1:0)|(frusta[1].intersectsBox(b)?2:0)
  const maskSphere=s=>(frusta[0].intersectsSphere(s)?1:0)|(frusta[1].intersectsSphere(s)?2:0)
  let frame=0,stats=zeroEnvironment(),rejected=new WeakSet(),passKey,passRoute
  function own(proxy){
    proxy.visible=false;proxy.frustumCulled=false;proxy.matrixAutoUpdate=false
    proxy.onBeforeRender=()=>{material.uniforms.radius.value=proxy.userData.radius;material.uniformsNeedUpdate=true}
    scene.add(proxy)
    return proxy
  }
  function dropTile(key,entry){if(entry.proxy)entry.proxy.removeFromParent();entry.geometry?.dispose();cache.delete(key)}
  function dropTree(key,entry){entry.proxy.removeFromParent();entry.proxy.dispose();trees.delete(key)}
  function reset(){
    for(const [key,entry] of cache)dropTile(key,entry)
    for(const [key,entry] of trees)dropTree(key,entry)
    admitted.length=candidates.length=rows.length=0;stats=zeroEnvironment();rejected=new WeakSet()
  }
  function dispose(){reset();material.dispose()}
  function room(count,mask){
    if(!count||!mask||stats.draws>=B.draws||stats.triangles+count>B.triangles)return false
    return true
  }
  function admit(proxy,count,mask,radius){
    if(!room(count,mask))return false
    proxy.userData.mask=mask;proxy.userData.radius=radius;admitted.push(proxy)
    stats.draws++;stats.triangles+=count
    if(mask&1){stats.nearDraws++;stats.nearTriangles+=count}
    if(mask&2){stats.farDraws++;stats.farTriangles+=count}
    return true
  }
  function begin(camera,cameras,meshes,passFrame){
    frame++;stats=zeroEnvironment();admitted.length=candidates.length=rows.length=0
    for(const entry of cache.values())if(entry.proxy)entry.proxy.visible=false
    for(const entry of trees.values())entry.proxy.visible=false
    const passSources=passFrame?.sources??[]
    if(passKey!==passFrame?.key||passRoute!==passFrame?.route){
      for(const [key,entry] of cache)if(entry.pass)dropTile(key,entry)
      passKey=passFrame?.key;passRoute=passFrame?.route
    }
    if(!meshes?.length&&!passSources.length){reset();return stats}
    eye.setFromMatrixPosition(camera.matrixWorld)
    for(let i=0;i<2;i++)frusta[i].setFromProjectionMatrix(matrices[i].multiplyMatrices(cameras[i].projectionMatrix,cameras[i].matrixWorldInverse))
    const seen=new Set(),treeSources=[],passByMesh=new Map(passSources.map(source=>[source.mesh,source]))
    for(const mesh of [...(meshes??[]),...passByMesh.keys()]){
      if(stats.candidates>=B.candidateScan)break
      if(!mesh||seen.has(mesh))continue
      seen.add(mesh);stats.candidates++
      if(!shown(mesh)||!opaque(mesh))continue
      if(cityTrees(mesh)){treeSources.push(mesh);continue}
      const pass=passByMesh.get(mesh),cpu=pass?mesh.geometry:cityTile(mesh),reach=pass?.reach??mesh.material.uniforms?.reach?.value
      if(!cpu||rejected.has(cpu)||!(reach>0&&Number.isFinite(reach)))continue
      if(pass&&(!pass.matrix?.isMatrix4||!mesh.material.isMeshBasicMaterial||!mesh.material.vertexColors||!cpu.index?.array||!cpu.boundingSphere))continue
      // Parent City uses a frozen matrixWorld for its nearest wrapped image.
      // Do not update/borrow its leased GL buffers or replace the torus pose.
      const radius=pass?reach:mesh.material.defines?.INSIDE_FACADE?1e6:reach*.6688-.05
      const pose=pass?pass.matrix:mesh.matrixWorld
      if(pass)cpu.boundingSphere.getBoundingBox(box);else box.copy(cpu.boundingBox)
      box.applyMatrix4(pose)
      const distance=box.distanceToPoint(eye),mask=maskBox(box)
      if(mask&&distance<radius)candidates.push({mesh,cpu,distance,mask,radius,pass,pose})
    }
    candidates.sort((a,b)=>a.distance-b.distance)
    candidates.length=Math.min(candidates.length,B.candidates)
    const used=new Set()
    for(const {mesh,cpu,radius,pass,pose} of candidates){
      if(used.has(cpu))continue
      used.add(cpu)
      if(stats.tiles>=B.tileDraws||stats.triangles>=B.tileTriangles)break
      let entry=cache.get(cpu)
      if(!entry){
        const sourceCount=cpu.index?.count/3
        if(!(sourceCount>0&&sourceCount<=B.sourceTriangles-stats.sourceTriangles)||stats.built>=B.builds)continue
        // Fixed LRU: never evict a tile already in this frame's draw list.
        if(cache.size>=B.cacheTiles){
          let old,age=Infinity
          for(const [key,item] of cache)if(item.used<frame&&item.used<age){old=key;age=item.used}
          if(old)dropTile(old,cache.get(old));else continue
        }
        stats.sourceTriangles+=sourceCount;stats.built++
        const geometry=pass?passShadowGeometry(cpu):cityShadowGeometry(cpu)
        // Static empty/oversize tiles cannot become valid by warming them
        // again. Keep negative admission weakly keyed and out of the LRU.
        if(!geometry){rejected.add(cpu);continue}
        const proxy=own(new T.Mesh(geometry,material))
        entry={geometry,proxy,pass:!!pass,used:frame-1};cache.set(cpu,entry)
      }
      const {geometry,proxy}=entry,amount=geometry.attributes.position.count/3
      if(stats.triangles+amount>B.tileTriangles)continue
      box.copy(geometry.boundingBox).applyMatrix4(pose)
      const mask=maskBox(box)
      if(box.distanceToPoint(eye)>=radius||!admit(proxy,amount,mask,radius))continue
      proxy.matrix.copy(pose);proxy.matrixWorldNeedsUpdate=true;entry.used=frame;stats.tiles++
      if(pass){stats.passSections++;stats.passTriangles+=amount}
    }
    // Evaluate explicit forest batches only. Compact actual visible near
    // instance matrices, never treat a whole 210-tree pool as four wheels.
    let scanned=0
    for(const source of treeSources){
      if(stats.treeInstances>=B.treeInstances||scanned>=B.treeRows||stats.draws>=B.draws)break
      const geo=source.geometry,reach=source.material.uniforms.reach.value,radius=reach*.37-.05
      const count=Math.floor(Math.min((geo.index?.count??geo.attributes.position.count)-geo.drawRange.start,geo.drawRange.count)/3)
      if(!(count>0&&count<=B.triangles&&radius>0))continue
      if(!geo.boundingSphere)geo.computeBoundingSphere()
      rows.length=0
      for(let i=0;i<source.count&&scanned<B.treeRows;i++,scanned++){
        source.getMatrixAt(i,instance);sphere.copy(geo.boundingSphere).applyMatrix4(instance)
        const distance=sphere.center.distanceTo(eye),mask=maskSphere(sphere)
        if(mask&&distance+sphere.radius<radius)rows.push({i,distance,mask})
      }
      rows.sort((a,b)=>a.distance-b.distance||a.i-b.i)
      const take=Math.min(rows.length,B.treeInstances-stats.treeInstances,Math.floor((B.triangles-stats.triangles)/count))
      if(!take)continue
      let entry=trees.get(source)
      if(entry&&entry.proxy.geometry!==geo){dropTree(source,entry);entry=null}
      if(!entry){
        const proxy=own(new T.InstancedMesh(geo,material,B.treeInstances));proxy.instanceMatrix.setUsage(T.DynamicDrawUsage)
        entry={proxy,used:frame};trees.set(source,entry)
      }
      let mask=0;for(let i=0;i<take;i++){source.getMatrixAt(rows[i].i,instance);entry.proxy.setMatrixAt(i,instance);mask|=rows[i].mask}
      entry.proxy.count=take;entry.proxy.instanceMatrix.needsUpdate=true
      if(admit(entry.proxy,take*count,mask,radius)){stats.treeInstances+=take;entry.used=frame}
    }
    for(const [key,entry] of trees)if(entry.used!==frame)dropTree(key,entry)
    for(const entry of cache.values())stats.cacheBytes+=entry.geometry?.attributes.position.array.byteLength||0
    return stats
  }
  return {begin,show(index){for(const proxy of admitted)proxy.visible=!!(proxy.userData.mask&(1<<index))},dispose,report:()=>({...stats})}
}

export function makePcShadows(renderer){
  const uniforms={pcShadowReady:{value:0},pcShadowStrength:{value:0},pcShadowNear:{value:null},pcShadowFar:{value:null},
    pcShadowNearView:{value:new T.Matrix4()},pcShadowFarView:{value:new T.Matrix4()}}
  let scene,material,maps,cameras,environment
  const mirrors=new Map()
  const direction=new T.Vector3(),viewport=new T.Vector4(),restoredViewport=new T.Vector4(),globalViewport=new T.Vector4()
  const scratch={corners:Array.from({length:8},()=>new T.Vector3()),point:new T.Vector3(),center:new T.Vector3(),right:new T.Vector3(),up:new T.Vector3()}
  function drop(mesh){
    mesh.removeFromParent()
    // Instanced proxies own their own matrix buffers, never the originals.
    if(mesh.isInstancedMesh)mesh.dispose()
  }
  function park(){
    uniforms.pcShadowReady.value=0
    uniforms.pcShadowStrength.value=0
    uniforms.pcShadowNear.value=uniforms.pcShadowFar.value=null
    if(!maps)return
    for(const mirror of mirrors.values())drop(mirror)
    mirrors.clear()
    environment?.dispose();environment=undefined
    for(const map of maps)map.dispose()
    maps=cameras=scene=undefined
  }
  function dispose(){
    park()
    material?.dispose();material=undefined
  }
  function sync(mesh){
    if(!opaque(mesh))return
    // Cap the shadow-only instance path. The current vehicle wheel meshes
    // contain 4 instances; no full-city instance batch is accepted here.
    if(mesh.isInstancedMesh&&(!mesh.count||mesh.count>4))return
    let mirror=mirrors.get(mesh)
    if(mirror&&mirror.isInstancedMesh&&mesh.count>mirror.instanceMatrix.count){drop(mirror);mirror=undefined}
    if(!mirror){
      mirror=mesh.isInstancedMesh?new T.InstancedMesh(mesh.geometry,material,mesh.count):new T.Mesh(mesh.geometry,material)
      mirror.matrixAutoUpdate=false
      mirror.matrixWorldAutoUpdate=true
      // Source geometry bounds may be shared or change with a body kit.
      // Only a handful of supplied vehicles are drawn, so avoid rebuilding
      // bounds (and modifying source geometry) in this optional depth pass.
      mirror.frustumCulled=false
      mirror.userData.lastVersion=-1
      mirrors.set(mesh,mirror)
      scene.add(mirror)
    }
    mirror.visible=true
    mirror.geometry=mesh.geometry
    mirror.matrix.copy(mesh.matrixWorld)
    mirror.matrixWorldNeedsUpdate=true
    if(mirror.isInstancedMesh){
      if(mirror.userData.lastMatrix!==mesh.instanceMatrix||mirror.userData.lastVersion!==mesh.instanceMatrix.version||mirror.count!==mesh.count){
        mirror.instanceMatrix.array.set(mesh.instanceMatrix.array.subarray(0,mesh.count*16))
        mirror.instanceMatrix.needsUpdate=true
        mirror.userData.lastMatrix=mesh.instanceMatrix
        mirror.userData.lastVersion=mesh.instanceMatrix.version
      }
      mirror.count=mesh.count
    }
  }
  function draw(enabled,camera,objects,sun=defaultDirection,environmentMeshes,strength=1,passFrame=null){
    uniforms.pcShadowReady.value=0
    uniforms.pcShadowStrength.value=0
    strength=unit(strength)
    if(!enabled||strength<minimumSunShadow){dispose();return false}
    if(!camera||!sun||!Number.isFinite(sun.x+sun.y+sun.z)||sun.y<=.01||renderer.getContext().isContextLost())return false
    if(!maps){
      scene=new T.Scene()
      // Retain only the fixed depth program owner across temporary route
      // detours. The cascades, mirrors and environment caches are rebuilt.
      material??=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
      maps=[target(),target()]
      cameras=[new T.OrthographicCamera(),new T.OrthographicCamera()]
      uniforms.pcShadowNear.value=maps[0].depthTexture;uniforms.pcShadowFar.value=maps[1].depthTexture
    }
    for(const mirror of mirrors.values())mirror.visible=false
    for(const root of objects||[]){
      if(!root||!shown(root))continue
      root.updateWorldMatrix(true,true)
      root.traverseVisible(sync)
    }
    for(const [mesh,mirror] of mirrors)if(!mirror.visible){drop(mirror);mirrors.delete(mesh)}
    direction.copy(sun).normalize()
    camera.updateWorldMatrix(true,false)
    fit(cameras[0],camera,nearBounds,direction,scratch)
    fit(cameras[1],camera,farBounds,direction,scratch)
    if((environmentMeshes?.length||passFrame?.sources.length)&&!environment)environment=makeEnvironmentCasterPass(scene)
    const env=environment?.begin(camera,cameras,environmentMeshes,passFrame)
    if(!mirrors.size&&!env?.draws)return false
    uniforms.pcShadowNearView.value.multiplyMatrices(cameras[0].projectionMatrix,cameras[0].matrixWorldInverse)
    uniforms.pcShadowFarView.value.multiplyMatrices(cameras[1].projectionMatrix,cameras[1].matrixWorldInverse)
    const previous=renderer.getRenderTarget(),cube=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),autoClear=renderer.autoClear
    renderer.getCurrentViewport(viewport);renderer.getViewport(globalViewport)
    try{
      renderer.autoClear=false
      for(let i=0;i<2;i++){
        environment?.show(i)
        renderer.setRenderTarget(maps[i])
        renderer.clear(false,true,false)
        renderer.render(scene,cameras[i])
      }
      uniforms.pcShadowStrength.value=strength
      uniforms.pcShadowReady.value=1
      return true
    }finally{
      renderer.autoClear=autoClear
      renderer.setRenderTarget(previous,cube,mip)
      // Usually setRenderTarget restores the viewport/scissor pair. Also
      // preserve explicit setViewport() overrides made while a target is bound.
      if(!renderer.getCurrentViewport(restoredViewport).equals(viewport))renderer.setViewport(globalViewport)
    }
  }
  return {uniforms,draw,park,dispose,report:()=>environment?.report()??zeroEnvironment()}
}
