// Source WebGL 2 execution, not a Metal/handset render. Draw ordered instances
// from real Swift staging with the original GLSL shader; no outside requests.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [context,assets,framesPath,control] = process.argv.slice(2)
assert(process.argv.length===5 || (process.argv.length===6 && control==="--legacy-baked-control"))
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_DIR??'node_modules/playwright','index.mjs')).href)
const hash=b=>createHash('sha256').update(b).digest('hex')
const file=async(root,name,digest)=>{const b=await readFile(join(root,name)); assert.equal(hash(b),digest,name);return b}
const manifest=JSON.parse(await file(context,'TerrainVisualContextManifest.json','72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4'))
const payload={}
for(const f of manifest.files)payload[f.name]=(await file(context,f.name,f.sha256)).toString('base64')
let vs=(await file(assets,'terrain/TerrainVertex.glsl',manifest.material.shader.vertexSHA256)).toString()
// Only for the negative control: the historical renderer consumes prebaked
// heights. Binding its vertex path to raw shared LOD templates is incorrect.
if(control){const s='p.y=texture2D(heightField,uv).r;';assert(vs.includes(s));vs=vs.replace(s,'p.y=position.y;')}
const fs=(await file(assets,'terrain/TerrainFragment.glsl',manifest.material.shader.fragmentSHA256)).toString()
for(const t of manifest.material.textures.slice(1,3))payload[t.id]=(await file(assets,t.storage.path,t.sha256)).toString('base64')
const frames=JSON.parse(await readFile(framesPath))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage()
  await p.route('**/*',r=>r.abort())
  const receipt=await p.evaluate(({payload,vs,fs,frames,templates,control})=>{
    const fail=s=>{throw Error(s)}
    const canvas=document.createElement('canvas');canvas.width=67;canvas.height=41
    const g=canvas.getContext('webgl2',{antialias:false});if(!g)fail('WebGL2 required')
    const data=k=>Uint8Array.from(atob(payload[k]),c=>c.charCodeAt(0)).buffer
    const vertexBytes=data('TerrainLODVertices.bin'),indexBytes=data('TerrainLODIndices.bin'),heightBytes=data('HeightField.r32f')
    const vert=new Float32Array(vertexBytes),index=new Uint16Array(indexBytes),height=new Float32Array(heightBytes)
    const shader=(type,s)=>{let o=g.createShader(type);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))fail(g.getShaderInfoLog(o));return o}
    const prog=(v,f,tf=[])=>{const p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));if(tf.length)g.transformFeedbackVaryings(p,tf,g.INTERLEAVED_ATTRIBS);g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))fail(g.getProgramInfoLog(p));return p}
    const program=prog('#version 300 es\nprecision highp float;uniform mat4 projectionMatrix,viewMatrix;in vec3 position;\n'+vs.replaceAll('texture2D','texture').replaceAll('attribute ','in ').replaceAll('varying ','out '),
      '#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0);}', ['v'])
    g.useProgram(program)
    const tex=(name,unit,w,h,r,bytes)=>{g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,g.createTexture())
      g.texImage2D(g.TEXTURE_2D,0,r?g.R32F:g.RGBA8,w,h,0,r?g.RED:g.RGBA,r?g.FLOAT:g.UNSIGNED_BYTE,r?new Float32Array(bytes):new Uint8Array(bytes))
      for(const q of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,q,r?g.NEAREST:g.LINEAR)
      g.uniform1i(g.getUniformLocation(program,name),unit)}
    tex('heightField',0,720,720,true,heightBytes);tex('bendField',1,720,1,true,data('bendField'));tex('gardens',2,96,96,false,data('gardens'))
    const buffer=(target,bytes,usage)=>{let b=g.createBuffer();g.bindBuffer(target,b);g.bufferData(target,bytes,usage);return b}
    const vb=buffer(g.ARRAY_BUFFER,vertexBytes,g.STATIC_DRAW),ob=g.createBuffer()
    const pos=g.getAttribLocation(program,'position'),ori=g.getAttribLocation(program,'tileOrigin')
    g.enableVertexAttribArray(pos);g.enableVertexAttribArray(ori);g.vertexAttribDivisor(ori,1)
    g.enable(g.RASTERIZER_DISCARD)
    let comparisons=0,instances=0,draws=0,seam=0
    const counts=new Array(8).fill(0), idx=n=>((n%720)+720)%720
    // Include all bins, both sides of world edges and every same-clock camera
    // cut from the sealed 151-frame corpus; all frames fit in a bounded run.
    for(const frame of frames)for(const b of frame){
      const t=templates[b.bin%4]
      if(t.vertexOffsetBytes!==b.vertexOffset||t.indexOffsetBytes!==b.indexOffset||t.vertexCount!==b.vertices||t.indexCount!==b.count)fail('template offset/size')
      const vertexBase=b.vertexOffset/4,indexBase=b.indexOffset/2
      for(let j=0;j<b.count;j++)if(index[indexBase+j]>=b.vertices)fail('source index range')
      const o=new Float32Array(Uint32Array.from(b.origins.flat()).buffer)
      g.bindBuffer(g.ARRAY_BUFFER,vb);g.vertexAttribPointer(pos,3,g.FLOAT,false,12,b.vertexOffset)
      g.bindBuffer(g.ARRAY_BUFFER,ob);g.bufferData(g.ARRAY_BUFFER,o,g.DYNAMIC_DRAW);g.vertexAttribPointer(ori,2,g.FLOAT,false,8,0)
      const n=b.origins.length*b.vertices*3
      const fb=buffer(g.TRANSFORM_FEEDBACK_BUFFER,n*4,g.DYNAMIC_READ);g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,fb)
      g.beginTransformFeedback(g.POINTS);g.drawArraysInstanced(g.POINTS,0,b.vertices,b.origins.length);g.endTransformFeedback()
      const xyz=new Float32Array(n);g.getBufferSubData(g.TRANSFORM_FEEDBACK_BUFFER,0,xyz)
      if(g.getError()!==g.NO_ERROR)fail('WebGL feedback draw')
      g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,null);g.deleteBuffer(fb)
      for(let j=0;j<b.origins.length;j++){let sx=o[2*j],sz=o[2*j+1];if(Math.abs(sx)>1080||Math.abs(sz)>1080)seam++
        for(let k=0;k<b.vertices;k++){
          let x=sx+vert[vertexBase+3*k],z=sz+vert[vertexBase+3*k+2]
          const y=height[idx((z+1080)/3)*720+idx((x+1080)/3)]
          const at=(j*b.vertices+k)*3
          if((!control || Math.abs(y-xyz[at+1])>0.25) && (!Object.is(x,xyz[at])||!Object.is(y,xyz[at+1])||!Object.is(z,xyz[at+2])))fail('source vertex mismatch '+JSON.stringify([b.bin,j,k,[x,y,z],[...xyz.slice(at,at+3)]]))
        }
      }
      comparisons+=n;draws++;instances+=b.origins.length;counts[b.bin]+=b.origins.length
    }
    g.disable(g.RASTERIZER_DISCARD);g.bindVertexArray(g.createVertexArray())
    const original=fs.slice(fs.indexOf('  float coverageThreshold()'),fs.indexOf('  uniform float abyss,tideTime;'))
    if(!original.includes('gl_FragCoord.xy')||!original.includes('smoothstep'))fail('source coverage functions')
    const coverage=prog('#version 300 es\nvoid main(){vec2 p[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));gl_Position=vec4(p[gl_VertexID],0,1);}',
    '#version 300 es\nprecision highp float;out vec4 c;uniform float d;'+original+'\nvoid main(){if(dissolve(d,.79*400.,400.))discard;c=vec4(1);}')
    g.useProgram(coverage);g.viewport(0,0,67,41);const samples=[]
    for(const d of [315,316,332,358,384,400,401]){
      g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.uniform1f(g.getUniformLocation(coverage,'d'),d);g.drawArrays(g.TRIANGLES,0,3)
      const pixels=new Uint8Array(67*41*4);g.readPixels(0,0,67,41,g.RGBA,g.UNSIGNED_BYTE,pixels)
      const fr=Math.fround,f=x=>x-Math.floor(x)
      let count=0,safe=0,wrongY=0
      for(let y=0;y<41;y++)for(let x=0;x<67;x++){const xy=(y*67+x)*4
        const keeps=pixels[xy]>0;count+=Number(keeps)
        const topY=41-(y+.5),calc=glY=>f(fr(fr(52.982)*f(fr(fr((x+.5)*fr(.06711056))+fr(glY*fr(.00583715))))))
        const t=Math.max(0,Math.min(1,(d-316)/84)),s=t*t*(3-2*t)
        const correct=calc(41-topY),wrong=calc(topY)
        if(Math.abs(s-correct)>.0005){safe++;if(keeps!==(d<=316||(d<400&&s<=correct)))fail('coverage parity')}
        if(keeps!==(d<=316||(d<400&&s<=wrong)))wrongY++
      }
      samples.push({d,count,safe,wrongY})
    }
    if(!samples.some(s=>s.wrongY>100)||!counts.every(n=>n>0)||seam===0||g.getError()!==g.NO_ERROR)fail('coverage/source control')
    return {frames:frames.length,draws,instances,xyzWords:comparisons,counts,wrappedRows:seam,coverage:samples}
  },{payload,vs,fs,frames,templates:manifest.templates,control})
  console.log('CONTEXT_SOURCE_WEBGL2_OK',JSON.stringify(receipt))
}finally{await browser.close()}
