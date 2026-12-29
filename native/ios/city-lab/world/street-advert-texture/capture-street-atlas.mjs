// A real local WebGL2/program-and-texture capture from the pinned source modules.
import {probeFragment} from '/probe.mjs';
import * as T from 'three';
import {makeStreetProps} from '/src/city/street-view.js';
import {lightbox} from '/src/city/nightlife.js';
export async function capture() {
  const check=(c,m)=>{if(!c)throw Error(m)};
  const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  const encode=b=>{let s='';for(let i=0;i<b.length;i+=0x4000)s+=String.fromCharCode(...b.subarray(i,i+0x4000));return btoa(s)};
  check(T.REVISION==='187','Three 0.187.0 required');
  const source=lightbox(),atlas=source.image;check(atlas.width===512&&atlas.height===1024,'source lightbox dimensions');
  const raw=atlas.getContext('2d').getImageData(0,0,512,1024).data;
  check(source.isCanvasTexture && source.flipY && !source.premultiplyAlpha && source.generateMipmaps && source.colorSpace===T.NoColorSpace && source.format===T.RGBAFormat && source.type===T.UnsignedByteType && source.wrapS===T.ClampToEdgeWrapping && source.wrapT===T.ClampToEdgeWrapping && source.magFilter===T.LinearFilter && source.minFilter===T.LinearMipmapLinearFilter && source.anisotropy===2,'source sampler variant');
  const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext();
  check(gl instanceof WebGL2RenderingContext,'WebGL2 required');
  const scene=new T.Scene(),u={reach:{value:305.76},adverts:{value:source}};let it=makeStreetProps(scene,u,()=>{});while(!it.next().done){};
  const mesh=scene.children.find(x=>x.isInstancedMesh),glow=scene.children.find(x=>x.isPoints);check(mesh&&glow,'missing real source material');
  const camera=new T.PerspectiveCamera(72,1,.08,660.04);
  renderer.compile(scene,camera);
  function program(m){const p=renderer.properties.get(m).currentProgram.program;check(gl.getProgramParameter(p,gl.LINK_STATUS),'unlinked source program');const list=[];for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const x=gl.getActiveUniform(p,i);if(x.type===gl.SAMPLER_2D)list.push(x.name)}return list.sort()}
  const linked=program(mesh.material),glowLinked=program(glow.material);
  check(linked.join(',')==='adverts'&&!glowLinked.length,'unexpected active sampler(s)');
  const uniforms=Array.from(mesh.material.fragmentShader.matchAll(/uniform sampler2D\s+([^;]+);/g),m=>m[1]).sort();
  check(uniforms.join(',')==='adverts,rough,tideMap','unexpected declared textures');
  // Read texels of the *actual* WebGLTexture Three constructed, including every mip.
  renderer.initTexture(source);const texture=renderer.properties.get(source).__webglTexture;check(texture,'missing GPU texture');
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  const chunks=[],levels=[];let off=0;
  for(let l=0;l<=10;l++) {const w=Math.max(1,512>>l),h=Math.max(1,1024>>l),p=new Uint8Array(w*h*4);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,l);
    check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'incomplete framebuffer mip '+l);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);check(!gl.getError(),'readPixels mip '+l);
    if(l===0){for(let y=0;y<h;y++)for(let x=0;x<w*4;x++)check(p[y*w*4+x]===raw[(h-1-y)*w*4+x],'GL orientation/channel differs');}
    for(let i=3;i<p.length;i+=4)check(p[i]===255,'unexpected transparent texel');
    levels.push({level:l,width:w,height:h,offset:off,bytes:p.length,sha256:await digest(p)});off+=p.length;chunks.push(p);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);const evidence=probeFragment(gl,renderer.properties.get(mesh.material).currentProgram.program,texture,chunks[0]);source.dispose();renderer.dispose();
  const bytes=new Uint8Array(off);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length;}
  return {evidence,metadata:{schema:1,sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',three:187,streetFragmentSHA256:await digest(new TextEncoder().encode(mesh.material.fragmentShader)),declared:uniforms,linked,glowLinked,storage:'rgba8Unorm',orientation:'row0=v0 (source WebGL readPixels), original tile UV unchanged',sampler:'clamp-linear-trilinear-anisotropy2',canvasTopDownSHA256:await digest(raw),bytes:off,sha256:await digest(bytes),levels},base64:encode(bytes)};
}
