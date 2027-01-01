// Genuine original GLSL sphere draw and distinct fixed-ray source probes.
// Host ANGLE/SwiftShader/WebGL is not Metal or iPhone proof.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [root,statePath,stateSHA,output]=process.argv.slice(2);assert(root&&statePath&&stateSHA&&output&&process.argv.length===6)
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR??'node_modules/playwright','index.mjs')).href)
const sha=d=>createHash('sha256').update(d).digest('hex')
const files={}
for(const [f,digest] of Object.entries({'SkyPositions.bin':'0d91b37d08d9551784bcd8e894b545f3170f4456a4b5036ed7275fb99a0117ab',
 'SkyIndices.bin':'e8fbdc8efee93d554145c26f566b1644aba6eeb2025c670d8e5b0d6cca3865c3',
 'SkyVertex.glsl':'bd0aa8ae6794eebb48c120fbc4ce0c5a7dfca22e95b0a75252d53d908211c83e',
 'SkyFragment.glsl':'da6cf47ed14ddbcda9acd0cd3720e030ec118848fe4c016c5c72bfad93965b00',
 'Rough.bin':'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3','Tide.bin':'50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'})){
 const b=await readFile(join(root,f));assert.equal(sha(b),digest,f);files[f]=f.endsWith('.bin')?b.toString('base64'):b.toString()
}
const stateBytes=await readFile(statePath);assert.equal(sha(stateBytes),stateSHA);const states=JSON.parse(stateBytes)
assert(Array.isArray(states)&&states.length>=2&&states.every(s=>s.scope===91&&s.uniform.length===8&&s.uniform[4][3]>0&&s.uniform[4][3]<=s.uniform[4][2]&&s.uniform[4][2]<=1&&s.uniform[6].every(x=>x===0)&&s.uniform[7].every(x=>x===0)&&s.uniform[5][2]===0&&s.eye.length===3&&s.width===986&&s.height===455))
assert(states.some(s=>s.uniform[4][3]>.002),'at least one actual active reef branch')
const rays=[]
for(const elevation of [-.6,-.105,-.075,-.01,.035,.04,.045,.055,.12,.19,.28,.32,.46,.71,.77,.94,.99]){
 for(const angle of [-.17,0,.4,1.9,3.3,4.7]){
   const h=Math.sqrt(1-elevation*elevation);rays.push([Math.sin(angle)*h,elevation,-Math.cos(angle)*h])
 }
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort())
 const receipt=await page.evaluate(({files,states,rays})=>{
  const check=(v,s)=>{if(!v)throw Error(s)}
  const canvas=document.createElement('canvas'),g=canvas.getContext('webgl2',{antialias:false});check(g,'actual WebGL2')
  check(g.getExtension('EXT_color_buffer_float'),'actual float probe readback')
  const rendererInfo=g.getExtension('WEBGL_debug_renderer_info')
  const renderer=rendererInfo?g.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)
  const bytes=k=>Uint8Array.from(atob(files[k]),c=>c.charCodeAt(0))
  const shader=(type,s)=>{const a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);check(g.getShaderParameter(a,g.COMPILE_STATUS),g.getShaderInfoLog(a));return a}
  const link=(v,f)=>{const p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));g.linkProgram(p);check(g.getProgramParameter(p,g.LINK_STATUS),g.getProgramInfoLog(p));return p}
  const glsl='#version 300 es\nprecision highp float;\n'
  const original=files['SkyFragment.glsl'].replace('varying vec3 v;','in vec3 v;').replaceAll('gl_FragColor','color')
  const transfer=`vec4 sRGBTransferEOTF(vec4 value){
  return vec4(mix(pow(value.rgb * 0.9478672986 + vec3(0.0521327014),vec3(2.4)),
    value.rgb * 0.0773993808,lessThanEqual(value.rgb,vec3(0.04045))),value.a);}`
  const frag=glsl+'out vec4 color;uniform vec3 cameraPosition;\n'+transfer+original.replaceAll('texture2D(','texture(')
  const probeFrag=glsl+'out vec4 color;uniform vec3 cameraPosition;\n'+transfer+
    original.replaceAll('texture2D(rough,','sourceLOD0(rough,').replaceAll('texture2D(tideMap,','sourceLOD0(tideMap,')
  const probeSource=probeFrag.replace(transfer,'vec4 sourceLOD0(sampler2D t,vec2 p){ivec2 n=textureSize(t,0);vec2 q=p*vec2(n)-.5;ivec2 c=ivec2(floor(q));vec2 f=fract(q);ivec2 a=(c%n+n)%n,b=((c+ivec2(1,0))%n+n)%n,d=((c+ivec2(0,1))%n+n)%n,e=((c+ivec2(1,1))%n+n)%n;vec4 aa=texelFetch(t,a,0),bb=texelFetch(t,b,0),dd=texelFetch(t,d,0),ee=texelFetch(t,e,0);vec4 lo=aa+(bb-aa)*f.x,hi=dd+(ee-dd)*f.x;return lo+(hi-lo)*f.y;}\n'+transfer)
  const vertex=glsl+'in vec3 position;uniform mat4 projectionMatrix,modelViewMatrix;\n'+files['SkyVertex.glsl'].replace('varying vec3 v;','out vec3 v;')
  const sky=link(vertex,frag),wrongDepth=link(vertex.replace('gl_Position.z=gl_Position.w;','gl_Position.z=0.;'),frag)
  const triangle=glsl+'uniform vec3 probe;out vec3 v;void main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));v=probe;gl_Position=vec4(p[gl_VertexID],0.,1.);}'
  const probe=link(triangle,probeSource)
  const diagnosticsBase=[
    ['point','vec3 warp=waterPattern(point*.64);','vec3 warp=waterPattern(point*.64);color=vec4(point,ray.y,r);return;'],
    ['warp','float through=smoothstep(.04,.77,h);','float through=smoothstep(.04,.77,h);color=vec4(warp,swell);return;'],
    ['membrane','col=mix(col,water*vec3(.67,.69,.8),tide*.88);','color=vec4(membrane,through,tide,aperture);return;col=mix(col,water*vec3(.67,.69,.8),tide*.88);'],
    ['water','col=mix(col,water*vec3(.67,.69,.8),tide*.88);','color=vec4(water,col.b);return;col=mix(col,water*vec3(.67,.69,.8),tide*.88);'],
    ['preEOTF','gl_FragColor=sRGBTransferEOTF(vec4(col,1.));','gl_FragColor=vec4(col,1.);']
  ]
  const diagnostics=diagnosticsBase.map(([label,a,b])=>{if(label==='preEOTF'){a=a.replace('gl_FragColor','color');b=b.replace('gl_FragColor','color')}check(probeSource.split(a).length===2,label+' exact source anchor');return [label,link(triangle,probeSource.replace(a,b))]})

  const reefAnchor='if(abyss>.002){';check(probeSource.split(reefAnchor).length===2,'exact original reef branch anchor');const noReef=link(triangle,probeSource.replace(reefAnchor,'if(false){'))
  for(const [label,expr] of [['waterMove','vec3(move,0.)'],['waterWide','wide'],['waterFine','fine'],['waterST','vec3(st,0.)'],['waterCurrent','vec3(current,0.)']]){
    const anchor='return fine*(.73+.43*wide.g)+wide*.36;';check(probeSource.split(anchor).length===2,'actual original water pattern anchor')
    let ss=probeSource.replace(anchor,'return '+expr+';')
    const after='float through=smoothstep(.04,.77,h);';check(ss.split(after).length===2,'actual original water call anchor')
    ss=ss.replace(after,'float through=smoothstep(.04,.77,h);color=vec4(warp,swell);return;')
    diagnostics.push([label,link(triangle,ss)])
  }
  const marker=link(glsl+'void main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));gl_Position=vec4(p[gl_VertexID],.4,1.);}',
             glsl+'out vec4 color;void main(){color=vec4(0.,1.,0.,1.);}')
  const makeTexture=(name,w,h)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t)
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,bytes(name))
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.REPEAT)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);return t}
  const rough=makeTexture('Rough.bin',512,512),tide=makeTexture('Tide.bin',192,192)
  const sphere=g.createVertexArray();g.bindVertexArray(sphere)
  const vb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,bytes('SkyPositions.bin'),g.STATIC_DRAW)
  const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,bytes('SkyIndices.bin'),g.STATIC_DRAW)
  const naked=g.createVertexArray()
  function target(w,h,float){
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,float?g.RGBA32F:g.RGBA8,w,h,0,g.RGBA,float?g.FLOAT:g.UNSIGNED_BYTE,null)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
    const b=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,b);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0)
    const d=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,d);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,d);check(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE,'framebuffer')
    return {w,h,t,b,d}
  }
  function bind(p,s){
    g.useProgram(p);const u=s.uniform
    const l=n=>g.getUniformLocation(p,n)
    for(const [name,index] of [['zenith',1],['haze',2],['accent',3],['cameraPosition',0]])g.uniform3fv(l(name),u[index].slice(0,3))
    for(const [name,x] of [['clock',u[4][0]],['tideTime',u[4][1]],['submerged',u[4][2]],['abyss',u[4][3]],['twilight',u[5][0]],['magic',u[5][1]],['pcAerialFx',u[5][2]]])g.uniform1f(l(name),x)
    g.uniform4fv(l('storm'),u[6]);g.uniform4fv(l('squall'),u[7])
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,rough);g.uniform1i(l('rough'),0)
    g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,tide);g.uniform1i(l('tideMap'),1)
  }
  const images=[]
  for(const s of []){
    const w=s.width,h=s.height,fb=target(w,h,false)
    const mx=Math.floor(w/4),my=Math.floor(h/4),mw=Math.floor(w/2),mh=Math.floor(h/2)
    function render(p,cull){
      g.bindFramebuffer(g.FRAMEBUFFER,fb.b);g.viewport(0,0,w,h);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE)
      g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true);g.clearColor(0,0,0,0);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
      g.bindVertexArray(naked);g.useProgram(marker);g.enable(g.SCISSOR_TEST);g.scissor(mx,my,mw,mh);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.SCISSOR_TEST)
      g.bindVertexArray(sphere);bind(p,s);const i=g.getAttribLocation(p,'position');g.bindBuffer(g.ARRAY_BUFFER,vb);g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,12,0)
      g.uniformMatrix4fv(g.getUniformLocation(p,'projectionMatrix'),false,s.projection)
      g.uniformMatrix4fv(g.getUniformLocation(p,'modelViewMatrix'),false,s.modelView)
      g.enable(g.CULL_FACE);g.frontFace(g.CCW);g.cullFace(cull);g.depthMask(false);g.drawElements(g.TRIANGLES,2496,g.UNSIGNED_SHORT,0)
      const out=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,out)
      check(g.getError()===g.NO_ERROR,'actual sphere draw')
      let preserved=0,covered=0,unique=new Set()
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const p=(y*w+x)*4,inner=x>=mx&&x<mx+mw&&y>=my&&y<my+mh
        if(inner){if(out[p]===0&&out[p+1]===255&&out[p+2]===0&&out[p+3]===255)preserved++}
        else if(out[p+3]===255){covered++;unique.add(out[p]+256*out[p+1]+65536*out[p+2])}
      }
      return {preserved,covered,unique:unique.size}
    }
    const original=render(sky,g.FRONT),badDepth=render(wrongDepth,g.FRONT),badCull=render(sky,g.BACK)
    check(original.preserved===mw*mh&&original.covered===w*h-mw*mh&&original.unique>20,'original far/BackSide sphere coverage')
    check(badDepth.preserved<original.preserved,'wrong far depth did not erase marker')
    check(badCull.covered===0,'wrong sphere side unexpectedly covers inside')
    images.push({label:s.label,w,h,original,badDepth,badCull})
    g.deleteFramebuffer(fb.b);g.deleteRenderbuffer(fb.d);g.deleteTexture(fb.t)
  }
  // Instrument actual original GLSL only to freeze texture LOD at zero for
  // a deterministic separate numeric-reference probe (not a pixel claim).
  const fb=target(1,1,true);g.bindFramebuffer(g.FRAMEBUFFER,fb.b);g.viewport(0,0,1,1);g.disable(g.CULL_FACE);g.disable(g.DEPTH_TEST);g.bindVertexArray(naked)
  const probes=[]
  const wi=states.findIndex(s=>s.label==='north-spine:12582');check(wi>=0,'actual worst frame')
  const s=states[wi],ray=[0.6663861,0.71,0.22766106]
  for(const [label,program] of diagnostics){
    bind(program,s);g.uniform3fv(g.getUniformLocation(program,'probe'),ray);g.drawArrays(g.TRIANGLES,0,3);const col=new Float32Array(4);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,col);check(col.every(Number.isFinite),'actual source diagnostic output');probes.push({label,linear:Array.from(col)})
  }
  return {renderer,actualWorst:s.label,ray,probes}
  for(const [i,s] of states.entries()){
    function sample(program,ray){bind(program,s);g.uniform3fv(g.getUniformLocation(program,'probe'),ray);g.drawArrays(g.TRIANGLES,0,3);const col=new Float32Array(4);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,col);check(col.every(Number.isFinite)&&col[3]===1,'actual original ray probe');return Array.from(col)}
    for(const ray of rays){const col=sample(probe,ray),mutant=sample(noReef,ray);const max=Math.max(...col.map((v,k)=>Math.abs(v-mutant[k])));
      probes.push({state:i,ray:ray.map(Math.fround),linear:col,noReef:mutant,delta:max})
    }
  }
  check(g.getError()===g.NO_ERROR,'actual source probes')
  const active=probes.filter(p=>states[p.state].uniform[4][3]>.002),dormant=probes.filter(p=>states[p.state].uniform[4][3]<=.002);check(active.some(p=>p.delta>1e-4),'active original reef branch mutation discriminated');return {renderer,images,probes,activeCount:active.length,activeChanged:active.filter(p=>p.delta>1e-5).length,dormantCount:dormant.length,dormantMax:Math.max(0,...dormant.map(p=>p.delta)),activeMax:Math.max(...active.map(p=>p.delta))}
 },{files,states,rays})
 console.log('OBSERVED91_REEF_SKY_SOURCE_COMPONENT_DIAGNOSTIC',JSON.stringify(receipt))
 await writeFile(output,JSON.stringify(receipt),{flag:'wx'})
}finally{await browser.close()}
