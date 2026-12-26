import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'halo-edge'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'halo-edge')
  const result=await p.evaluate(async()=>{
    const [T,{makeTouge}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/touge-scenery.js')])
    const owner=new T.Scene(),u={clock:{value:0},valleyRange:{value:280},resolution:{value:new T.Vector2(128,128)}}
    const draw=makeTouge(owner,u,null,1)
    if(!draw.prepare(60,0,1))throw Error('prepare actual halo')
    let fragment
    owner.traverse(o=>{if(o.isPoints&&o.material?.fragmentShader?.includes('gl_PointCoord'))fragment=o.material.fragmentShader})
    if(!fragment?.includes('smoothstep(.45,.5,d)'))throw Error('actual production halo missing')
    const old=fragment.replace('exp(-d*10.)*(1.-smoothstep(.45,.5,d))','exp(-d*10.)')
    const r=new T.WebGLRenderer({antialias:false});r.setSize(128,128);r.setClearColor(0,1)
    const gl=r.getContext(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3))
    const material=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexShader:'varying vec3 hue;void main(){hue=vec3(1.);gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=86.;}',fragmentShader:fragment})
    const point=new T.Points(geo,material);point.frustumCulled=false;scene.add(point)
    function sample(shader){
      material.fragmentShader=shader;material.needsUpdate=true
      r.render(scene,camera);const out=new Uint8Array(128*128*4);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,out)
      return out
    }
    const a=sample(old),b=sample(fragment)
    let innerMismatch=0,oldOuter=0,newOuter=0
    for(let i=0;i<a.length;i+=4){
      const x=(i/4%128+.5-64)/86,y=(Math.floor(i/4/128)+.5-64)/86,d=Math.hypot(x,y)
      if(d<=.45)innerMismatch+=[0,1,2].some(j=>a[i+j]!==b[i+j])
      if(d>=.5){oldOuter+=a[i]>0;newOuter+=b[i]>0}
    }
    const error=gl.getError();geo.dispose();material.dispose();draw.release();r.dispose()
    return {innerMismatch,oldOuter,newOuter,error}
  })
  console.log(JSON.stringify(result));assert.deepEqual(errors,[]);assert.equal(result.innerMismatch,0);assert(result.oldOuter>100);assert.equal(result.newOuter,0);assert.equal(result.error,0)
}finally{await browser?.close();await server.close()}
