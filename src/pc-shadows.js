import * as T from 'three'

// Two overlapping view-depth slices. Only real, explicitly supplied opaque
// vehicle meshes cast; terrain, alpha scenery and the contact-blob meshes
// retain their existing paths. Receivers must pass actual WORLD positions.
const split=18,blend=2,far=56,mapSize=512,lightDepth=256
const nearBounds=[.1,split+blend],farBounds=[split-blend,far]
const defaultDirection=new T.Vector3(-.43,.78,-.46).normalize()
export const pcShadowGLSL=`
  uniform float pcShadowReady;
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
    return 1.-.56*(1.-visible)*(1.-smoothstep(${far-5}.,${far}.,d));
  }
`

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
  const map=new T.WebGLRenderTarget(mapSize,mapSize,{depthBuffer:true,stencilBuffer:false,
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

export function makePcShadows(renderer){
  const uniforms={pcShadowReady:{value:0},pcShadowNear:{value:null},pcShadowFar:{value:null},
    pcShadowNearView:{value:new T.Matrix4()},pcShadowFarView:{value:new T.Matrix4()}}
  let scene,material,maps,cameras
  const mirrors=new Map()
  const direction=new T.Vector3(),viewport=new T.Vector4(),restoredViewport=new T.Vector4(),globalViewport=new T.Vector4()
  const scratch={corners:Array.from({length:8},()=>new T.Vector3()),point:new T.Vector3(),center:new T.Vector3(),right:new T.Vector3(),up:new T.Vector3()}
  function drop(mesh){
    mesh.removeFromParent()
    // Instanced proxies own their own matrix buffers, never the originals.
    if(mesh.isInstancedMesh)mesh.dispose()
  }
  function dispose(){
    uniforms.pcShadowReady.value=0
    uniforms.pcShadowNear.value=uniforms.pcShadowFar.value=null
    if(!maps)return
    for(const mirror of mirrors.values())drop(mirror)
    mirrors.clear()
    for(const map of maps)map.dispose()
    material.dispose()
    maps=cameras=material=scene=undefined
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
  function draw(enabled,camera,objects,sun=defaultDirection){
    uniforms.pcShadowReady.value=0
    if(!enabled){dispose();return false}
    if(!camera||!sun||!Number.isFinite(sun.x+sun.y+sun.z)||sun.y<=.01||renderer.getContext().isContextLost())return false
    if(!maps){
      scene=new T.Scene()
      material=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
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
    if(!mirrors.size)return false
    direction.copy(sun).normalize()
    camera.updateWorldMatrix(true,false)
    fit(cameras[0],camera,nearBounds,direction,scratch)
    fit(cameras[1],camera,farBounds,direction,scratch)
    uniforms.pcShadowNearView.value.multiplyMatrices(cameras[0].projectionMatrix,cameras[0].matrixWorldInverse)
    uniforms.pcShadowFarView.value.multiplyMatrices(cameras[1].projectionMatrix,cameras[1].matrixWorldInverse)
    const previous=renderer.getRenderTarget(),cube=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),autoClear=renderer.autoClear
    renderer.getCurrentViewport(viewport);renderer.getViewport(globalViewport)
    try{
      renderer.autoClear=false
      for(let i=0;i<2;i++){
        renderer.setRenderTarget(maps[i])
        renderer.clear(false,true,false)
        renderer.render(scene,cameras[i])
      }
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
  return {uniforms,draw,dispose}
}
