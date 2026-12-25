// The same opaque caster participates in scene depth and the game's two
// real light-depth maps. Compare identical camera geometry with only the
// light-prepass ready flag changed; any shadow on visible air beyond the
// caster's screen silhouette is independent of ordinary camera occlusion.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route(url+'shadowed-air',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'shadowed-air')
  const rows=await page.evaluate(async()=>{
    const [T,{makePcAtmosphere},{makePcShadows}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-atmosphere.js'),import('/src/pc-shadows.js')])
    const w=640,h=360,renderer=new T.WebGLRenderer({antialias:false})
    renderer.setSize(w,h)
    renderer.setClearColor(0x000000,1)
    const gl=renderer.getContext(),target=new T.WebGLRenderTarget(w,h),cases=[]
    const camera=new T.PerspectiveCamera(54,w/h,.23,915)
    camera.position.set(0,2,0);camera.lookAt(0,2,-1)
    camera.setViewOffset(w,h,12,-7,w,h)
    camera.updateMatrixWorld(true)
    const sun=new T.Vector3(.8,.5,-.4).normalize(),citySun=new T.Vector3(-.171,.19,-1).normalize()
    const shadow=makePcShadows(renderer)
    const change=(x,y,i)=>Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))
    for(const [name,x,z,direction,time] of [['near',4,-11,sun,20],['far',4,-38,sun,65],['city-sun',-1.6,-19,citySun,20]]){
      const scene=new T.Scene(),air=makePcAtmosphere(),mobile=makePcAtmosphere({mobileSafe:true})
      air.setShadows(shadow.uniforms);mobile.setShadows(shadow.uniforms)
      const caster=new T.Mesh(new T.BoxGeometry(3,8,2.4),new T.MeshBasicMaterial({color:0x326e16}))
      caster.position.set(x,4,z);scene.add(caster)
      function read(){
        renderer.setRenderTarget(target);renderer.render(scene,camera)
        const bytes=new Uint8Array(w*h*4)
        renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
        renderer.setRenderTarget(null)
        return bytes
      }
      const silhouette=read()
      air.update(scene,true,time,0,direction)
      shadow.uniforms.pcShadowReady.value=0
      const old=read()
      if(!shadow.draw(true,camera,[caster],direction))throw Error('Missing cascades')
      const memory=renderer.info.memory.textures,shadowed=read()
      const newTextures=renderer.info.memory.textures-memory
      let inside=0,outside=0,shadowInside=0,shadowOutside=0,unaffected=0,peak=0,brightened=0
      for(let i=0;i<old.length;i+=4){
        const d=change(old,shadowed,i),isCaster=silhouette[i+1]>0
        if(isCaster){inside++;shadowInside+=d>0}
        else {outside++;shadowOutside+=d>0;unaffected+=d===0;peak=Math.max(peak,d)}
        brightened+=shadowed[i]>old[i]+1||shadowed[i+1]>old[i+1]+1||shadowed[i+2]>old[i+2]+1
      }
      shadow.uniforms.pcShadowReady.value=0
      const restored=read()
      const same=(a,b)=>a.every((value,i)=>value===b[i])
      air.update(scene,true,time,0,null)
      const ambient=read()
      shadow.draw(true,camera,[caster],direction)
      const ambientWithShadow=read()
      air.dispose()
      mobile.update(scene,true,time,0,direction)
      const mobileWithShadow=read()
      shadow.uniforms.pcShadowReady.value=0
      const mobileWithoutShadow=read()
      mobile.dispose()
      cases.push({name,inside,outside,shadowInside,shadowOutside,unaffected,peak,brightened,newTextures,
        restored:same(restored,old),ambientSame:same(ambient,ambientWithShadow),mobileSame:same(mobileWithShadow,mobileWithoutShadow),
        error:gl.getError()})
      caster.geometry.dispose();caster.material.dispose()
    }
    shadow.dispose();target.dispose();renderer.dispose()
    return cases
  })
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert(row.inside>50&&row.outside>5000)
    assert(row.shadowOutside>20&&row.peak>=2,JSON.stringify(row))
    assert(row.unaffected>5000)
    assert.equal(row.brightened,0)
    assert.equal(row.newTextures,0)
    assert.equal(row.restored,true)
    assert.equal(row.ambientSame,true)
    assert.equal(row.mobileSame,true)
    assert.equal(row.error,0)
  }
}finally{await browser?.close();await server.close()}
