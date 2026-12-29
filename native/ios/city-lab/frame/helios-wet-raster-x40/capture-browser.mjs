// Authentic source makeGround and its indexed/instanced terrain owner.
// Software WebGL2 renderer, actual implicit texture derivatives + mips.
import * as T from 'three'
import {makeGround} from '/src/city/paving.js'
import {asphalt} from '/src/asphalt.js'
import {bakeStreetLight} from '/src/city/ink.js'
import {tideField} from '/src/city/ocean.js'
import {wrap} from '/src/city/atlas.js'
const check=(x,m)=>{if(!x)throw Error(m)}
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i])
const finish=g=>{let s;do{s=g.next()}while(!s.done);return s.value}
const fragmentSHA='122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d',vertexSHA='f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5'
const expectedTextures={heightField:'d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090',bendField:'2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8',gardens:'59790a051863bedef15a2a70223479bac5169ed77722017b94e3944d8c1adff0',rough:'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3',cityInk:'9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227',tideMap:'50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'}
const templateV=['ba844af936c867b7d40becdeab8c485a20f275fc8a9f7a480435c7dc6be30a5e','6eca6c3a43918bc6e8ef9fc7a0cc2098aae7e77d27f8c1c0706d0ea765cef6a3','e74bc91484e4ed3f97f9ab125f0330b1fb0bd1f776043e0375baa3488f8bc0b1','0b7c74d4988f1993da82306955bff2976f2d071b659a6470cf315d1aac22baf0']
const templateI=['e6681333c21d3bedc5c5d4ea4503e8acc5b95e8d8e2aabffd97d12425a145443','aa7c02e7f43d23b58201517ffdd46565b3277b6def9d99a316dcd867d532054c','649753cf5bbdef50b7a9c771ce32f7e1b5c57af5a51d7f42a0bbe61eef0c10bc','86b10f4bf2b81f6909577cf833391627b39fba4f2e1922957167b73924b17d7d']
export async function capture(){
 const {frames}=await(await fetch('/frames.json')).json();check(T.REVISION==='187'&&frames.length===40,'source/frames')
 const w=896,h=414,N=w*h,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:false}),gl=renderer.getContext()
 check(gl instanceof WebGL2RenderingContext&&gl.getExtension('EXT_color_buffer_float'),'actual WebGL2 float color')
 renderer.setSize(w,h,false);renderer.setPixelRatio(1);renderer.toneMapping=T.NoToneMapping;renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setClearColor(0,0)
 const u={},scalar=(key,value)=>u[key]={value},v3=(key)=>scalar(key,new T.Vector3()),v4=(key)=>scalar(key,new T.Vector4())
 for(const key of ['zenith','haze','accent','marker','groundTint','horizonColor','lampSpread','carEye'])v3(key)
 for(const key of ['lampOrigin','sonar','storm','squall'])v4(key)
 for(const key of ['clock','tideTime','submerged','abyss','magic','reach','horizonRange','twilight','detail','fullMirror','lift','courtPulse','shadowRange','playerShadow','choirChord'])scalar(key,0)
 scalar('resolution',new T.Vector2(w,h));scalar('rough',asphalt());scalar('tideMap',finish(tideField()))
 const scene=new T.Scene(),select=makeGround(scene,u,false);finish(bakeStreetLight(u));check(scene.children.length===8,'original terrain owner')
 const assets={}
 for(const [name,hash] of Object.entries(expectedTextures)){
  const tex=u[name].value;check(await sha(bytes(tex.image.data))===hash,name+' bytes')
  assets[name]={sha256:hash,width:tex.image.width,height:tex.image.height,mip:tex.generateMipmaps,min:tex.minFilter,mag:tex.magFilter,wrap:tex.wrapS}
  if(['rough','cityInk','tideMap'].includes(name))check(tex.generateMipmaps&&tex.minFilter===T.LinearMipmapLinearFilter&&tex.magFilter===T.LinearFilter&&tex.wrapS===T.RepeatWrapping&&tex.wrapT===T.RepeatWrapping,name+' real mip filters')
 }
 const A=scene.children.map(mesh=>mesh.material),B=new Map()
 for(let n=0;n<8;n++){
  const mesh=scene.children[n],g=mesh.geometry,mat=mesh.material
  check(await sha(bytes(g.attributes.position.array))===templateV[n%4]&&await sha(bytes(g.index.array))===templateI[n%4],'source terrain LOD '+n)
  check(await sha(new TextEncoder().encode(mat.fragmentShader))===fragmentSHA&&await sha(new TextEncoder().encode(mat.vertexShader))===vertexSHA,'actual original GLSL')
  check((mat.defines.INSIDE_ROAD===1)===(n<4)&&mat.side===T.FrontSide&&mat.depthTest&&mat.depthWrite,'source opaque/dissolve state')
  if(!B.has(mat)){
   const old='color+=vec3(.19,.89,1.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);'
   check(mat.fragmentShader.split(old).length===2,'exact negative branch')
   const bad=mat.clone();bad.uniforms=u;bad.fragmentShader=mat.fragmentShader.replace(old,'color+=vec3(0.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);')
   B.set(mat,bad)
  }
 }
 const rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:true,stencilBuffer:false})
 rt.depthTexture=new T.DepthTexture(w,h,T.FloatType);rt.depthTexture.format=T.DepthFormat;rt.depthTexture.minFilter=rt.depthTexture.magFilter=T.NearestFilter
 const depthTarget=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false,stencilBuffer:false})
 const copyScene=new T.Scene(),copyCamera=new T.Camera(),copyMat=new T.ShaderMaterial({uniforms:{d:{value:rt.depthTexture}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D d;void main(){gl_FragColor=vec4(texture2D(d,gl_FragCoord.xy/vec2(896.,414.)).r,0.,0.,1.);}',depthTest:false,depthWrite:false})
 copyScene.add(new T.Mesh(new T.PlaneGeometry(2,2),copyMat))
 const camera=new T.PerspectiveCamera();camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false
 function uniforms(raw){
  for(const [key,i] of [['zenith',1],['haze',2],['accent',3],['marker',4],['groundTint',5],['lampSpread',7],['carEye',9]])u[key].value.fromArray(raw[i])
  for(const [key,i] of [['lampOrigin',6],['sonar',8],['storm',10],['squall',11]])u[key].value.fromArray(raw[i])
  for(const [key,value] of Object.entries({clock:raw[12][0],tideTime:raw[12][1],submerged:raw[12][2],abyss:raw[12][3],reach:305.76,horizonRange:660.04,twilight:raw[13][2],detail:raw[13][3],fullMirror:raw[14][0],lift:raw[14][1],courtPulse:raw[14][2],shadowRange:raw[14][3],playerShadow:raw[15][0],choirChord:raw[15][1]}))u[key].value=value
 }
 async function render(bad){
  for(const [i,mesh] of scene.children.entries())mesh.material=bad?B.get(A[i]):A[i]
  renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,camera)
  const calls=renderer.info.render.calls,triangles=renderer.info.render.triangles,color=new Uint16Array(N*4)
  renderer.readRenderTargetPixels(rt,0,0,w,h,color)
  renderer.setRenderTarget(depthTarget);renderer.clear();renderer.render(copyScene,copyCamera)
  const copy=new Float32Array(N*4);renderer.readRenderTargetPixels(depthTarget,0,0,w,h,copy)
  check(gl.getError()===gl.NO_ERROR,'actual readback GL error')
  const depth=new Float32Array(N);for(let i=0;i<N;i++)depth[i]=copy[4*i]
  return {color,depth,calls,triangles}
 }
 const result=[],half=T.DataUtils.fromHalfFloat
 let activeViews=0,inactiveViews=0,totalCovered=0,totalChanged=0,totalOuter=0
 for(const row of frames){
  uniforms(row.raw)
  camera.position.fromArray(row.eye);camera.matrixWorldInverse.fromArray(row.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(row.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);check(equal(clip.elements,row.clip),'exact source camera')
  const frustum=new T.Frustum().setFromProjectionMatrix(clip)
  select({x:row.x,z:row.z},frustum,camera.position)
  const bins=scene.children.map((mesh,n)=>{
   const a=mesh.geometry.attributes.tileOrigin.array,out=[]
   for(let i=0;i<mesh.geometry.instanceCount;i++){const x=a[i*2],z=a[i*2+1],id=((wrap(z)+1050)/60)*36+(wrap(x)+1050)/60;out.push({id,x,z})}
   return {bin:n,rows:out}
  })
  check(JSON.stringify(bins.flatMap(b=>b.rows.map(o=>[b.bin,o.id])))===JSON.stringify(row.terrain),'exact source LOD bin/instance IDs')
  const expectedCalls=bins.filter(b=>b.rows.length).length,expectedTriangles=scene.children.reduce((total,m)=>total+m.geometry.index.count*m.geometry.instanceCount/3,0)
  const a=await render(false),b=await render(true),again=await render(false)
  const colorSHA=await sha(bytes(a.color)),depthSHA=await sha(bytes(a.depth)),controlSHA=await sha(bytes(b.color))
  check(colorSHA===await sha(bytes(again.color))&&depthSHA===await sha(bytes(again.depth)),'source A/A exact')
  check(depthSHA===await sha(bytes(b.depth))&&a.calls===expectedCalls&&b.calls===expectedCalls&&again.calls===expectedCalls&&a.triangles===expectedTriangles&&b.triangles===expectedTriangles&&again.triangles===expectedTriangles,'A/B/A exact depth+real draws')
  let covered=0,changed=0,maxDelta=0,minDepth=1,outer=0
  for(let i=0;i<N;i++){
   const j=i*4,alpha=a.color[j+3],z=a.depth[i];check(alpha===b.color[j+3]&&Number.isFinite(z)&&z>=0&&z<=1,'coverage/depth')
   if(alpha){check(half(alpha)===1&&z<1,'opaque depth');covered++;minDepth=Math.min(minDepth,z);if(z>.999)outer++}
   else{check(z===1,'clear depth');continue}
   let change=false;for(let k=0;k<3;k++){
    const x=half(a.color[j+k]),y=half(b.color[j+k]);check(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x+1e-6>=y,'finite nonnegative branch addition')
    if(a.color[j+k]!==b.color[j+k])change=true;maxDelta=Math.max(maxDelta,x-y)
   }
   if(change)changed++
  }
  const active=row.raw[12][2]>Math.fround(.15)
  check(covered>N*.12&&covered<N*.95,'real projected ground coverage')
  check(active?changed>1000&&maxDelta>0:changed===0&&colorSHA===controlSHA,'source wet branch A/B effect')
  if(active)activeViews++;else inactiveViews++;totalCovered+=covered;totalChanged+=changed;totalOuter+=outer
  // Deterministic interior reference sites: opaque 5x5 neighbourhood with
  // smooth depth, source top-left pixel coordinates for Metal comparison.
  const probes=[]
  for(let py=12;py<h-12;py+=13)for(let x=12;x<w-12;x+=19){
   const y=h-1-py,i=y*w+x,j=i*4;if(!a.color[j+3]||a.depth[i]>.999)continue
   let stable=true;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const n=(y+dy)*w+x+dx;if(!a.color[n*4+3]||Math.abs(a.depth[n]-a.depth[i])>.0015)stable=false}
   if(stable)probes.push({x,y:py,depth:a.depth[i],a:Array.from(a.color.subarray(j,j+4),half),b:Array.from(b.color.subarray(j,j+4),half)})
  }
  check(probes.length>100,'stable source sample sites')
  result.push({...row,bins,expectedCalls,expectedTriangles,source:{covered,changed,maxDelta,minDepth,outer,colorSHA,controlSHA,depthSHA,probes}})
  console.log('X40 frame '+row.frame+' covered '+covered+' changed '+changed+' probes '+probes.length)
 }
 renderer.setRenderTarget(null);rt.dispose();depthTarget.dispose();renderer.dispose()
 check(activeViews===32&&inactiveViews===8,'all 40 genuine views')
 return {frames:result,assets,renderer:{three:T.REVISION,version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER)},summary:{activeViews,inactiveViews,totalCovered,totalChanged,totalOuter,probes:result.reduce((a,r)=>a+r.source.probes.length,0)}}
}
