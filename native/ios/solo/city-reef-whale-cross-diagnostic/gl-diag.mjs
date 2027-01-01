// Narrow authentic source diagnostic. No production modification/drawable.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const [compactRoot,assetPath,generated,out]=process.argv.slice(2)
assert(process.argv.length===6&&process.version==='v24.24.0')
const sha=b=>createHash('sha256').update(b).digest('hex')
const pin=(p,h)=>{const a=readFileSync(p);assert.equal(sha(a),h,p);return a}
const cap=JSON.parse(pin(join(compactRoot,'compact.json'),'effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'))
const asset=JSON.parse(pin(assetPath,cap.assetSHA));for(const row of Object.values(asset.mesh))assert.equal(sha(Buffer.from(row.b64,'base64')),row.sha256)
const vs=pin(join(generated,'DiagnosticVertex.glsl'),'400bc064692065e92fa59a3a7e8405d9f264123d1dd9841284dbee11654ba248').toString()
const fs=pin(join(generated,'DiagnosticFragment.glsl'),'d9a8955855d855ac2918b4f2379e07027187883938881fe805319d299b2af996').toString()
const tv=pin(join(generated,'ArithmeticVertex.glsl'),'f857f35b25b1ff06b26c7782ce9a514692c961744983fb9b21a95214219ee0ea').toString()
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR??'node_modules/playwright','index.mjs')).href)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
mkdirSync(out,{recursive:false})
const rows=[]
try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort())
 const setup=await page.evaluate(({vs,fs,tv,asset})=>{
  const check=(v,s)=>{if(!v)throw Error(s)}
  const g=document.createElement('canvas').getContext('webgl2',{antialias:false,premultipliedAlpha:false});check(g,'actual WebGL2')
  check(g.getExtension('EXT_color_buffer_float')&&g.getParameter(g.MAX_DRAW_BUFFERS)>=4,'actual full float/integer MRT')
  const dbg=g.getExtension('WEBGL_debug_renderer_info'),renderer=dbg?g.getParameter(dbg.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const shader=(type,s)=>{const a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);check(g.getShaderParameter(a,g.COMPILE_STATUS),g.getShaderInfoLog(a));return a}
  const link=(v,f,tf)=>{const p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));if(tf)g.transformFeedbackVaryings(p,tf,g.INTERLEAVED_ATTRIBS);g.linkProgram(p);check(g.getProgramParameter(p,g.LINK_STATUS),g.getProgramInfoLog(p));return p}
  const diag=link(vs,fs),arith=link(tv,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}', ['dgClip','dgMV','dgDeformed','dgPaint','dgLocal'])
  const full='#version 300 es\nprecision highp float;void main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));gl_Position=vec4(p[gl_VertexID],0.,1.);}'
  const copy=link(full,'#version 300 es\nprecision highp float;uniform highp sampler2D src;out vec4 result;void main(){result=vec4(texelFetch(src,ivec2(gl_FragCoord.xy),0).r,0.,0.,1.);}')
  const ix=new Uint16Array(decode(asset.mesh.index.b64).buffer);check(ix.length===4128,'exact source index count')
  function buffers(program,expanded){const vao=g.createVertexArray();g.bindVertexArray(vao);g.useProgram(program)
   for(const name of ['position','uv','pigment']){const a=asset.mesh[name],b=g.createBuffer(),loc=g.getAttribLocation(program,name);check(loc>=0,'original source active attribute '+name);g.bindBuffer(g.ARRAY_BUFFER,b)
    const src=new Uint32Array(decode(a.b64).buffer);check(src.length===890*a.size,'original vertex count')
    let data=src;if(expanded){data=new Uint32Array(ix.length*a.size);for(let n=0;n<ix.length;n++)for(let j=0;j<a.size;j++)data[n*a.size+j]=src[ix[n]*a.size+j]}
    g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,a.size,g.FLOAT,false,a.size*4,0)
   }
   const inst=g.createBuffer(),loc=g.getAttribLocation(program,'instanceMatrix');check(loc>=0,'actual matrix attributes');g.bindBuffer(g.ARRAY_BUFFER,inst);g.bufferData(g.ARRAY_BUFFER,6*64,g.DYNAMIC_DRAW)
   for(let i=0;i<4;i++){g.enableVertexAttribArray(loc+i);g.vertexAttribPointer(loc+i,4,g.FLOAT,false,64,i*16);g.vertexAttribDivisor(loc+i,1)}
   return {vao,inst,program}
  }
  const dp=buffers(diag,true),ap=buffers(arith,false),empty=g.createVertexArray()
  function setupSource(o,s){g.bindVertexArray(o.vao);g.useProgram(o.program);g.bindBuffer(g.ARRAY_BUFFER,o.inst);g.bufferSubData(g.ARRAY_BUFFER,0,new Uint32Array(s.originalInstanceWords));g.uniformMatrix4fv(g.getUniformLocation(o.program,'modelViewMatrix'),false,s.originalModelView);g.uniformMatrix4fv(g.getUniformLocation(o.program,'projectionMatrix'),false,s.originalGLProjection);g.uniform1f(g.getUniformLocation(o.program,'clock'),s.clockDepth[0]);g.uniform1f(g.getUniformLocation(o.program,'depthMix'),s.clockDepth[1]);}
  function texture(w,h,inner,fmt,type){const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,inner,w,h,0,fmt,type,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return t}
  const w=986,h=455,fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb)
  const tex=[texture(w,h,g.RGBA32F,g.RGBA,g.FLOAT),texture(w,h,g.R32UI,g.RED_INTEGER,g.UNSIGNED_INT),texture(w,h,g.RGBA32F,g.RGBA,g.FLOAT),texture(w,h,g.RGBA32F,g.RGBA,g.FLOAT)]
  const attachments=[g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1,g.COLOR_ATTACHMENT2,g.COLOR_ATTACHMENT3];tex.forEach((v,i)=>g.framebufferTexture2D(g.FRAMEBUFFER,attachments[i],g.TEXTURE_2D,v,0));const z=texture(w,h,g.DEPTH_COMPONENT32F,g.DEPTH_COMPONENT,g.FLOAT);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,z,0);g.drawBuffers(attachments);check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'actual mixed integer and float MRT')
  const depthFB=g.createFramebuffer(),depthColor=texture(w,h,g.RGBA32F,g.RGBA,g.FLOAT);g.bindFramebuffer(g.FRAMEBUFFER,depthFB);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,depthColor,0);check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'actual depth-copy float attachment')
  async function compress(bytes){const cs=new CompressionStream('gzip'),stream=new Blob([bytes]).stream().pipeThrough(cs),a=new Uint8Array(await new Response(stream).arrayBuffer());let text='';for(let i=0;i<a.length;i+=0x8000)text+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(text)}
  function canonical(src,components){const out=new Uint8Array(src.byteLength),s=new Uint8Array(src.buffer);for(let y=0;y<h;y++)out.set(s.subarray((h-y-1)*w*components*4,(h-y)*w*components*4),y*w*components*4);return out}
  async function capture(s){check(s.width===w&&s.height===h&&s.count===1,'actual single-instance compact packet');g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,w,h);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE);g.disable(g.BLEND);g.disable(g.DITHER);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true)
   for(const i of [0,2,3])g.clearBufferfv(g.COLOR,i,new Float32Array(4));g.clearBufferuiv(g.COLOR,1,new Uint32Array(4));g.clearBufferfv(g.DEPTH,0,new Float32Array([1]));setupSource(dp,s);g.drawArraysInstanced(g.TRIANGLES,0,4128,s.count)
   const out={};for(const [i,name] of [[0,'shade'],[1,'primitive'],[2,'local'],[3,'pattern']]){g.readBuffer(attachments[i]);const integer=i===1,bytes=integer?new Uint32Array(w*h):new Float32Array(w*h*4);g.readPixels(0,0,w,h,integer?g.RED_INTEGER:g.RGBA,integer?g.UNSIGNED_INT:g.FLOAT,bytes);out[name]=await compress(canonical(bytes,integer?1:4))}
   g.bindFramebuffer(g.FRAMEBUFFER,depthFB);g.readBuffer(g.COLOR_ATTACHMENT0);g.disable(g.DEPTH_TEST);g.depthMask(false);g.bindVertexArray(empty);g.useProgram(copy);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,z);g.uniform1i(g.getUniformLocation(copy,'src'),0);g.drawArrays(g.TRIANGLES,0,3)
   const d=new Float32Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.FLOAT,d);const depth=new Float32Array(w*h);for(let i=0;i<depth.length;i++)depth[i]=d[i*4];out.depth=await compress(canonical(depth,1));check(g.getError()===g.NO_ERROR,'actual diagnostic draw/readback');return out
  }
  async function arithmetic(s){g.bindFramebuffer(g.FRAMEBUFFER,null);setupSource(ap,s);const tf=g.createTransformFeedback(),buf=g.createBuffer(),bytes=890*s.count*5*16;g.bindTransformFeedback(g.TRANSFORM_FEEDBACK,tf);g.bindBuffer(g.TRANSFORM_FEEDBACK_BUFFER,buf);g.bufferData(g.TRANSFORM_FEEDBACK_BUFFER,bytes,g.STREAM_READ);g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,buf);g.enable(g.RASTERIZER_DISCARD);g.beginTransformFeedback(g.POINTS);g.drawArraysInstanced(g.POINTS,0,890,s.count);g.endTransformFeedback();g.disable(g.RASTERIZER_DISCARD);g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,null);g.bindTransformFeedback(g.TRANSFORM_FEEDBACK,null);g.bindBuffer(g.TRANSFORM_FEEDBACK_BUFFER,buf);const out=new Uint8Array(bytes);g.getBufferSubData(g.TRANSFORM_FEEDBACK_BUFFER,0,out);check(g.getError()===g.NO_ERROR,'actual original vertex transform feedback');g.deleteBuffer(buf);g.deleteTransformFeedback(tf);return await compress(out)}
  globalThis.diagWhale=capture;globalThis.arithWhale=arithmetic
  return {renderer,version:g.getParameter(g.VERSION),drawBuffers:g.getParameter(g.MAX_DRAW_BUFFERS),actualGLSL:true,depth:'DepthComponent32F',target:'RGBA32F/R32UI/RGBA32F/RGBA32F',expandedExactIndices:4128,originalUniqueVertices:890,noBlend:true,noDisplay:true}
 },{vs,fs,tv,asset})
 console.log('WHALE_MRT_GL_SETUP',JSON.stringify(setup));for(const s of cap.samples.filter(s=>['north-spine-5691','west-lateral-12783'].includes(s.label+'-'+s.tick))){const key=s.label+'-'+s.tick,dir=join(out,key);mkdirSync(dir)
  for(const mode of ['A','B']){const r=await page.evaluate(s=>globalThis.diagWhale(s),s);const hashes={};for(const [name,value] of Object.entries(r)){const c=Buffer.from(value,'base64'),raw=gunzipSync(c),n=['primitive','depth'].includes(name)?4:16;assert.equal(raw.length,s.width*s.height*n);writeFileSync(join(dir,mode+'-'+name+'.raw.gz'),c,{flag:'wx'});hashes[name]=sha(raw)}rows.push({key,mode,hashes});console.log('WHALE_MRT_GL_CAPTURE',JSON.stringify(rows.at(-1)))}
  const v=Buffer.from(await page.evaluate(s=>globalThis.arithWhale(s),s),'base64'),raw=gunzipSync(v);assert.equal(raw.length,890*s.count*5*16);writeFileSync(join(dir,'arithmetic.raw.gz'),v,{flag:'wx'});rows.push({key,mode:'arithmetic',hashes:{vertex:sha(raw)}})
 }
 assert.equal(rows.length,6);writeFileSync(join(out,'gl-diag-receipt.json'),JSON.stringify({compactSHA:'effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e',actualWebGL:true,actualAppleMetal:false,physicalDevice:false,setup,rows})+'\n',{flag:'wx'});console.log('WHALE_MRT_GL_COMPLETE cases=2 diagnosticCaptures=4 vertexArithmeticCaptures=2 actualDisplay=false')
}finally{await browser.close()}
