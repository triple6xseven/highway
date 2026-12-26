import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'beam'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'beam')
  const row=await p.evaluate(async()=>{
    const [T,{headlightSurfaceGLSL,headlightSurfaceUniforms,updateHeadlightSurface}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/pc-headlight-surface.js')])
    const r=new T.WebGLRenderer({antialias:false});r.setSize(32,32)
    const gl=r.getContext(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10),car=new T.Object3D()
    camera.position.z=1
    const owner={},u={...headlightSurfaceUniforms(owner),point:{value:new T.Vector3()},n:{value:new T.Vector3()},eye:{value:new T.Vector3()},rough:{value:.65}}
    const m=new T.ShaderMaterial({uniforms:u,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:headlightSurfaceGLSL+`
      uniform vec3 point,n,eye;uniform float rough;
      void main(){gl_FragColor=vec4(vec3(.03)+headlightSurface(vec3(.31,.22,.16),point,n,eye,rough),1.);}
    `})
    const plane=new T.PlaneGeometry(2,2);scene.add(new T.Mesh(plane,m))
    function sample(x,y,z,nx,ny,nz,ex,ey,ez){
      u.point.value.set(x,y,z);u.n.value.set(nx,ny,nz);u.eye.value.set(ex,ey,ez)
      r.render(scene,camera);const pix=new Uint8Array(4);gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);return [...pix]
    }
    const measure=()=>sample(.8,0,-12,0,1,0,0,.2,1)
    const off=measure();updateHeadlightSurface(owner,car,1)
    const road=measure(),wall=sample(.8,.5,-12,0,0,1,0,0,1),back=sample(.8,.5,-12,0,0,-1,0,0,1)
    const behind=sample(.8,.5,12,0,0,-1,0,0,-1),above=sample(.8,7,-12,0,0,1,0,0,1),far=sample(.8,.5,-60,0,0,1,0,0,1)
    const left=sample(-.8,0,-12,0,1,0,0,.2,1)
    car.rotation.y=Math.PI/2;car.position.set(13,2,7);updateHeadlightSurface(owner,car,1)
    const q=new T.Vector3(.8,0,-12).applyMatrix4(car.matrixWorld),n=new T.Vector3(0,1,0).transformDirection(car.matrixWorld),e=new T.Vector3(0,.2,1).transformDirection(car.matrixWorld)
    const rotated=sample(q.x,q.y,q.z,n.x,n.y,n.z,e.x,e.y,e.z)
    updateHeadlightSurface(owner,car,0);const restored=sample(q.x,q.y,q.z,n.x,n.y,n.z,e.x,e.y,e.z)
    const error=gl.getError();plane.dispose();m.dispose();r.dispose()
    return {off,road,wall,left,back,behind,above,far,rotated,restored,error}
  })
  console.log(JSON.stringify(row));assert.deepEqual(errors,[])
  assert(row.road[0]>row.off[0]+5);assert(row.wall[0]>row.road[0])
  for(const name of ['back','behind','above','far','restored'])assert.deepEqual(row[name],row.off)
  assert.deepEqual(row.left,row.road);assert.deepEqual(row.rotated,row.road);assert.equal(row.error,0)
}finally{await browser?.close();await server.close()}
