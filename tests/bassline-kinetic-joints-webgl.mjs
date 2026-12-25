// Probe the executed production vertex shader, not a separately translated
// kinematic model. Transform feedback lets us examine the actual hinges,
// end-clamps and road-side envelopes across input frequencies, even when
// the joint is hidden behind another surface in an ordinary screenshot.
import assert from 'node:assert/strict'
import {mkdtemp,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'bassline-hinges-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/hinges',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html>')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage()
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/hinges')
  const result=await page.evaluate(async()=>{
    const [T,{makeBasslineKinetic,basslineKineticAnchors},{mountainSampler,tougeCourse}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/course-design/bassline-kinetic.js'),import('/src/touge-track.js')])
    const gl=document.createElement('canvas').getContext('webgl2')
    const scene=new T.Scene(),sampler=mountainSampler(16),half=tougeCourse(1,16).halfWidth
    const layer=makeBasslineKinetic(scene,{valleyRange:{value:300}})
    layer.update(sampler,half,new T.Matrix4(),new T.Vector3(),new T.Vector3())
    const {geometry:g,material}=scene.children[0],{position:p,kineticJoint:j,kineticSignal:m,kineticAnchor:a}=g.attributes
    const marks=[...basslineKineticAnchors(half)].map(mark=>({...mark,p:sampler.point(mark.s,mark.x,new T.Vector3())}))
    const byVertex=Array.from({length:p.count},(_,i)=>marks.find(k=>Math.hypot(a.getX(i)-k.p.x,a.getZ(i)-k.p.z)<.001))
    const prog=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,'#version 300 es\nprecision highp float;\n#define attribute in\n#define varying out\nin vec3 position,color;uniform mat4 modelViewMatrix,projectionMatrix;\n'+material.vertexShader],
      [gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}']]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(prog,sh)
    }
    gl.transformFeedbackVaryings(prog,['eye'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    // Neutral observer and unit basis keep each vertex at the station's
    // own local coordinates. Shader still sees the packed production joints.
    for(const [name,attr,type] of [['position',p,gl.FLOAT],['kineticJoint',j,gl.SHORT],['kineticSignal',m,gl.UNSIGNED_BYTE]]){
      const idx=gl.getAttribLocation(prog,name),buf=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,attr.array,gl.STATIC_DRAW)
      gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,attr.itemSize,type,false,0,0)
    }
    gl.vertexAttrib2f(gl.getAttribLocation(prog,'kineticBasis'),1,0)
    const loc=name=>gl.getUniformLocation(prog,name),mat=new T.Matrix4().elements
    gl.uniformMatrix4fv(loc('modelViewMatrix'),false,mat);gl.uniformMatrix4fv(loc('projectionMatrix'),false,mat)
    const storage=gl.createBuffer(),tf=gl.createTransformFeedback(),out=new Float32Array(3*p.count)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,tf)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,storage);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.DYNAMIC_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,storage);gl.enable(gl.RASTERIZER_DISCARD)
    function capture(e=[0,0,0],phase=[0,0,0],pulse=0,on=1){
      gl.uniform3fv(loc('musicEnergy'),e);gl.uniform3fv(loc('musicPhase'),phase)
      gl.uniform1fv(loc('musicBands[0]'),Float32Array.from({length:16},(_,i)=>e[i<4?0:i<10?1:2]))
      gl.uniform1f(loc('musicPulse'),pulse);gl.uniform1f(loc('musicActive'),on)
      gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,p.count);gl.endTransformFeedback()
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
      // production route frame maps +local Z to -eye Z in this basis
      for(let i=2;i<out.length;i+=3)out[i]*=-1
      return out.slice()
    }
    const quiet=capture(),low=capture([1,0,0]),kick=capture([1,0,0],[0,0,0],1)
    const mid=capture([0,1,0],[0,.3,0]),high=capture([0,0,1],[0,0,.33]),off=capture([1,1,1],[.3,.51,.73],1,0)
    const delta=(i,x,y,k=1)=>Math.hypot(x[3*i]/k-y[3*i],x[3*i+1]/k-y[3*i+1],x[3*i+2]/k-y[3*i+2])
    let leaves=0,clamps=0,axles=0,irisTip=0,irisSnap=0,midTrace=0,hammerStrike=0,wrongIrisBand=0,wrongHammerBand=0,clampSlip=0,pinSlip=0,offDifference=0
    for(let i=0;i<p.count;i++){
      const tag=j.getW(i),hx=j.getX(i)/512,hy=j.getY(i)/512,hz=j.getZ(i)/512
      offDifference=Math.max(offDifference,delta(i,off,quiet));const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(tag===1){
        wrongIrisBand=Math.max(wrongIrisBand,delta(i,high,quiet))
        if(Math.hypot(x-hx,y-hy)<.003){
          leaves++;pinSlip=Math.max(pinSlip,delta(i,low,quiet,1.035),delta(i,kick,quiet,1.14))
        }else{
          // Remove the small expansion of the whole gimbal: the remaining
          // travel is the blade opening and closing around its own pin.
          irisTip=Math.max(irisTip,delta(i,low,quiet,1.035))
          irisSnap=Math.max(irisSnap,Math.hypot(...[0,1,2].map(k=>low[i*3+k]/1.035-kick[i*3+k]/1.14)))
        }
      }
      if(tag===2){
        if(Math.abs(Math.abs(z)-hz)<.001){
          clamps++;clampSlip=Math.max(clampSlip,delta(i,mid,quiet),delta(i,high,quiet))
        }else if(m.getZ(i)===1)midTrace=Math.max(midTrace,delta(i,mid,quiet))
      }
      if(tag===3){
        wrongHammerBand=Math.max(wrongHammerBand,delta(i,mid,quiet))
        if(Math.hypot(x-hx,y-hy,z-hz)<.003){axles++;pinSlip=Math.max(pinSlip,delta(i,high,quiet))}
        else hammerStrike=Math.max(hammerStrike,delta(i,high,quiet))
      }
    }
    let margin=Infinity
    for(let n=0;n<36;n++){
      const energy=[(n%3)/2,(Math.floor(n/3)%3)/2,(Math.floor(n/9)%3)/2],f=n/36
      for(const pulse of [0,1]){
        const v=capture(energy,[f,(f*3)%1,(f*7)%1],pulse)
        for(let i=0;i<p.count;i++)margin=Math.min(margin,byVertex[i].radius-Math.hypot(v[3*i],v[3*i+2]))
      }
    }
    const glError=gl.getError();layer.release()
    return {leaves,clamps,axles,irisTip,irisSnap,midTrace,hammerStrike,wrongIrisBand,wrongHammerBand,clampSlip,pinSlip,offDifference,margin,glError}
  })
  console.log(result)
  assert.equal(result.glError,0)
  assert.equal(result.leaves,80);assert.equal(result.axles,50);assert(result.clamps>=80)
  assert(result.pinSlip<.002&&result.clampSlip<.002,'roots and clamps must stay attached')
  assert(result.irisTip>4&&result.irisSnap>3&&result.midTrace>1.5&&result.hammerStrike>3,'actual geometric articulation')
  assert(result.wrongIrisBand<.001&&result.wrongHammerBand<.001&&result.offDifference<.001,'unrelated frequency and stale state isolation')
  assert(result.margin>0,'every GPU-deformed vertex remains in its off-road envelope')
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
