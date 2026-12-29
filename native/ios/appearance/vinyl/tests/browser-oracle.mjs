import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const root=new URL('../../../../../',import.meta.url),original=readFileSync(new URL('src/vinyl.js',root),'utf8'),cars=readFileSync(new URL('src/cars.js',root),'utf8')
const gate=cars.match(/bool painted=panel\.y>0\. && coat\.a>=0\.;/)?.[0]
const a=cars.indexOf('if(inked>.5 && painted){'),b=cars.indexOf('\n        if(coat.a<-.5',a)
if(!gate || a<0 || b<0)throw Error('original car shader changed')
const excerpt=cars.slice(a,b),src=excerpt.replace('vec4 ink=texture2D(printMap,uv);','observedUV=vec4(uv,1.,1.);vec4 ink=texture(printMap,uv);')
if(!src.includes('observedUV='))throw Error('missing observation hook')
const hash=v=>createHash('sha256').update(v).digest('hex')
const frag=`#version 300 es
precision highp float;
#define PAINT_DEPTH 1
uniform highp sampler2D printMap;
uniform vec4 uPanel;uniform vec3 printPanel;uniform float inked;
layout(location=0) out vec4 observedUV; layout(location=1) out vec4 observedBase;
void main(){ vec2 panel=uPanel.xy; vec4 coat=vec4(0.,0.,0.,uPanel.z); vec3 N=vec3(0.,uPanel.w,0.);
  vec3 base=vec3(.11,.42,.67),paintRelief=vec3(1); observedUV=vec4(-9.);
  ${gate}
  ${src}
  observedBase=vec4(base,paintRelief.r); }`
function browserMain(fragment){
  const sheet=document.createElement('canvas');sheet.width=sheet.height=512
  const samples=[]
  for(let id=0;id<28;id++)for(const dark of [false,true]){
    // Type uses the platform font; see separate smoke coverage instead of promising glyph AA identity.
    if(id===16)continue
    const l=[id,0,410,580,id===11?80:36,dark?-23:14,dark?0x101524:0xf9bd29]
    paintSheet(sheet,[l]);const data=sheet.getContext('2d').getImageData(0,0,512,256).data
    const pts=[]
    for(const f of [0,1]) {
      const row=f*128, cx=f ? 302:210,inside=[],outside=[]
      // Sample untouched interiors, not anti-aliased edges (CoreGraphics and Skia differ there).
      for(let y=row+4;y<row+125;y+=2)for(let x=cx-101;x<cx+101;x+=2){
        const index=(y*512+x)*4,rgba=Array.from(data.subarray(index,index+4)),al=rgba[3]
        if(al!==0&&al!==255)continue
        let flat=true
        for(let by=-2;by<=2&&flat;by++)for(let bx=-2;bx<=2&&flat;bx++){
          const j=index+(by*512+bx)*4;flat=rgba.every((n,i)=>data[j+i]===n)
        }
        if(flat)(al?inside:outside).push([x,y,...rgba])
      }
      for(const [pool,lim] of [[inside,8],[outside,4]])for(let k=0;k<Math.min(lim,pool.length);k++)pts.push(pool[Math.floor(pool.length*(k+.5)/Math.min(lim,pool.length))])
    }
    samples.push({l,pts})
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1
  const gl=canvas.getContext('webgl2',{antialias:false});if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('Require actual WebGL2 RGBA32F')
  const shader=(type,s)=>{let o=gl.createShader(type);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(0,0,0,1);gl_PointSize=1.;}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program)
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  for(let i=0;i<2;i++){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1,1);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0)}
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO')
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
  // Linear diagnostic texel. The actual runtime owner samples an sRGB print atlas.
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([.8,.24,.63,.73]))
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.NEAREST)
  const loc=n=>gl.getUniformLocation(program,n)
  gl.uniform1i(loc('printMap'),0)
  const probes=[]
  for(let i=0;i<96;i++){
    const p=[[-1.3,0,.4,1.3][i%4],[-.2,0,.329,.33,.331,.6,1.8][(i*5)%7],i%11===0?-.3:.4,[-.8,0,.5,1][(i>>2)%4]]
    const q=[[-2,-1.86,-1,.3,1.86,2][i%6],[.11,.59,.6001,.91][(i>>1)%4],[.63,.65,.1][(i>>2)%3]]
    const inked=i%9===0?.5:1
    gl.uniform4fv(loc('uPanel'),p);gl.uniform3fv(loc('printPanel'),q);gl.uniform1f(loc('inked'),inked);gl.drawArrays(gl.POINTS,0,1)
    const result=[]
    for(let o=0;o<2;o++){gl.readBuffer(gl.COLOR_ATTACHMENT0+o);let values=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,values);result.push(Array.from(values))}
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL probe')
    probes.push({p,q,inked,uv:result[0],base:result[1]})
  }
  return {samples,probes}
}
if(process.argv[2]==='--check'){
  const f=JSON.parse(readFileSync(new URL('./OriginalCanvasAndGL.json',import.meta.url)))
  if(f.vinylSHA256!==hash(original)||f.projectSHA256!==hash(gate+'\n'+excerpt)||f.samples.length!==54||f.probes.length!==96||f.samples.reduce((a,x)=>a+x.pts.length,0)!==1229)throw Error('original canvas/projection witness no longer qualified')
  console.log('VINYL_BROWSER_FIXTURE_PIN_PASS canonicalSkiaPoints=1229 originalGLSLProbes=96')
  process.exit(0)
}
const dest=process.argv[2];if(!dest)throw Error('usage: node browser-oracle.mjs OUT.json')
const dir=mkdtempSync(join(tmpdir(),'hwy-vinyl-chromium-'))
try{
  const body='<body><pre id="result"></pre><script>'+original.replaceAll('export ','')+'\ntry {const result=('+browserMain.toString()+')('+JSON.stringify(frag)+');document.querySelector("pre").textContent=btoa(JSON.stringify(result))}catch(e){document.querySelector("pre").textContent="ERR:"+e.toString()}</script>'
  writeFileSync(join(dir,'index.html'),body)
  const args=['--headless','--disable-dev-shm-usage','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+join(dir,'profile'),'--dump-dom','file://'+join(dir,'index.html')]
  // Dedicated ephemeral test container; no profile/session/service credentials or remote URLs.
  if(process.env.VINYL_CHROME_NO_SANDBOX==='1')args.unshift('--no-sandbox')
  const run=spawnSync(process.env.CHROME||'chromium',args,{encoding:'utf8',timeout:45000,maxBuffer:6000000})
  const m=run.stdout?.match(/<pre id="result">([^<]+)<\/pre>/)
  if(run.status!==0||!m||m[1].startsWith('ERR:'))throw Error((m?.[1]||'chrome failure')+' '+(run.stderr||'').slice(-650))
  const result=JSON.parse(Buffer.from(m[1],'base64').toString('utf8'))
  Object.assign(result,{vinylSHA256:hash(original),projectSHA256:hash(gate+'\n'+excerpt)})
  writeFileSync(dest,JSON.stringify(result)+'\n')
  console.log('VINYL_BROWSER_ORACLE samples='+result.samples.reduce((a,x)=>a+x.pts.length,0)+' canvases='+result.samples.length+' originalWebGL2Probes='+result.probes.length)
}finally{rmSync(dir,{recursive:true,force:true})}
