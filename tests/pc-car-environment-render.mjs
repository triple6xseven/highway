import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/pc-car-environment-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'reflection'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'reflection')
  const result=await page.evaluate(async()=>{
    const [T,{makeCar}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/cars.js')])
    const w=540,h=320,r=new T.WebGLRenderer({alpha:true}),rt=new T.WebGLRenderTarget(w,h),camera=new T.PerspectiveCamera(42,w/h,.05,60)
    const captureScene=new T.Scene(),cube=new T.WebGLCubeRenderTarget(64,{
      minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,type:T.UnsignedByteType
    }),probe=new T.CubeCamera(.1,60,cube)
    probe.position.y=.6
    const wall=sign=>{
      const mesh=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshBasicMaterial({color:sign>0?0xff0000:0x0000ff,side:T.DoubleSide,toneMapped:false}))
      mesh.position.x=sign*5;mesh.rotation.y=Math.PI/2;captureScene.add(mesh)
      return mesh
    }
    const plus=wall(1),minus=wall(-1)
    function capture(swapped=false,empty=false){
      plus.visible=minus.visible=!empty
      plus.material.color.setHex(swapped?0x0000ff:0xff0000)
      minus.material.color.setHex(swapped?0xff0000:0x0000ff)
      r.setClearColor(0,0);probe.update(r,captureScene)
      const directions=[]
      for(const face of [0,1]){
        const bytes=new Uint8Array(4)
        r.readRenderTargetPixels(cube,32,32,1,1,bytes,face)
        directions.push(Array.from(bytes))
      }
      return directions
    }
    const pcEffects={value:0},pcFullEffects={value:1},pcEnvironmentReady={value:0}
    const pcEnvironmentMap={value:cube.texture},pcEnvironmentMaxMip={value:6},pcEnvironmentRotation={value:new T.Vector2(1,0)}
    const scene=new T.Scene();scene.background=new T.Color(0x17141c);scene.fog=new T.Fog(0x17141c,40,120)
    const car=makeCar(0x5555aa,'hero',31,{closeCarDetail:true,pcEffects,pcFullEffects,pcEnvironmentMap,pcEnvironmentReady,pcEnvironmentMaxMip,pcEnvironmentRotation},true)
    scene.add(car)
    const body=car.children[0].children[0],tyres=car.children.find(o=>o.isInstancedMesh)
    car.userData.shadow.visible=false
    for(const mesh of body.children)mesh.visible=false
    const stock=body.material
    function draw(update=true){
      if(update)car.userData.drive()
      r.setRenderTarget(rt);r.render(scene,camera)
      const out=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,out)
      return {out,draws:r.info.render.calls,tris:r.info.render.triangles}
    }
    function compare(x,y){
      let changed=0,gt2=0,redBlue=0,peak=0
      for(let i=0;i<x.out.length;i+=4){
        const d=Math.max(...[0,1,2,3].map(j=>Math.abs(x.out[i+j]-y.out[i+j])))
        if(d>0)changed++;if(d>2)gt2++;peak=Math.max(peak,d)
        redBlue+=x.out[i]-y.out[i]-x.out[i+2]+y.out[i+2]
      }
      return {changed,gt2,redBlue,peak}
    }
    const directions=capture(),reports=[]
    for(const sign of [1,-1]){
      // Identical local view of the same car, rotated in world coordinates
      // along with the camera. The red/blue field stays world-fixed.
      car.rotation.y=sign>0?0:Math.PI
      camera.position.set(sign*4.9,1.9,sign*-5.4)
      camera.lookAt(0,.63,0)
      pcEffects.value=0;pcEnvironmentReady.value=0;const normal=draw()
      pcEffects.value=1;const analytic=draw(),analyticMat=body.material
      capture(false);pcEnvironmentReady.value=1;const actual=draw(),live=body.material
      capture(true);const swapped=draw()
      const directional=compare(actual,swapped)
      capture(false);pcEnvironmentRotation.value.set(-1,0);const rotated=draw()
      pcEnvironmentRotation.value.set(1,0)
      const rebase=compare(swapped,rotated)
      // Label actual painted fragments by their computed world reflection
      // direction rather than guessing it from the camera side. Roof and
      // bumper normals can send the reflected ray to the opposite wall.
      const fragment=live.fragmentShader
      live.fragmentShader=fragment.replace('#include <tonemapping_fragment>',`
        gl_FragColor=vec4(!painted?vec3(0.):R.x>.55?vec3(1.,0.,1.):R.x<-.55?vec3(0.,1.,1.):vec3(0.),1.);
        return;
      `)
      live.needsUpdate=true
      const mask=draw(false)
      live.fragmentShader=fragment;live.needsUpdate=true
      const west={pixels:0,redBlue:0},east={pixels:0,redBlue:0}
      let newlyWhite=0
      for(let i=0;i<mask.out.length;i+=4){
        const delta=actual.out[i]-swapped.out[i]-actual.out[i+2]+swapped.out[i+2]
        const target=mask.out[i]===255&&mask.out[i+1]===0&&mask.out[i+2]===255?east:
          mask.out[i]===0&&mask.out[i+1]===255&&mask.out[i+2]===255?west:null
        if(target){target.pixels++;target.redBlue+=delta}
        if(actual.out[i]===255&&actual.out[i+1]===255&&actual.out[i+2]===255&&
          !(analytic.out[i]===255&&analytic.out[i+1]===255&&analytic.out[i+2]===255))newlyWhite++
      }
      pcEnvironmentReady.value=0
      const invalidatedMidframe=draw(false),fallback=draw()
      capture(false,true);pcEnvironmentReady.value=1;const empty=draw()
      capture(false);const current=draw()
      body.visible=false;const wheelLive=draw()
      pcEnvironmentReady.value=0;const wheelStock=draw()
      body.visible=true;pcEffects.value=0;const stockBack=draw()
      reports.push({sign,actual:compare(analytic,actual),directional,east,west,newlyWhite,rebase,
        stale:compare(analytic,fallback),midframe:compare(analytic,invalidatedMidframe),
        empty:compare(analytic,empty),wheel:compare(wheelLive,wheelStock),repeat:compare(actual,current),
        off:compare(normal,stockBack),draws:[analytic.draws,actual.draws],tris:[analytic.tris,actual.tris],
        material:!analyticMat.defines.PC_ENVIRONMENT&&live.defines.PC_ENVIRONMENT===1&&body.material===stock&&tyres.material===stock})
    }
    const err=r.getContext().getError()
    car.userData.release();for(const mesh of [plus,minus]){mesh.geometry.dispose();mesh.material.dispose()}
    cube.dispose();rt.dispose();r.dispose()
    return {directions,reports,err}
  })
  console.log(JSON.stringify({result,errors}));assert.deepEqual(errors,[]);assert.equal(result.err,0)
  assert.deepEqual(result.directions,[[255,0,0,255],[0,0,255,255]])
  for(const entry of result.reports){
    assert(entry.actual.gt2>100);assert(entry.directional.gt2>100)
    assert(entry.rebase.gt2<entry.directional.gt2*.05,'Rotated original cube must agree with the swapped field')
    assert(entry.east.pixels>20&&entry.west.pixels>20)
    assert(entry.east.redBlue>0&&entry.west.redBlue<0,'Cube world directions inverted')
    assert.equal(entry.newlyWhite,0,'Unexpected clipped white reflection')
    for(const k of ['stale','midframe','empty','wheel','repeat','off'])assert.equal(entry[k].changed,0,k)
    assert.equal(entry.draws[0],entry.draws[1]);assert.equal(entry.tris[0],entry.tris[1]);assert(entry.material)
  }
  assert(result.reports[0].directional.redBlue*result.reports[1].directional.redBlue<0)
}finally{await browser?.close();await server.close()}
