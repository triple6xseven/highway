import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'sun-shadow'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'sun-shadow')
  const result=await page.evaluate(async()=>{
    const [T,{makePcShadows,pcShadowGLSL,pcSurfaceShadowGLSL,pcDirectionalShadow}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/pc-shadows.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(384,384),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,80)
    camera.position.set(0,8,8);camera.lookAt(0,0,-18);camera.updateMatrixWorld(true)
    const root=new T.Group(),caster=new T.Mesh(new T.BoxGeometry(2.4,2,2.4),new T.MeshBasicMaterial());caster.position.set(0,1,-6);root.add(caster)
    const shadow=makePcShadows(r),surface={value:0},u={twilight:{value:.34},submerged:{value:0},storm:{value:new T.Vector4(0,0,0,0)},squall:{value:new T.Vector4(0,0,0,0)}},sun=new T.Vector3()
    const floor=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...shadow.uniforms,surface},
      vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float surface;varying vec3 world;'+pcShadowGLSL+pcSurfaceShadowGLSL+'void main(){vec3 dx=dFdx(world),dy=dFdy(world);float a=surface>.5?pcSurfaceShadow(world,dx,dy):pcShadow(world);gl_FragColor=vec4(vec3(a),1.);}'}))
    floor.position.z=-25;scene.add(floor)
    const sample=(x,z)=>{const a=new Uint8Array(4),p=new T.Vector3(x,0,z).project(camera);r.readRenderTargetPixels(target,Math.floor((p.x+1)*192),Math.floor((p.y+1)*192),1,1,a);return a[0]}
    const clear=()=>{r.setRenderTarget(target);r.render(scene,camera);return {dark:sample(.9,-.74),lit:sample(-4,-8)}}
    const before=clear(),beforeTextures=r.info.memory.textures
    r.info.autoReset=false
    function stage(name,twilight,weather=0,mode='city',route=-1,forced){
      u.twilight.value=twilight;u.storm.value.w=weather
      const strength=forced??pcDirectionalShadow(u,mode,route,false,sun)
      if(forced!==undefined)pcDirectionalShadow(u,'city',-1,false,sun)
      r.info.reset();const on=shadow.draw(true,camera,[root],sun,undefined,strength),calls=r.info.render.calls
      surface.value=0;const road=clear();surface.value=1;const wall=clear()
      return {name,strength,on,calls,ready:shadow.uniforms.pcShadowReady.value,uniform:shadow.uniforms.pcShadowStrength.value,road,wall,glError:gl.getError()}
    }
    const legacy=stage('legacy',.34,0,'city',-1,1),sunny=stage('sunny',.34),twilight=stage('twilight',.72),night=stage('night',1),rain=stage('overcast',.34,.9),violet=stage('Violet Fang',.34,0,'pass',4)
    shadow.dispose();const after=clear(),afterTextures=r.info.memory.textures
    return {before,beforeTextures,legacy,sunny,twilight,night,rain,violet,after,afterTextures}
  })
  console.log(result,errors);assert.deepEqual(errors,[])
  const {before,legacy,sunny,twilight}=result
  assert.equal(before.dark,255);assert(legacy.road.dark<160&&legacy.wall.dark<160)
  assert(sunny.road.dark>legacy.road.dark&&sunny.road.dark<255);assert(sunny.wall.dark>legacy.wall.dark&&sunny.wall.dark<255)
  assert(twilight.road.dark>sunny.road.dark&&twilight.road.dark<255);assert(twilight.wall.dark>sunny.wall.dark&&twilight.wall.dark<255)
  for(const s of [legacy,sunny,twilight]){assert.equal(s.calls,2);assert.equal(s.uniform,s.strength);assert.equal(s.road.lit,255);assert.equal(s.wall.lit,255);assert.equal(s.glError,0)}
  for(const s of [result.night,result.rain,result.violet]){assert.equal(s.strength,0);assert.equal(s.ready,0);assert.equal(s.uniform,0);assert.equal(s.calls,0);assert.equal(s.on,false);assert.deepEqual(s.road,before);assert.deepEqual(s.wall,before);assert.equal(s.glError,0)}
  assert.deepEqual(result.after,before);assert.equal(result.afterTextures,result.beforeTextures)
}finally{await browser?.close();await server.close()}
