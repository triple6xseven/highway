// Real WebGL2; no commercial footage, network assets, or phone FPS claims.
// CHROMIUM_EXECUTABLE=... node tests/title-tape-render.mjs
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {titleTapeEnabled,titleTapeGLSL} from '../src/title-tape.js'

for(const phase of ['menu','settings','events']){
  assert(titleTapeEnabled(phase,true));assert(!titleTapeEnabled(phase,false))
}
for(const phase of ['drive','pause','results','garage','room','academy','touge',null])assert(!titleTapeEnabled(phase,true))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  for(const [w,h] of [[640,360],[300,560]]){
    const {report,proof}=await page.evaluate(({source,w,h,save})=>{
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
      const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
      if(!gl)throw Error('Missing WebGL2')
      const shader=(type,code)=>{
        const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s
      }
      const vertex=shader(gl.VERTEX_SHADER,`#version 300 es
        out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`)
      function make(on){
        const f=shader(gl.FRAGMENT_SHADER,`#version 300 es
          precision highp float;in vec2 uv;out vec4 outColor;uniform sampler2D signalMap;uniform vec2 texel;
          ${on?'#define TITLE_TAPE 1':''}
          ${source}
          void main(){vec2 p=uv;
            #ifdef TITLE_TAPE
            p=tapeUV(p,texel);
            #endif
            vec3 c=texture(signalMap,p).rgb;
            #ifdef TITLE_TAPE
            c=tapeColor(tapeChroma(signalMap,c,p,texel),uv,texel);
            #endif
            outColor=vec4(mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);
          }`)
        const prog=gl.createProgram();gl.attachShader(prog,vertex);gl.attachShader(prog,f);gl.linkProgram(prog)
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));return prog
      }
      const clean=make(false),tube=make(true),texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture)
      for(const token of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,token,gl.CLAMP_TO_EDGE)
      for(const token of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,token,gl.LINEAR)
      gl.viewport(0,0,w,h)
      function sourceChart(kind){
        const signal=new Uint8Array(w*h*4)
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const i=4*(y*w+x),u=(x+.5)/w,v=(y+.5)/h
          let color=kind==='flat'?[120,120,120]:kind==='subject'?u>=.34&&u<=.67&&v>=.37&&v<=.63?[205,205,205]:[12,12,12]:kind==='chroma'?u<.5?[209,50,59]:[50,90,132]:v>.5?[20+65*v,45+40*v,75+65*v]:[40+30*v,30+30*v,60+50*v]
          if(kind==='chart'){
            if((Math.floor(u*17)+Math.floor(v*9))%2===0)color=color.map(c=>c*1.35)
            if((u-.75)**2+(v-.75)**2<.014&&(v>.79||Math.floor(v*80)%3!==0))color=[233,124,44]
            if(v<.55-.16*Math.abs(Math.sin(u*11))-Math.max(0,.24-u)*.3)color=[36+35*v,31+24*v,65+20*v]
            if(v<.25&&Math.abs(u-.5)<(.25-v)*1.6)color=[76,75,97]
            if((Math.abs(u-.5)<.2&&v>.25&&v<.35)||(Math.abs(u-.5)<.13&&v>.33&&v<.4))color=[32,90,118]
            if(Math.abs(Math.abs(u-.5)-.14)<.03&&v>.29&&v<.31)color=[230,78,43]
          }
          signal.set([...color,255],i)
        }
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,signal)
      }
      function draw(on,time=0,allSubject=false){
        const p=on?tube:clean;gl.useProgram(p)
        gl.uniform2f(gl.getUniformLocation(p,'texel'),1/w,1/h);gl.uniform1i(gl.getUniformLocation(p,'signalMap'),0)
        if(on){gl.uniform1f(gl.getUniformLocation(p,'tapeTime'),time);gl.uniform4fv(gl.getUniformLocation(p,'tapeSubject'),allSubject?[0,0,1,1]:[.25,.18,.75,.72])}
        gl.drawArrays(gl.TRIANGLES,0,3)
        const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        if(gl.getError()!==0)throw Error('WebGL error');return bytes
      }
      sourceChart('flat');const a=draw(false),b=draw(true,0,true),held=draw(true,0,true),moving=draw(true,3,true),off=draw(false)
      let minInterior=255,minEdge=255,motion=0,restore=0,repeat=0,rim=0,centre=0,centreN=0
      const changed=Array(9).fill(0),total=Array(9).fill(0)
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4,u=(x+.5)/w,v=(y+.5)/h,d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);const tile=Math.floor(u*3)+3*Math.floor(v*3)
        total[tile]++;if(d>=6)changed[tile]++
        if(u>.06&&u<.94&&v>.06&&v<.94)minInterior=Math.min(minInterior,b[i],b[i+1],b[i+2])
        if(x===0||y===0||x===w-1||y===h-1)minEdge=Math.min(minEdge,b[i],b[i+1],b[i+2])
        if(x===0&&y===0)rim=b[i]
        if(u>.45&&u<.55&&v>.45&&v<.55){centre+=b[i];centreN++}
        for(let j=0;j<3;j++){motion+=b[i+j]!==moving[i+j];restore+=a[i+j]!==off[i+j];repeat+=b[i+j]!==held[i+j]}
      }
      sourceChart('subject');const baseSubject=draw(false),onSubject=draw(true,3)
      let silhouette=0
      for(let y=Math.ceil(.25*h);y<.7*h;y++)for(let x=Math.ceil(.26*w);x<.74*w;x++){
        const i=4*(y*w+x);silhouette+=(baseSubject[i]>150)!==(onSubject[i]>150)
      }
      // A centered red-to-blue edge must have a delayed colour transition
      // even when geometry protection covers the entire image. Compare to
      // the same scanline & grille phase six pixels farther from the edge.
      sourceChart('chroma');const color=draw(true,0,true),x=Math.ceil(w/2),y=Math.floor(.45*h),ii=4*(y*w+x)
      const chromaDelta=(color[ii]-color[ii+2])-(color[ii+24]-color[ii+26]);
      let proof=null
      if(save){
        sourceChart('chart');const sheet=document.createElement('canvas');sheet.width=w*2;sheet.height=h;const c=sheet.getContext('2d');draw(false);c.drawImage(canvas,0,0);draw(true,3);c.drawImage(canvas,w,0);proof=sheet.toDataURL('image/png').split(',')[1]
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return {proof,report:{w,h,minInterior,minEdge,rim,centre:Math.round(centre/centreN),tileCoverage:changed.map((n,i)=>+(n/total[i]).toFixed(3)),silhouette,motion,restore,repeat,chromaDelta}}
    },{source:titleTapeGLSL,w,h,save:!!process.env.TITLE_TAPE_PROOF&&w>h})
    console.log(JSON.stringify(report))
    assert.equal(report.silhouette,0);assert.equal(report.restore,0);assert.equal(report.repeat,0)
    assert(report.tileCoverage.every(v=>v>.7),'including centre, even for full-frame subject')
    assert(report.minInterior>100,'no black holes or striped dropout on bright glass')
    assert(report.minEdge>report.centre*.77&&report.rim>report.centre*.8,'no artificial bezel or clipped corners, even on the last pixel')
    assert(report.motion>w*h&&report.chromaDelta>8,'moving tracking/grain and measurable chroma delay')
    if(proof)await writeFile(process.env.TITLE_TAPE_PROOF,Buffer.from(proof,'base64'))
  }
}finally{await browser.close()}
