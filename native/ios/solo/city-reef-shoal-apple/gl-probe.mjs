import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const [inputDir,manifestFile,out,modeArg]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex'),read=n=>fs.readFileSync(n)
const manifestBytes=read(manifestFile),manifest=JSON.parse(manifestBytes),vert=read(join(inputDir,'Vertex.glsl')),frag=read(join(inputDir,'Fragment.glsl')),asset=read(join(inputDir,'ReefShoal.assets.bin'))
assert.equal(sha(vert),manifest.vertexSHA);assert.equal(sha(frag),manifest.fragmentSHA);assert.equal(sha(asset),manifest.assetSHA)
assert.equal(sha(asset),'f395cd961b345b83f75431812d4b58e80b7b7ab07a508591f25aeeb5d439479a')
assert.equal(asset.length,1660)
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR,'index.mjs')).href)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
fs.mkdirSync(out,{recursive:false})
try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort())
 const setup=await page.evaluate(({vertex,fragment,asset})=>{
  const check=(v,s)=>{if(!v)throw Error(s)}
  const canvas=document.createElement('canvas'),g=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false});check(g,'actual WebGL2')
  check(g.getExtension('EXT_color_buffer_float'),'actual depth readback')
  const dbg=g.getExtension('WEBGL_debug_renderer_info'),renderer=dbg?g.getParameter(dbg.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const shader=(type,s)=>{const a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);check(g.getShaderParameter(a,g.COMPILE_STATUS),g.getShaderInfoLog(a));return a}
  const link=(v,f)=>{const p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));g.linkProgram(p);check(g.getProgramParameter(p,g.LINK_STATUS),g.getProgramInfoLog(p));return p}
  const fish=link(vertex,fragment)
  const full='#version 300 es\nprecision highp float;uniform float z;void main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));gl_Position=vec4(p[gl_VertexID],z*2.-1.,1.);}'
  const marker=link(full,'#version 300 es\nprecision highp float;uniform vec4 ink;out vec4 color;void main(){color=ink;}')
  const copy=link(full,'#version 300 es\nprecision highp float;uniform highp sampler2D src;out vec4 result;void main(){result=vec4(texelFetch(src,ivec2(gl_FragCoord.xy),0).r,0.,0.,1.);}')
  const vao=g.createVertexArray();g.bindVertexArray(vao);g.useProgram(fish)
  const raw=decode(asset),vb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,raw.subarray(64,1408),g.STATIC_DRAW)
  for(const [name,size,offset]of [['position',3,0],['uv',2,12],['pigment',3,20]]){
   const loc=g.getAttribLocation(fish,name)
   if(loc<0){check(name==='uv','source primary attribute '+name);continue} // original inactive non-WHALE UV
   g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,size,g.FLOAT,false,32,offset)
  }
  const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,raw.subarray(1408),g.STATIC_DRAW)
  const instance=g.createBuffer(),loc=g.getAttribLocation(fish,'instanceMatrix');check(loc>=0,'actual source matrix attribute')
  g.bindBuffer(g.ARRAY_BUFFER,instance);g.bufferData(g.ARRAY_BUFFER,160*64,g.DYNAMIC_DRAW)
  for(let n=0;n<4;n++){g.enableVertexAttribArray(loc+n);g.vertexAttribPointer(loc+n,4,g.FLOAT,false,64,n*16);g.vertexAttribDivisor(loc+n,1)}
  const empty=g.createVertexArray(),targets={},copies={}
  function tex(format,w,h,format2,type){
   const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,format,w,h,0,format2,type,null)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
   return t
  }
  function target(w,h,fmt){
   const color=tex(fmt==='srgb'?g.SRGB8_ALPHA8:g.RGBA8,w,h,g.RGBA,g.UNSIGNED_BYTE),z=tex(g.DEPTH_COMPONENT32F,w,h,g.DEPTH_COMPONENT,g.FLOAT)
   const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,color,0);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,z,0)
   check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'actual target')
   return {fb,z,w,h}
  }
  function depthCopy(w,h){
   const fb=g.createFramebuffer(),color=tex(g.RGBA32F,w,h,g.RGBA,g.FLOAT)
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,color,0);check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'depth capture target');return {fb,w,h}
  }
  function blend(on){
   if(on){g.enable(g.BLEND);g.blendEquationSeparate(g.FUNC_ADD,g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA)}
   else g.disable(g.BLEND)
  }
  function mark(s,strip,ink,z,write,b){
   g.bindVertexArray(empty);g.useProgram(marker)
   g.uniform1f(g.getUniformLocation(marker,'z'),z);g.uniform4fv(g.getUniformLocation(marker,'ink'),ink)
   if(strip){g.enable(g.SCISSOR_TEST);g.scissor(s.marker.left,0,s.marker.width,s.height)}else g.disable(g.SCISSOR_TEST)
   if(write!==null){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(write)}
   else{g.disable(g.DEPTH_TEST);g.depthMask(false)}
   blend(b);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.SCISSOR_TEST)
  }
  function draw(s,write,prefix=false){
   if(!s.count)return 0
   check(s.count<=160,'bounded source fish')
   const matrix=decode(s.originalMatrix),u=new Float32Array(decode(s.originalUniform).buffer);check(matrix.length===s.count*64&&u.length===36,'source raw words')
   g.bindVertexArray(vao);g.useProgram(fish);g.bindBuffer(g.ARRAY_BUFFER,instance);g.bufferSubData(g.ARRAY_BUFFER,0,matrix)
   g.uniformMatrix4fv(g.getUniformLocation(fish,'modelViewMatrix'),false,u.subarray(0,16))
   g.uniformMatrix4fv(g.getUniformLocation(fish,'projectionMatrix'),false,u.subarray(16,32))
   g.uniform1f(g.getUniformLocation(fish,'clock'),u[32]);g.uniform1f(g.getUniformLocation(fish,'depthMix'),u[33])
   g.disable(g.CULL_FACE);g.depthFunc(g.LEQUAL);g.enable(g.DEPTH_TEST);g.depthMask(write);blend(true)
   g.drawElementsInstanced(g.TRIANGLES,126,g.UNSIGNED_SHORT,0,prefix?Math.min(64,s.count):s.count);return 1
  }
  async function compress(bytes){
   const a=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
   let text='';for(let i=0;i<a.length;i+=0x8000)text+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(text)
  }
  async function capture(s,fmt,mode,rawRead){
   const w=s.width,h=s.height,k=fmt+w+'x'+h,fb=targets[k]??=target(w,h,fmt),dp=copies[w+'x'+h]??=depthCopy(w,h)
   g.bindFramebuffer(g.FRAMEBUFFER,fb.fb);g.viewport(0,0,w,h);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE);g.enable(g.DITHER)
   g.depthMask(true);g.disable(g.BLEND);g.clearColor(0,0,0,0);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   mark(s,false,[.018,.038,.075,.4],1,null,false)
   const ordered=['ordered','wrongDepth','markerOnly'].includes(mode)
   if(ordered)mark(s,true,[.15,.42,.18,1],s.marker.nearDepth,true,false)
   const draws=mode==='markerOnly'?0:draw(s,mode!=='wrongDepth',mode==='prefix64')
   if(ordered)mark(s,false,[.52,.11,.07,.37],s.marker.farDepth,false,true)
   const raw=new Uint8Array(w*h*4),rgba=new Uint8Array(raw.length)
   g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,raw)
   for(let y=0;y<h;y++)rgba.set(raw.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4)
   g.bindFramebuffer(g.FRAMEBUFFER,dp.fb);g.viewport(0,0,w,h);g.disable(g.DEPTH_TEST);g.depthMask(false);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DITHER)
   g.bindVertexArray(empty);g.useProgram(copy);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,fb.z)
   g.uniform1i(g.getUniformLocation(copy,'src'),0);g.uniform1f(g.getUniformLocation(copy,'z'),0);g.drawArrays(g.TRIANGLES,0,3)
   const dz=new Float32Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.FLOAT,dz)
   const depth=new Float32Array(w*h),columns=new Array(w).fill(0)
   let active=0,lo=w,hi=-1
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const z=dz[((h-y-1)*w+x)*4];depth[y*w+x]=z
    if(z<1){active++;columns[x]++;lo=Math.min(lo,x);hi=Math.max(hi,x)}
   }
   check(g.getError()===g.NO_ERROR&&depth.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'original depth/color readback')
   const m=active?columns.reduce((r,n,j)=>n>columns[r]?j:r,lo):w>>1
   return {draws,active,lo,hi,peakColumn:m,columns:rawRead?undefined:columns,rgba:rawRead?await compress(rgba):null,depth:rawRead?await compress(new Uint8Array(depth.buffer)):null}
  }
  globalThis.captureShoal=capture
  return {renderer,version:g.getParameter(g.VERSION),shading:g.getParameter(g.SHADING_LANGUAGE_VERSION),uvActive:g.getAttribLocation(fish,'uv')>=0,sourceGLSL:true,depthWrite:true,normalBlend:true,sourceWhaleDefine:false}
 },{vertex:vert.toString(),fragment:frag.toString(),asset:asset.toString('base64')})
 const records=[],scan=modeArg==='scan',tail=modeArg==='tail'
 for(const s of manifest.samples){
  if(tail){
   const f=await page.evaluate(s=>globalThis.captureShoal(s,'srgb','baseA',true),s),p=await page.evaluate(s=>globalThis.captureShoal(s,'srgb','prefix64',true),s)
   const a=gunzipSync(Buffer.from(f.rgba,'base64')),b=gunzipSync(Buffer.from(p.rgba,'base64')),c=gunzipSync(Buffer.from(f.depth,'base64')),d=gunzipSync(Buffer.from(p.depth,'base64'))
   let color=0,depth=0
   for(let j=0;j<a.length;j+=4){if(a.readUInt32LE(j)!==b.readUInt32LE(j))color++;if(c.readUInt32LE(j)!==d.readUInt32LE(j))depth++}
   records.push({key:s.key,sourceIndex:s.sourceIndex,count:s.count,fullPixels:f.active,prefixPixels:p.active,colorDifferencePixels:color,depthDifferencePixels:depth})
   console.log('SHOAL_GL_TAIL_SCAN',s.key,s.count,f.active,p.active,color,depth)
  }else if(scan){
   const r=await page.evaluate(s=>globalThis.captureShoal(s,'srgb','baseA',false),s)
   records.push({key:s.key,sourceIndex:s.sourceIndex,real:s.real,count:s.count,draws:r.draws,pixels:r.active,lo:r.lo,hi:r.hi,peakColumn:r.peakColumn,columns:r.columns})
   console.log('SHOAL_GL_SCAN',s.key,s.count,r.active,r.lo,r.hi,r.peakColumn)
  }else{
   const dir=join(out,s.key);fs.mkdirSync(dir)
   for(const fmt of ['srgb','linear'])for(const mode of (fmt==='srgb'?['baseA','baseB','ordered','wrongDepth','markerOnly',...(s.expectTail?['prefix64']:[])]:['baseA','baseB'])){
    const r=await page.evaluate(({s,fmt,mode})=>globalThis.captureShoal(s,fmt,mode,true),{s,fmt,mode})
    const c=Buffer.from(r.rgba,'base64'),z=Buffer.from(r.depth,'base64'),cr=gunzipSync(c),zr=gunzipSync(z)
    assert.equal(cr.length,s.width*s.height*4);assert.equal(zr.length,cr.length)
    const colorFile=fmt+'-'+mode+'.rgba.gz',depthFile=fmt+'-'+mode+'.depth.gz'
    fs.writeFileSync(join(dir,colorFile),c);fs.writeFileSync(join(dir,depthFile),z)
    records.push({key:s.key,fmt,mode,sourceIndex:s.sourceIndex,draws:r.draws,depthPixels:r.active,colorSHA:sha(cr),depthSHA:sha(zr),colorFile,depthFile})
    console.log('SHOAL_GL_CAPTURE',s.key,fmt,mode,r.draws,r.active)
   }
  }
 }
 fs.writeFileSync(join(out,tail?'tail-receipt.json':scan?'scan-receipt.json':'gl-receipt.json'),JSON.stringify({manifestSHA:sha(manifestBytes),actualWebGL:true,actualMetal:false,physicalDevice:false,setup,records})+'\n')
 console.log('SHOAL_GL_COMPLETE',records.length,scan)
}finally{await browser.close()}
