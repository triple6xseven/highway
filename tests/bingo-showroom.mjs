// Real controls and WebGL, iPhone-sized landscape in Chromium. The observer
// exists only in this test build. It never writes to the production bundle.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build,preview} from 'vite'
import {chromium,devices} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url)),dist=await mkdtemp(join(tmpdir(),'bingo-showroom-'))
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
let server,browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  const hook='      lens.draw(scene,camera,fromSeat?'
  await build({root,logLevel:'error',build:{outDir:dist,emptyOutDir:true},plugins:[{
    name:'observe-real-showroom',enforce:'pre',transform(code,id){
      if(id.endsWith('/src/main.js'))return code+
        '\nwindow.readShowroom=()=>({world,phase,race,saved,showroom:workshop.showroom});'
      if(!id.endsWith('/src/world.js'))return
      assert.equal(code.split(hook).length,2,'showroom submit point changed')
      return code.replace(hook,'      window.observeShowroom?.({camera,hero,driver,shade,index:cars.indexOf(hero)})\n'+hook)
    }
  }]})
  server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem('highway.afterglow.v1'))
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:27,quickMode:'solo',quality:'eco',view:'chase',
        muted:true,smooth:true,control:'touch',graphics:{adaptiveQuality:false,aa:'none',target:'30'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  const tap=id=>page.locator('#'+id).tap()
  async function shot(index,phase,section=''){
    await page.waitForFunction(([index,phase])=>{const r=window.highwayReport?.()
      return r?.phase===phase&&r.variant===index&&r.draws>0},[index,phase],{polling:100})
    const row=await page.evaluate(()=>{
      const {world,race,phase,saved,showroom}=readShowroom(),gl=world.renderer.getContext()
      const draw=()=>world.draw(race,true,saved.view,0,0,saved.smooth,false,phase==='garage',false,saved.dashboard,null,null,null,showroom)
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      let info,mask=false
      // Render two identical frames with only the portrait removed in one.
      // This tests that the driver really contributes visible pixels; a
      // visible flag alone misses transparent, occluded or offscreen art.
      window.observeShowroom=({camera,hero,driver,shade,index})=>{
        if(mask){driver.visible=false;return}
        info={index,camera:[...camera.position.toArray(),...camera.quaternion.toArray(),...camera.projectionMatrix.elements],
          heading:hero.rotation.y,shadow:shade.visible,driver:driver.visible,wing:!!hero.userData.tallWing}
        hero.updateMatrixWorld(true);camera.updateMatrixWorld(true)
        const body=hero.children[0].children[0],pos=body.geometry.getAttribute('position'),p=hero.position.clone()
        const bounds=[Infinity,Infinity,-Infinity,-Infinity]
        for(let i=0;i<pos.count;i++){
          p.fromBufferAttribute(pos,i).applyMatrix4(body.matrixWorld).project(camera)
          bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y)
          bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y)
        }
        info.bounds=bounds
      }
      const pixels=()=>{draw();const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
      try{
        const before=pixels();mask=true;const absent=pixels();mask=false;const repeat=pixels()
        let silhouette=0,unstable=0
        const diff=(a,i)=>Math.max(Math.abs(before[i]-a[i]),Math.abs(before[i+1]-a[i+1]),Math.abs(before[i+2]-a[i+2]))
        for(let i=0;i<before.length;i+=4){
          if(diff(repeat,i)>2)unstable++
          else if(diff(absent,i)>8)silhouette++
        }
        return {...info,silhouette,unstable,w,h,error:gl.getError()}
      }finally{delete window.observeShowroom}
    })
    assert.equal(row.index,index)
    assert.equal(row.error,0)
    assert.ok(row.unstable<row.w*row.h*.002,'Unstable frozen frame')
    console.log(phase,section,index,JSON.stringify({yaw:row.heading,fovElements:row.camera.slice(0,8),
      driver:row.driver,driverPixels:row.silhouette,bodyBounds:row.bounds}))
    if(photos)await page.screenshot({path:join(photos,`${phase}-${section||'stock'}-${index}.png`),animations:'disabled'})
    return row
  }
  await page.goto(url)
  const home=[],garage=[]
  for(const [i,name] of [[27,'Sundial'],[28,'Bingo'],[29,'Nightclaw']]){
    if(i===27)home.push(await shot(i,'menu'))
    await tap('openGarage')
    if(i!==27)await tap('next')
    assert.equal(await page.locator('#model').textContent(),name)
    garage.push(await shot(i,'garage','finish'))
    if(i===28){
      await tap('garageBody')
      const body=await shot(i,'garage','body')
      assert.equal(body.driver,false);assert.equal(body.silhouette,0)
      await page.getByRole('button',{name:'Turn car right'}).tap()
      const turned=await shot(i,'garage','turned')
      assert.ok(Math.abs(turned.heading-body.heading)>.1,'Body turntable did not turn')
      await tap('garageFinish')
      const restored=await shot(i,'garage','return'),original=garage.at(-1)
      assert.equal(restored.heading,turned.heading,'Finish must retain the angle chosen on the turntable')
      assert.deepEqual(restored.camera,original.camera)
      assert.ok(restored.driver&&restored.silhouette>100,'Finish did not restore the driver')
    }
    await tap('select')
    if(i!==27)home.push(await shot(i,'menu'))
  }
  for(const [name,shots] of [['Home',home],['Garage',garage]]){
    assert.ok(shots[1].wing,'Must exercise the original stock wing')
    for(const s of shots){
      assert.deepEqual(s.camera,shots[0].camera,name+': camera differs between cars')
      assert.equal(s.heading,shots[0].heading,name+': showroom heading differs')
      assert.ok(s.driver&&s.shadow&&s.silhouette>100,name+': the character is not visible on the rendered canvas')
    }
  }
  console.log('PASS Same camera, orientation, visible standing driver and intentional Body turntable')
  for(const s of [...home,...garage])assert.ok(s.bounds.every(v=>Number.isFinite(v)&&Math.abs(v)<1),
    'Body cropped at the canvas edge: '+JSON.stringify(s.bounds))
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server?.close();await rm(dist,{recursive:true,force:true})}
