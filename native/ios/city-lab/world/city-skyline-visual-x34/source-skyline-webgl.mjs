// Actual original GLSL numerical probes and native-source geometry raster
// through host ANGLE/SwiftShader. NOT Metal, iPhone, or full City imagery.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [root,witnessPath,advancedPath,materialPath,out]=process.argv.slice(2);assert(root&&witnessPath&&advancedPath&&materialPath&&out&&process.argv.length===7)
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR??'node_modules/playwright','index.mjs')).href)
const sha=d=>createHash('sha256').update(d).digest('hex')
async function read(path,digest){const data=await readFile(path);assert.equal(sha(data),digest,path);return data}
const manifest=JSON.parse(await readFile(join(root,'manifest.json'))),files={}
for(const [name,row] of Object.entries(manifest.assetSHA256)){
 const p=join(root,name.startsWith('source/')?name:`fixtures/${name}`),b=await read(p,row.sha256)
 if(name.startsWith('source/'))files[name]=b.toString();else files[name]=b.toString('base64')
}
const witness=JSON.parse(await read(witnessPath,'f54697a0454a73556940cb0ab5b38c250a9a9a7ef66d28e96eccb973060ef0a1'))
const advanced=JSON.parse(await read(advancedPath,'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e'))
const material=JSON.parse(await read(materialPath,'f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c'))
const views=[];let cursor=0
for(const [i,t] of advanced.traces.entries())for(const [j,r] of t.rows.entries()){
 if(!r.supported)continue
 const m=material.traces[i].rows[j],w=witness.rows[cursor];assert.equal(m.index,j)
 if(cursor===0||(!views.some(v=>v.width<v.height)&&r.width<r.height&&w.rows.length>18)||(!views.some(v=>v.rows.length===75)&&w.rows.length===75)){
  views.push({tag:w.tag,width:r.width,height:r.height,view:r.camera.view,projection:r.camera.glProjection,raw:m.raw,rows:w.rows})
 }
 cursor++
}
assert(views.length>=3&&views.some(v=>v.rows.length===75));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage();await page.route('**/*',r=>r.abort())
 const result=await page.evaluate(({files,views})=>{
  const check=(v,m)=>{if(!v)throw Error(m)}
  const gl=document.createElement('canvas').getContext('webgl2',{antialias:false});check(gl,'actual WebGL2')
  check(gl.getExtension('EXT_color_buffer_float'),'actual float framebuffer')
  const rendererInfo=gl.getExtension('WEBGL_debug_renderer_info'),renderer=rendererInfo?gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  const bytes=n=>Uint8Array.from(atob(files[n]),x=>x.charCodeAt(0))
  const shader=(type,s)=>{const a=gl.createShader(type);gl.shaderSource(a,s);gl.compileShader(a);check(gl.getShaderParameter(a,gl.COMPILE_STATUS),gl.getShaderInfoLog(a));return a}
  const link=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);check(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));return p}
  const head='#version 300 es\nprecision highp float;\n',transfer=`vec4 sRGBTransferEOTF(vec4 value){return vec4(mix(pow(value.rgb*0.9478672986+vec3(0.0521327014),vec3(2.4)),value.rgb*0.0773993808,lessThanEqual(value.rgb,vec3(0.04045))),value.a);}`
  const frag=head+'out vec4 color;uniform vec3 cameraPosition;\n'+transfer+files['source/SkylineFragment.glsl'].replace('varying vec3 v,n;','in vec3 v,n;').replaceAll('texture2D(','texture(').replaceAll('gl_FragColor','color')
  const vertex=head+'in vec3 position,normal;in mat4 instanceMatrix;uniform vec3 cameraPosition;uniform mat4 projectionMatrix,viewMatrix;\n'+files['source/SkylineVertex.glsl'].replace('varying vec3 v,n;','out vec3 v,n;')
  const original=link(vertex,frag),noFade=link(vertex,frag.replace('if(dist<reach*.55||dissolve(dist,.76*horizonRange,horizonRange))discard;',''))
  function bind(p,s){gl.useProgram(p);const u=n=>gl.getUniformLocation(p,n),m=s.raw
    for(const [name,value] of [['cameraPosition',m[0]],['zenith',m[1]],['haze',m[2]],['accent',m[3]]])gl.uniform3fv(u(name),value.slice(0,3))
    gl.uniform4fv(u('storm'),m[10]);gl.uniform1f(u('reach'),m[13][0]);gl.uniform1f(u('horizonRange'),m[13][1]);gl.uniformMatrix4fv(u('projectionMatrix'),false,s.projection);gl.uniformMatrix4fv(u('viewMatrix'),false,s.view)
  }
  function target(w,h,floatMode=false){const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,floatMode?gl.RGBA32F:gl.RGBA8,w,h,0,gl.RGBA,floatMode?gl.FLOAT:gl.UNSIGNED_BYTE,null);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);const d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'framebuffer');return{fb,t,d}}
  const buffers={};for(const name of ['SkylinePositions.bin','SkylineNormals.bin','SkylineIndices.bin']){const b=gl.createBuffer();const kind=name.includes('Indices')?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;gl.bindBuffer(kind,b);gl.bufferData(kind,bytes(name),gl.STATIC_DRAW);buffers[name]=b}
  const instances=gl.createBuffer(),images=[]
  function render(p,s,fb){gl.bindFramebuffer(gl.FRAMEBUFFER,fb.fb);gl.viewport(0,0,s.width,s.height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.cullFace(gl.BACK);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bind(p,s)
    const vao=gl.createVertexArray();gl.bindVertexArray(vao)
    for(const [name,buf] of [['position','SkylinePositions.bin'],['normal','SkylineNormals.bin']]){const i=gl.getAttribLocation(p,name);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[buf]);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,12,0)}
    const matrix=new Float32Array(s.rows.length*16),matrixWords=new Uint32Array(matrix.buffer);for(const [i,r] of s.rows.entries()){matrix[i*16+15]=1;for(const [j,k] of [0,5,10,12,13,14].entries())matrixWords[i*16+k]=r[j+1]}
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,matrix,gl.STREAM_DRAW)
    const loc=gl.getAttribLocation(p,'instanceMatrix');for(let i=0;i<4;i++){gl.enableVertexAttribArray(loc+i);gl.vertexAttribPointer(loc+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(loc+i,1)}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers['SkylineIndices.bin']);gl.drawElementsInstanced(gl.TRIANGLES,36,gl.UNSIGNED_SHORT,0,s.rows.length)
    const data=new Uint8Array(s.width*s.height*4);gl.readPixels(0,0,s.width,s.height,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.deleteVertexArray(vao);check(gl.getError()===gl.NO_ERROR,'actual original skyline raster')
    let covered=0,unique=new Set();for(let i=0;i<data.length;i+=4)if(data[i+3]){covered++;unique.add(data[i]+256*data[i+1]+65536*data[i+2])}return{covered,unique:unique.size}}
  let fadeDiff=0
  for(const s of views){const fb=target(s.width,s.height),a=render(original,s,fb),b=render(noFade,s,fb);check(a.covered>0&&a.unique>1,'actual original skyline visible');check(b.covered>=a.covered,'discard control coverage');fadeDiff+=b.covered-a.covered;images.push({tag:s.tag,rows:s.rows.length,width:s.width,height:s.height,original:a,noFade:b});gl.deleteFramebuffer(fb.fb);gl.deleteTexture(fb.t);gl.deleteRenderbuffer(fb.d)}
  check(fadeDiff>0,'original near/outer fade affected no raster pixels')
  // Controlled real source material probes: original fragment unchanged;
  // use a constant world/normal varying and explicit pixel center. This
  // isolates original color/distance/dither math from geometry rasterization.
  const probeVertex=head+'uniform vec3 worldProbe,normalProbe;out vec3 v,n;void main(){v=worldProbe;n=normalProbe;vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);gl_Position=vec4(p,0.,1.);}'
  const probe=link(probeVertex,frag),fb=target(128,64,true),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.viewport(0,0,128,64);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST)
  const fr=Math.fround,add=(a,b)=>fr(fr(a)+fr(b)),mul=(a,b)=>fr(fr(a)*fr(b)),fract=x=>fr(x-Math.floor(x)),mix=(a,b,t)=>add(mul(a,fr(1-t)),mul(b,t)),smooth=(a,b,x)=>{const u=fr(Math.min(1,Math.max(0,fr(fr(x-a)/fr(b-a)))));return mul(mul(u,u),fr(3-mul(2,u)))}
  let count=0,discarded=0,maxError=0,nearBoundarySkips=0
  for(const s of views){bind(probe,s);const m=s.raw,eye=m[0],reach=m[13][0],horizon=m[13][1]
    for(const distance of [reach*.55-1,reach*.55+1,200,horizon*.76-1,horizon*.76+1,horizon*.87,horizon-1,horizon+1])for(const normal of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])for(const [x,y] of [[0,0],[7,13],[37,42],[99,31]]){
      const world=[fr(eye[0]+distance),eye[1],eye[2]],d=Math.abs(fr(world[0]-eye[0])),f=smooth(mul(horizon,.76),horizon,d)
      const threshold=fract(mul(52.982,fract(add(mul(x+.5,.06711056),mul(y+.5,.00583715)))))
      // A host GPU may contract arithmetic at extremely close dither
      // boundaries. Do not assign arbitrary tie outcomes across compilers.
      if(d>mul(horizon,.76)&&d<horizon&&Math.abs(f-threshold)<.015){nearBoundarySkips++;continue}
      const hidden=d<mul(reach,.55)||(d>mul(horizon,.76)&&(d>=horizon||f>threshold))
      gl.scissor(x,y,1,1);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform3fv(gl.getUniformLocation(probe,'worldProbe'),world);gl.uniform3fv(gl.getUniformLocation(probe,'normalProbe'),normal);gl.drawArrays(gl.TRIANGLES,0,3)
      const actual=new Float32Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.FLOAT,actual);check(gl.getError()===gl.NO_ERROR,'source pixel probe')
      check((actual[3]===0)===hidden,`original fade branch mismatch ${d} ${threshold} ${f} ${actual[3]}`);count++
      if(hidden){discarded++;continue}
      const facing=.48+.14*normal[2]-.1*normal[0]+.16*normal[1],blend=mix(facing,1,smooth(mul(.59,reach),horizon,d))
      for(let j=0;j<3;j++){const base=m[1][j]*.62+[.023,.011,.078][j]+m[3][j]*.065,c=mix(base,m[2][j],blend),linear=c<=.04045?c*.0773993808:Math.pow(c*.9478672986+.0521327014,2.4),error=Math.abs(actual[j]-linear);maxError=Math.max(maxError,error);check(error<0.00012,'original skyline color scalar mismatch')}
    }
  }
  check(count>500&&discarded>0&&discarded<count,'source probe coverage');return{renderer,images,probes:count,discarded,nearBoundarySkips,maxError,fadeDiff}
 },{files,views})
 await writeFile(out,JSON.stringify(result)+'\n',{flag:'wx'});console.log('X34_SKYLINE_ORIGINAL_WEBGL_PASS',JSON.stringify(result))
}finally{await browser.close()}
