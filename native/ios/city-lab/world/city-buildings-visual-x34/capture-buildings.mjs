// Actual original Three r187 makeBlocks geometry/visibility, no substituted
// primitives or collision geometry. Run only in exporter local browser.
import * as T from 'three';
import {makeBlocks,facadeMaterial} from '/src/city/blocks-view.js';
import {chunks,obstacles} from '/src/city/blocks.js';
import {asphalt} from '/src/asphalt.js';
import {passSignRows,passSignKind} from '/src/city/ridge-art.js';
const check=(x,m)=>{if(!x)throw Error(m)};
const encode=b=>{let s='';for(let i=0;i<b.length;i+=0x4000)s+=String.fromCharCode(...b.subarray(i,i+0x4000));return btoa(s)};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
export async function capture(){
 check(T.REVISION==='187','wrong Three');const source=await(await fetch('/advanced-source.json')).json();
 const renderer=new T.WebGLRenderer({antialias:false});const gl=renderer.getContext();check(gl instanceof WebGL2RenderingContext,'actual WebGL2');
 const scene=new T.Scene(),u={reach:{value:305.76},horizonRange:{value:660.04},rough:{value:asphalt()},adverts:{value:null},stores:{value:null}};
 const mat=facadeMaterial(u,false,false),inner=facadeMaterial(u,true,false),brush=()=>{};
 const gen=makeBlocks(scene,u,brush,mat,inner,gl,new AbortController().signal);let step;do{step=gen.next()}while(!step.done);const draw=step.value;
 const list=scene.children.filter(m=>m.isMesh&&!m.isInstancedMesh),id=new Map(list.map((m,i)=>[m,i]));
 check(list.length===324 && chunks.length===324,'actual source tile count');
 const geometry=list.map((m,i)=>{const g=m.geometry,window=m.userData.window;check(g.userData.compact&&g.drawRange.start===0&&g.drawRange.count===g.index.count,'source compact geometry');return {id:i,x:chunks[i].x,z:chunks[i].z,vertices:g.attributes.position.count,indices:g.index.count,indexStride:g.index.array.BYTES_PER_ELEMENT,bounds:[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()],sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],window:Array.from(window.bounds),geometry:g};});
 const margin=Math.max(...geometry.map(r=>r.sphere[3]+13+Math.hypot(r.sphere[0]-r.x,r.sphere[2]-r.z)));
 // Retain every original tile in this central visual cohort (independent of
 // physical ownership), plus every actually selected tile in the admitted
 // original source replay. No geometry generated from visual bounding boxes.
 const selected=new Set(geometry.filter(r=>r.x>=-540&&r.x<=540&&r.z>=-420&&r.z<=660).map(r=>r.id));
 let sourceReadback=null;
 const oracle=await fetch('/material-oracle.json');
 if(oracle.ok){
  // Optional actual stock source shader and real original texture readback.
  // Not an Apple GPU comparison or complete source City scene.
  const a=source.traces[0].rows[0],material=(await oracle.json()).traces[0].rows[0];check(material.allowed,'initial exact clear material');const w=material.raw;
  const vector=(k,v,n=3)=>{u[k]={value:n===4?new T.Vector4(...v):new T.Vector3(...v.slice(0,3))}};
  for(const [k,i] of [['zenith',1],['haze',2],['accent',3],['marker',4],['groundTint',5],['lampSpread',7],['carEye',9]])vector(k,w[i]);vector('lampOrigin',w[6],4);vector('storm',w[10],4);vector('squall',w[11],4);
  for(const [k,v] of Object.entries({clock:w[12][0],tideTime:w[12][1],submerged:w[12][2],abyss:w[12][3],reach:w[13][0],horizonRange:w[13][1],twilight:w[13][2],detail:w[13][3],fullMirror:w[14][0],lift:w[14][1],tideMap:null}))u[k]={value:v};
  // ShaderMaterial retains the uniform dictionary; render exact source
  // selected tile meshes with the actual original camera matrices.
  const camera=new T.PerspectiveCamera();camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false;camera.position.fromArray(a.camera.eye);camera.matrixWorldInverse.fromArray(a.camera.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(a.camera.glProjection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().fromArray(a.camera.glClip));draw({x:a.state.x,z:a.state.z,mx:0,mz:0},true,frustum,camera.position,true,0,true,{time:a.time},true);
  const initial=draw.shadowCasters().length;for(const m of scene.children)if(!id.has(m))m.visible=false;
  renderer.setSize(a.width,a.height,false);renderer.setClearColor(0,0);const target=new T.WebGLRenderTarget(a.width,a.height,{type:T.HalfFloatType,depthBuffer:true});renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
  const pixels=new Uint16Array(a.width*a.height*4);renderer.readRenderTargetPixels(target,0,0,a.width,a.height,pixels);check(gl.getError()===gl.NO_ERROR,'actual source facade readback GL error');
  let covered=0;const colors=new Set();for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]){covered++;colors.add(pixels[i]+','+pixels[i+1]+','+pixels[i+2]);}}
  check(initial===13&&renderer.info.render.calls===13&&covered>1000&&colors.size>20,'actual source facade blank or incomplete');sourceReadback={width:a.width,height:a.height,draws:renderer.info.render.calls,covered,distinctColors:colors.size,sha256:await sha(bytes(pixels)),type:'actual original HalfFloat linear detailed facade only'};
  renderer.setRenderTarget(null);target.dispose();
  // Restore exact source Double reach/horizon used in geometry selection
  // (GPU Float32 conversion is a separate original shader boundary).
  u.reach.value=305.76;u.horizonRange.value=660.04;
 }
 const witness=[];let maxDraws=0;
 for(const trace of source.traces){for(const row of trace.rows){
  if(!row.supported||!row.camera?.permitted)continue;const p=row.state;if(!(p.x>=-120&&p.x<120&&p.z>=0&&p.z<240))continue;
  const eye=new T.Vector3().fromArray(row.camera.eye),clip=new T.Matrix4().fromArray(row.camera.glClip),frustum=new T.Frustum().setFromProjectionMatrix(clip);
  draw({x:p.x,z:p.z,mx:0,mz:0},true,frustum,eye,true,row.dt,row.reset,{time:row.time},true);
  const rows=draw.shadowCasters().map(m=>{const i=id.get(m);check(Number.isInteger(i),'foreign source tile');selected.add(i);return {id:i,start:m.geometry.drawRange.start,count:m.geometry.drawRange.count,inner:m.material===inner,offset:m.position.toArray()};});
  maxDraws=Math.max(maxDraws,rows.length);witness.push({trace:trace.name,tick:row.tick,phase:row.phase,warp:row.warp,actionIndex:row.actionIndex,source:[p.x,p.z],eye:row.camera.eye,glClip:row.camera.glClip,rows});
 }}
 check(witness.length===2702,'unexpected source admission coverage');
 // Pin original raw position/tint and indexed lane bytes, not a reconstruction
 // with altered vertex IDs or UV lane positions. Keep exact source windows
 // even if some source material families are explicitly excluded at draw.
 const payload=[],manifestRows=[];let offset=0;
 for(const row of geometry){const g=row.geometry;delete row.geometry;const supported=selected.has(row.id);if(!supported){manifestRows.push({...row,packed:false});continue;}
  const p=g.attributes.position.array,c=g.attributes.tint.array,index=g.index.array;
  const vertices=new Uint8Array(row.vertices*16),view=new DataView(vertices.buffer);
  for(let i=0;i<row.vertices;i++){for(let j=0;j<3;j++)view.setFloat32(i*16+j*4,p[i*3+j],true);vertices.set(c.subarray(i*4,i*4+4),i*16+12);}
  const ib=bytes(index);const kinds={};for(let i=0;i<index.length;i+=3){const k=c[index[i]*4+3];check(c[index[i+1]*4+3]===k&&c[index[i+2]*4+3]===k,'nonconstant flat material kind');kinds[k]=(kinds[k]??0)+3;}
  const vo=offset;payload.push(vertices);offset+=vertices.length;const io=offset;payload.push(ib);offset+=ib.length;
  // Every next source vertex stream starts at a four-byte aligned address.
  const pad=(4-offset%4)%4;if(pad){payload.push(new Uint8Array(pad));offset+=pad;}
  manifestRows.push({...row,packed:true,vertexOffset:vo,indexOffset:io,vertexSHA256:await sha(vertices),indexSHA256:await sha(ib),originalPositionSHA256:await sha(bytes(p)),originalTintSHA256:await sha(bytes(c)),kinds});
 }
 const meshPayload=new Uint8Array(offset);let cursor=0;for(const b of payload){meshPayload.set(b,cursor);cursor+=b.length;}
 // Exact actual canvas textures are generated by original makeBlocks. Read
 // all mips from Three's actual GPU textures (not from external images).
 async function texture(id,tex){renderer.initTexture(tex);const h=tex.image.height,w=tex.image.width,texture=renderer.properties.get(tex).__webglTexture;check(texture&&tex.flipY&&tex.generateMipmaps&&tex.colorSpace===T.NoColorSpace,'source canvas texture '+id);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const levels=[],data=[];let at=0;
  for(let i=0;i<=Math.floor(Math.log2(Math.max(w,h)));i++){const width=Math.max(1,w>>i),height=Math.max(1,h>>i),b=new Uint8Array(width*height*4);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,i);check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'incomplete '+id+' mip '+i);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);check(gl.getError()===gl.NO_ERROR,'read mip '+id);levels.push({width,height,offset:at,bytes:b.length,sha256:await sha(b)});at+=b.length;data.push(b);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);const b=new Uint8Array(at);let k=0;for(const l of data){b.set(l,k);k+=l.length;}
  return {id,width:w,height:h,bytes:at,sha256:await sha(b),anisotropy:tex.anisotropy,levels,base64:encode(b)};
 }
 const stores=await texture('stores',u.stores.value),passes=await texture('passes',u.passes.value),adverts=await texture('adverts',u.adverts.value);
 const sourceShader={vertex:mat.vertexShader,fragment:mat.fragmentShader};for(const material of [mat,inner])check(material.side===T.DoubleSide&&!material.transparent&&material.depthWrite&&material.depthTest&&material.depthFunc===T.LessEqualDepth&&material.colorWrite,'original source facade opaque state');check(inner.vertexShader===mat.vertexShader&&inner.fragmentShader===mat.fragmentShader&&inner.defines.INSIDE_FACADE===1&&!Object.keys(mat.defines).length,'source stock material variants');
 const towerIDs=obstacles.filter(o=>o.kind==='tower'&&o.x>=-540&&o.x<=540&&o.z>=-420&&o.z<=660).map(o=>o.serial);const vertexCount=manifestRows.filter(r=>r.packed).reduce((n,r)=>n+r.vertices,0),indexCount=manifestRows.filter(r=>r.packed).reduce((n,r)=>n+r.indices,0);
 draw.release();renderer.dispose();
 return {manifest:{schema:1,sourceRevision:source.pin,sourceTree:source.tree,three:187,kind:'city.buildings.stock.actual.tile-window',reach:305.76,horizonRange:660.04,margin,geometrySHA256:await sha(meshPayload),geometryBytes:offset,vertexCount,indexCount,tileCount:selected.size,passSignKind,passSignRows,rows:manifestRows,towerIDs,sourceVertexSHA256:await sha(new TextEncoder().encode(sourceShader.vertex)),sourceFragmentSHA256:await sha(new TextEncoder().encode(sourceShader.fragment)),textures:[stores,passes,adverts].map(({base64,...t})=>t)},geometryBase64:encode(meshPayload),textures:[stores,passes,adverts],sourceShader,sourceReadback,witness:{rows:witness,maxDraws,coverage:witness.length}};
}
