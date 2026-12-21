import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {blackSunSkyGLSL} from '../src/touge-eclipse-sky.js'
import {blackSunRoadGLSL} from '../src/black-sun-road.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',m=>errors.push(m.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'black-sun-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'black-sun-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{passSky},{surface},{tougeCourse},{Visibility},{instance:{exports:wasm}}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js'),import('/src/surface.js'),
      import('/src/touge-track.js'),import('/src/visibility.js'),WebAssembly.instantiateStreaming(fetch('/road.wasm'))])
    const w=540,h=320,r=new T.WebGLRenderer(), gl=r.getContext()
    const target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace})
    const camera=new T.PerspectiveCamera(54,w/h,.23,520)
    r.setRenderTarget(target)
    const world=new T.Scene(),skyRoot=new T.Group()
    world.add(skyRoot)
    const sky=passSky(skyRoot,{clock:{value:0},rough:{value:null}})
    camera.updateMatrixWorld()
    sky(camera,0,500,camera,13)
    r.render(world,camera)
    const skyCalls=r.info.render.calls
    const px=new Uint8Array(w*h*4)
    r.readRenderTargetPixels(target,0,0,w,h,px)
    const lum=rgb=>.213*rgb[0]+.715*rgb[1]+.072*rgb[2]
    const v=(x,y,z)=>new T.Vector3(x,y,z),coords=(x,y,z)=>v(x,y,z).normalize()
    const pole=coords(.065,.127,-1)
    const right=v(0,0,0).crossVectors(pole,v(0,1,0)).normalize()
    const sample=(ray,radius=1)=>{
      const q=ray.clone().multiplyScalar(15).project(camera)
      const x=Math.floor((.5+.5*q.x)*w),y=Math.floor((.5+.5*q.y)*h),out=[0,0,0]
      if(x<radius||y<radius||x>=w-radius||y>=h-radius)throw Error('Landmark off the standard viewport')
      const area=(radius*2+1)**2
      for(let j=y-radius;j<=y+radius;j++)for(let i=x-radius;i<=x+radius;i++)
        for(let c=0;c<3;c++)out[c]+=px[(j*w+i)*4+c]/area
      return out.map(Math.round)
    }
    const eclipse=sample(pole,4)
    const corona=sample(pole.clone().addScaledVector(right,.153*1.025).normalize(),1)
    const ringedPlanet=sample(coords(.61,.203,-1),4)
    const cyanMoon=sample(coords(-.509,.211,-1),3)
    const galaxy=sample(coords(-.363,.143,-1),4)
    const starRows=[]
    for(let i=0;i<2;i++){
      let total=0,luminous=0
      for(let y=i?h*.69:h*.53;y<(i?h*.92:h*.69);y++)for(let x=28;x<w*.33;x++){
        const c=4*(Math.floor(y)*w+x)
        total++
        luminous+=px[c]+px[c+1]+px[c+2]>525
      }
      starRows.push([total,luminous])
    }

    const mesh=skyRoot.children[0], cosmic=mesh.material
    let disposed=0
    cosmic.addEventListener('dispose',()=>disposed++)
    sky(camera,0,500,camera,12)
    r.render(world,camera)
    const isolated=!mesh.material.fragmentShader.includes('blackSunGalaxy')&&disposed===1
    sky(camera,0,500,camera,13)
    r.render(world,camera)
    const rebuilt=mesh.material!==cosmic&&r.info.render.calls===skyCalls

    const asphalt=new T.Scene(),road=surface(asphalt,wasm),{u}=road
    new Visibility(u).update(0,'ultra',0)
    u.resolution.value.set(w,h);u.aspect.value=w/h;u.clock.value=13.7;u.detail.value=u.fullMirror.value=0
    const cases=[]
    for(const [index,s,reverse,wet] of [[13,47,false,0],[13,1230,false,.7],[13,631,true,0],[12,47,false,0]]){
      const course=tougeCourse(reverse?-1:1,index)
      u.horizonColor.value.set(.31,.22,.46)
      u.storm={value:new T.Vector4(wet,wet,wet*.27,.3)}
      camera.position.set(.13,2.32,reverse?-5:6);camera.lookAt(.12,.91,reverse?9:-9)
      road.update(s,79,true,false,reverse,course)
      r.render(asphalt,camera)
      r.readRenderTargetPixels(target,0,0,w,h,px)
      let count=0,sat=0,blue=0,bright=0,min=255,max=0
      for(let y=8;y<120;y++)for(let x=145;x<395;x++){
        const i=(y*w+x)*4,[R,G,B]=px.subarray(i,i+3)
        if(R+G+B<8)continue
        count++
        sat+=Math.max(R,G,B)-Math.min(R,G,B)
        blue+=B>R+22&&B>G+22
        const light=lum([R,G,B]);min=Math.min(min,light);max=Math.max(max,light)
        bright+=light>145
      }
      cases.push({index,s,reverse,wet,draws:r.info.render.calls,triangles:r.info.render.triangles,
        count,saturation:Math.round(sat/count),blue:blue/count,bright,min,max})
    }
    const error=gl.getError();target.dispose();r.dispose()
    return {skyCalls,eclipse,corona,ringedPlanet,cyanMoon,galaxy,starRows,isolated,rebuilt,cases,error}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  assert.equal(result.skyCalls,1)
  assert(result.isolated&&result.rebuilt,'separate route programs, one draw, and discard galaxy program on exit')
  assert.doesNotMatch(blackSunSkyGLSL+blackSunRoadGLSL,/(?:texture2D|sampler2D|textureGrad)\b/)
  assert(Math.max(...result.eclipse)<24,'eclipse must retain a black interior')
  assert(result.corona[0]>180&&result.corona[0]>result.eclipse[0]+130,'the live sky paints a luminous eclipse edge')
  assert(result.ringedPlanet[2]>result.ringedPlanet[1]+22,'warm violet gas giant is actually visible')
  assert(result.cyanMoon[2]>result.cyanMoon[0]+22,'cyan moon is actually visible')
  assert(result.galaxy[2]>result.galaxy[0]+28&&result.starRows.some(([,n])=>n>20),'retain a visibly blue galactic field with stars')
  for(const frame of result.cases){
    assert.equal(frame.draws,1)
    assert.equal(frame.triangles,result.cases[0].triangles)
    assert(frame.count>5000&&frame.max-frame.min>75,'the road and its marks remain distinguishable')
    if(frame.index===13)assert(frame.blue>.44&&frame.saturation>32,'Black Sun should be dark iridescent blue/violet, not neutral grey')
  }
}finally{await browser?.close();await server.close()}
