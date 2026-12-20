// Run from a full checkout: node tests/city-air-haze-render.mjs [--photos=dir]
// Real Garage → Hangar → Comet, then deterministic projected-pixel receipts.
// Branch instrumentation never runs in normal gameplay and is not GPU timing.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const baseline=execFileSync('git',['show','9149da366e:src/city/air.js'],{cwd:root,encoding:'utf8'})
const old=baseline.match(/const dome=ocean\+`([\s\S]*?)\n`/)?.[1]
assert(old,'Could not extract the frozen original City sky source')
const server=await createServer({root,base:'/',cacheDir:root+'.local/flight-haze-vite',logLevel:'error',plugins:[
  {name:'city-sky-haze-proof',
    transform(code,id){
      if(id===root+'src/city/air.js')return code+'\nwindow.flightBaseline=ocean+'+JSON.stringify(old+'\n')+';\n'
      if(id===root+'src/main.js')return code+'\nwindow.flightProof={world:()=>world,race:()=>race,phase:()=>phase};\n'
    }}
],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:873,height:404},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'eco',muted:true,
      variant:0,control:'touch',smooth:false,weather:'clear',graphics:{adaptiveQuality:false,aa:'none',target:'60'}}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const tap=id=>page.locator('#'+id).tap()
  await tap('openGarage')
  await tap('garageHangar')
  await page.locator('#hangarPanel [data-ride="3"]').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&flightProof.race().player.prototype===3)
  const gas=await page.locator('#gas').boundingBox(),touch=await context.newCDPSession(page)
  assert(gas&&gas.width>0&&gas.height>0)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
  try{
    await page.waitForFunction(()=>flightProof.race().player.airY>.14&&highwayReport().speed>15)
    await page.waitForFunction(()=>flightProof.race().player.airY>50,undefined,{timeout:28000})
  }
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  const realFlight=await page.evaluate(()=>Math.round(flightProof.race().player.airY))
  assert(realFlight>=50)
  console.log('Comet reached '+realFlight+' m from the real runway using touch gas')
  const dir=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
  if(dir)await mkdir(dir,{recursive:true})
  const cases=[
    ['as-flown',null,false],
    ['low-dry',{x:-480,z:220,y:16},false],
    ['dry-60',{x:-480,z:220,y:60},true],
    ['dry-100-bank',{x:0,z:100,y:100,bank:.27},true],
    ['dry-118',{x:-480,z:220,y:118,azimuth:.44},true],
    ['rain',{x:-480,z:220,y:100,weather:{rain:.78,wet:.82,fog:.25}},false],
    ['wet-pavement',{x:-480,z:220,y:100,weather:{wet:.45}},false],
    ['snow',{x:-480,z:220,y:100,weather:{snow:.7}},false],
    ['lightning',{x:-480,z:220,y:100,weather:{flash:.48,direction:.75}},false],
    ['reef',{x:0,z:-842,y:100},false]
  ]
  for(const [name,pose,active] of cases){
    const {pictures,...info}=await page.evaluate(({pose,photos})=>{
      const w=flightProof.world(),g=flightProof.race(),p=g.player,r=w.renderer,gl=r.getContext()
      const draw=r.render
      const priorPose={x:p.x,z:p.z,altitude:p.altitude,airY:p.airY,airborne:p.airborne,
        azimuth:p.azimuth,roll:p.roll,bank:p.bank,airPitch:p.airPitch}
      const priorWeather=g.weather
      const frame=()=>w.draw(g,false,'chase',0,0,false)
      const proxy=new Map()
      function capture(mode){
        let flags,found=0
        r.render=function(scene,camera){
          let sky
          scene.traverseVisible?.(o=>{if(o.isMesh&&o.material?.fragmentShader?.includes('const float hazeFloor='))sky=o})
          if(!sky)return draw.call(this,scene,camera)
          found++
          const live=sky.material
          const {storm,squall,submerged,abyss}=live.uniforms
          flags={camera:camera.position.y,storm:storm.value.toArray(),squall:squall.value.toArray(),
            submerged:submerged.value,abyss:abyss.value}
          if(mode!=='native'){
            if(!proxy.has(mode)){
              const mat=live.clone()
              mat.uniforms=live.uniforms
              mat.fragmentShader=mode==='old'?flightBaseline:live.fragmentShader.replace(
                'gl_FragColor=sRGBTransferEOTF(vec4(haze,1.));','gl_FragColor=vec4(.853,.014,.795,1.);')
              proxy.set(mode,mat)
            }
            sky.material=proxy.get(mode)
          }
          try{return draw.call(this,scene,camera)}finally{sky.material=live}
        }
        try{
          frame()
          const {draws,triangles,lightFx}=w.report()
          const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return {pixels,stats:{draws,triangles,lightFx,found,flags},pic:photos?r.domElement.toDataURL():undefined}
        }finally{r.render=draw}
      }
      function difference(a,b){
        let count=0,max=0
        for(let i=0;i<a.length;i+=4){
          const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
          if(d){count++;max=Math.max(max,d)}
        }
        return {count,max}
      }
      try{
        if(pose){
          Object.assign(p,{x:pose.x,z:pose.z,altitude:pose.y,airY:pose.y,airborne:true,azimuth:pose.azimuth??0,
            airPitch:0,roll:pose.bank??0,bank:pose.bank??0})
          g.weather={...priorWeather,mode:'clear',rain:0,wet:0,fog:0,dusk:0,snow:0,thunder:0,flash:0,direction:0,...pose.weather}
          g.warps++
        }
        frame();frame()
        const a=capture('old'),b=capture('native'),repeat=capture('old'),marker=capture('marker')
        return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
          rgba:difference(a.pixels,b.pixels),repeat:difference(a.pixels,repeat.pixels),
          projected:difference(b.pixels,marker.pixels),before:a.stats,after:b.stats,error:gl.getError(),
          pictures:photos?[a.pic,b.pic,marker.pic]:[]}
      }finally{
        for(const m of proxy.values())m.dispose()
        Object.assign(p,priorPose)
        g.weather=priorWeather
        if(pose)g.warps++
      }
    },{pose,photos:!!dir})
    console.log(name,JSON.stringify(info))
    assert.equal(info.error,0)
    assert.equal(info.before.found,1)
    const {flags}=info.before
    assert([flags.camera,flags.submerged,flags.abyss,...flags.storm,...flags.squall].every(Number.isFinite),'Finite authored weather and camera')
    assert.deepEqual(info.before,info.after)
    assert.equal(info.repeat.count,0,'The old sky A/A reference drifted at '+name)
    assert.equal(info.rgba.count,0,'Sky changed final-scene RGB at '+name)
    if(active)assert(info.projected.count>1000,'Haze branch did not cover meaningful screen area at '+name)
    else if(name!=='as-flown')assert.equal(info.projected.count,0,'Haze optimization still ran at '+name)
    for(const [i,pic] of pictures.entries())await writeFile(dir+'/'+name+'-'+['before','after','branch'][i]+'.png',Buffer.from(pic.split(',')[1],'base64'))
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
