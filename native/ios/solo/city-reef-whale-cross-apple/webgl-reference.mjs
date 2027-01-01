// Actual original authored Three GLSL on WebGL2; no Metal/product/display.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const [compactRoot,assetPath,out]=process.argv.slice(2)
assert(process.argv.length===5&&process.version==='v24.24.0')
const sha=b=>createHash('sha256').update(b).digest('hex')
const pin=(p,h)=>{const a=readFileSync(p);assert.equal(sha(a),h,p);return a}
const compact=JSON.parse(pin(join(compactRoot,'compact.json'),'effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'))
const vertex=pin(join(compactRoot,'Vertex.glsl'),compact.vertexSHA).toString(),fragment=pin(join(compactRoot,'Fragment.glsl'),compact.fragmentSHA).toString()
const asset=JSON.parse(pin(assetPath,compact.assetSHA))
for(const row of Object.values(asset.mesh))assert.equal(sha(Buffer.from(row.b64,'base64')),row.sha256)
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR??'node_modules/playwright','index.mjs')).href)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
mkdirSync(out,{recursive:false})
const modes=['baseA','baseB','ordered','wrongDepth','markerOnly']
const records=[]
try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort())
 const setup=await page.evaluate(({vertex,fragment,asset})=>{
  const check=(v,s)=>{if(!v)throw Error(s)}
  const canvas=document.createElement('canvas'),g=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false});check(g,'actual WebGL2')
  check(g.getExtension('EXT_color_buffer_float'),'actual float depth readback')
  const dbg=g.getExtension('WEBGL_debug_renderer_info'),renderer=dbg?g.getParameter(dbg.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const shader=(type,s)=>{const a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);check(g.getShaderParameter(a,g.COMPILE_STATUS),g.getShaderInfoLog(a));return a}
  const link=(v,f)=>{const p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));g.linkProgram(p);check(g.getProgramParameter(p,g.LINK_STATUS),g.getProgramInfoLog(p));return p}
  const whale=link(vertex,fragment)
  const fullVertex='#version 300 es\nprecision highp float;uniform float z;void main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));gl_Position=vec4(p[gl_VertexID],z*2.-1.,1.);}'
  const marker=link(fullVertex,'#version 300 es\nprecision highp float;uniform vec4 ink;out vec4 color;void main(){color=ink;}')
  const copy=link(fullVertex,'#version 300 es\nprecision highp float;uniform highp sampler2D src;out vec4 result;void main(){result=vec4(texelFetch(src,ivec2(gl_FragCoord.xy),0).r,0.,0.,1.);}')
  const vao=g.createVertexArray();g.bindVertexArray(vao);g.useProgram(whale)
  const glbuffers={}
  for(const name of ['position','uv','pigment']){
   const a=asset.mesh[name],b=g.createBuffer(),loc=g.getAttribLocation(whale,name)
   check(loc>=0,'original source active attribute '+name);g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,decode(a.b64),g.STATIC_DRAW)
   g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,a.size,g.FLOAT,false,a.size*4,0);glbuffers[name]=b
  }
  const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,decode(asset.mesh.index.b64),g.STATIC_DRAW)
  const instances=g.createBuffer(),loc=g.getAttribLocation(whale,'instanceMatrix');check(loc>=0,'actual matrix attributes')
  g.bindBuffer(g.ARRAY_BUFFER,instances);g.bufferData(g.ARRAY_BUFFER,6*64,g.DYNAMIC_DRAW)
  for(let n=0;n<4;n++){g.enableVertexAttribArray(loc+n);g.vertexAttribPointer(loc+n,4,g.FLOAT,false,64,n*16);g.vertexAttribDivisor(loc+n,1)}
  const empty=g.createVertexArray()
  function tex(format,w,h,format2,type){
   const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,format,w,h,0,format2,type,null)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
   return t
  }
  function target(w,h,fmt){
   const color=tex(fmt==='srgb'?g.SRGB8_ALPHA8:g.RGBA8,w,h,g.RGBA,g.UNSIGNED_BYTE)
   const z=tex(g.DEPTH_COMPONENT32F,w,h,g.DEPTH_COMPONENT,g.FLOAT)
   const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,color,0);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,z,0)
   check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'actual color/depth framebuffer '+fmt)
   return {color,z,fb,w,h}
  }
  function depthCopy(w,h){
   const color=tex(g.RGBA32F,w,h,g.RGBA,g.FLOAT),fb=g.createFramebuffer()
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,color,0)
   check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'actual float depth capture framebuffer')
   return {color,fb,w,h}
  }
  const targets={},copies={}
  const get=(w,h,fmt)=>targets[fmt]??=target(w,h,fmt)
  const dcopy=(w,h)=>copies[w+'x'+h]??=depthCopy(w,h)
  function blending(on){
   if(on){g.enable(g.BLEND);g.blendEquationSeparate(g.FUNC_ADD,g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA)}
   else g.disable(g.BLEND)
  }
  function rect(s,where,ink,z,write,blend){
   g.bindVertexArray(empty);g.useProgram(marker)
   g.uniform1f(g.getUniformLocation(marker,'z'),z);g.uniform4fv(g.getUniformLocation(marker,'ink'),ink)
   if(where){g.enable(g.SCISSOR_TEST);g.scissor(s.marker.left,0,s.marker.width,s.height)}else g.disable(g.SCISSOR_TEST)
   if(write!==null){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(write)}
   else {g.disable(g.DEPTH_TEST);g.depthMask(false)}
   blending(blend);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.SCISSOR_TEST)
  }
  function renderWhale(s,write){
   if(!s.count)return 0
   check(s.sceneVisible&&s.count<=6,'actual active source')
   g.bindVertexArray(vao);g.useProgram(whale);g.bindBuffer(g.ARRAY_BUFFER,instances)
   g.bufferSubData(g.ARRAY_BUFFER,0,new Uint32Array(s.originalInstanceWords))
   g.uniformMatrix4fv(g.getUniformLocation(whale,'modelViewMatrix'),false,s.originalModelView)
   g.uniformMatrix4fv(g.getUniformLocation(whale,'projectionMatrix'),false,s.originalGLProjection)
   g.uniform1f(g.getUniformLocation(whale,'clock'),s.clockDepth[0]);g.uniform1f(g.getUniformLocation(whale,'depthMix'),s.clockDepth[1])
   g.disable(g.CULL_FACE);g.depthFunc(g.LEQUAL);g.enable(g.DEPTH_TEST);g.depthMask(write);blending(true)
   g.drawElementsInstanced(g.TRIANGLES,4128,g.UNSIGNED_SHORT,0,s.count);return 1
  }
  async function compress(bytes){
   const cs=new CompressionStream('gzip'),stream=new Blob([bytes]).stream().pipeThrough(cs)
   const a=new Uint8Array(await new Response(stream).arrayBuffer())
   let text='';for(let i=0;i<a.length;i+=0x8000)text+=String.fromCharCode(...a.subarray(i,i+0x8000))
   return btoa(text)
  }
  // Both APIs capture canonical top-left row order; GL readPixels is
  // bottom-left. Depth sampled as float32 into an actual RGBA32F attachment.
  async function capture(s,fmt,mode){
   const fb=get(s.width,s.height,fmt),dp=dcopy(s.width,s.height),w=s.width,h=s.height
   g.bindFramebuffer(g.FRAMEBUFFER,fb.fb);g.viewport(0,0,w,h);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE)
   // Original WebGL state default DITHER on, diagnostic same-format target
   // uses the same setting. Additional dither-off control is one clean
   // reference (not an override of the actual original source target).
   if(mode==='ditherOff')g.disable(g.DITHER);else g.enable(g.DITHER)
   g.depthMask(true);g.disable(g.BLEND);g.clearColor(0,0,0,0);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   rect(s,false,[.018,.038,.075,.4],1,null,false)
   const ordered=['ordered','wrongDepth','markerOnly'].includes(mode)
   if(ordered)rect(s,true,[.15,.42,.18,1],s.marker.nearDepth,true,false)
   let draws=0
   if(mode!=='markerOnly')draws=renderWhale(s,mode!=='wrongDepth')
   if(ordered)rect(s,false,[.52,.11,.07,.37],s.marker.farDepth,false,true)
   const rgba=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,rgba)
   const outRGBA=new Uint8Array(rgba.length)
   for(let y=0;y<h;y++)outRGBA.set(rgba.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4)
   g.bindFramebuffer(g.FRAMEBUFFER,dp.fb);g.viewport(0,0,w,h);g.disable(g.DEPTH_TEST);g.depthMask(false);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DITHER)
   g.bindVertexArray(empty);g.useProgram(copy);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,fb.z)
   g.uniform1i(g.getUniformLocation(copy,'src'),0);g.uniform1f(g.getUniformLocation(copy,'z'),0);g.drawArrays(g.TRIANGLES,0,3)
   const dz=new Float32Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.FLOAT,dz)
   const outZ=new Float32Array(w*h)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)outZ[y*w+x]=dz[((h-y-1)*w+x)*4]
   check(g.getError()===g.NO_ERROR&&outZ.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'actual original draw and depth readback')
   let depthPixels=0,nearPixels=0
   for(const z of outZ){if(z<1)depthPixels++;if(z===.5)nearPixels++}
   return {rgba:await compress(outRGBA),depth:await compress(new Uint8Array(outZ.buffer)),depthPixels,nearPixels,draws}
  }
  globalThis.captureReefWhale=capture
  return {renderer,version:g.getParameter(g.VERSION),shading:g.getParameter(g.SHADING_LANGUAGE_VERSION),formats:['RGBA8','SRGB8_ALPHA8'],depth:'DEPTH_COMPONENT32F sampled into RGBA32F',originalGLSL:true,dither:'default on, extra ditherOff control',straightAlpha:true,depthWrite:true,forceSinglePass:true}
 },{vertex,fragment,asset})
 console.log('REEF_WHALE_ORIGINAL_GL_SETUP',JSON.stringify(setup))
 for(const s of compact.samples){
  const key=s.label+'-'+s.tick;const dir=join(out,key);mkdirSync(dir)
  for(const fmt of ['linear','srgb']){
   const localModes=s.control==='activeFullReefTopClip'?[...modes,'ditherOff']:modes
   for(const mode of localModes){
    const r=await page.evaluate(({s,fmt,mode})=>globalThis.captureReefWhale(s,fmt,mode),{s,fmt,mode})
    const c=Buffer.from(r.rgba,'base64'),z=Buffer.from(r.depth,'base64'),cr=gunzipSync(c),zr=gunzipSync(z)
    assert.equal(cr.length,s.width*s.height*4);assert.equal(zr.length,cr.length)
    const colorFile=fmt+'-'+mode+'.rgba.gz',depthFile=fmt+'-'+mode+'.depth.gz'
    writeFileSync(join(dir,colorFile),c,{flag:'wx'});writeFileSync(join(dir,depthFile),z,{flag:'wx'})
    records.push({key,fmt,mode,control:s.control,draws:r.draws,depthPixels:r.depthPixels,nearPixels:r.nearPixels,colorSHA:sha(cr),depthSHA:sha(zr),colorFile,depthFile})
    console.log('REEF_WHALE_GL_CAPTURE',JSON.stringify(records.at(-1)))
   }
  }
 }
 const receipt={compactSHA:'effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e',actualWebGL:true,actualMetal:false,physicalDevice:false,setup,records}
 writeFileSync(join(out,'gl-receipt.json'),JSON.stringify(receipt)+'\n',{flag:'wx'})
 console.log('REEF_WHALE_GL_COMPLETE captures='+records.length+' compactPackets=9 physicalDevice=false')
}finally{await browser.close()}
