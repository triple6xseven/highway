// node tests/city-radar-dom.mjs
// Measure DOM calls in the shipped Solo City HUD with fixed poses. The
// asynchronous game loop cannot interfere with the synchronous batches.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.route('**/src/main.js*',async request=>{
    const response=await request.fetch()
    await request.fulfill({response,body:(await response.text())+`
      window.radarFixture=()=>({race,update:()=>cityMap.update(race)});
    `})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',graphics:{target:'30',resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const compared=await page.evaluate(()=>{
    const {race:g,update}=radarFixture(),p=g.player
    const saved={x:p.x,z:p.z,azimuth:p.azimuth},prior={time:g.time,lookBack:g.lookBack,daily:g.daily}
    const radar=document.querySelector('#cityRadar'),mark=radar.lastElementChild
    const descriptor=Object.getOwnPropertyDescriptor(Node.prototype,'textContent')
    const classes=mark.classList,style=mark.style
    let ops
    const snapshot=()=>({behind:classes.contains('behind'),text:descriptor.get.call(mark),
      transform:style.transform,hidden:radar.hidden})
    Object.defineProperty(mark,'classList',{configurable:true,value:{toggle(...args){
      if(args[0]==='behind')ops.classChecks++
      return classes.toggle(...args)
    }}})
    Object.defineProperty(mark,'textContent',{configurable:true,get(){
      ops.textReads++
      return descriptor.get.call(mark)
    },set(value){
      ops.textWrites++
      descriptor.set.call(mark,value)
    }})
    Object.defineProperty(mark,'style',{configurable:true,value:new Proxy(style,{set(target,key,value){
      if(key==='transform')ops.transforms++
      target[key]=value
      return true
    }})})
    const batch=(frames,dt=1/60)=>{
      ops={classChecks:0,textReads:0,textWrites:0,transforms:0}
      for(let n=0;n<frames;n++){g.time+=dt;update()}
      return {...ops,...snapshot()}
    }
    try{
      g.lookBack=false
      Object.assign(p,{x:0,z:0,azimuth:0})
      g.daily={status:'running',target:{x:0,z:-100},route:{title:'Fixture',gates:[]},elapsed:0,next:0}
      batch(1,.1)
      const coast=batch(120)
      p.azimuth=Math.PI/4
      const turn=batch(1,.1)
      p.azimuth=Math.PI*3/4
      const behind=batch(1,.1)
      g.lookBack=true
      const lookBack=batch(1,.1)
      g.lookBack=false
      Object.assign(p,{x:0,z:120,azimuth:0})
      const resumed=batch(1,.1)
      p.z=0
      g.daily.target.z=0
      const exactGoal=batch(1,.1)
      g.daily.target.z=-0
      const exactGoalOpposite=batch(1,.1)
      return {coast,turn,behind,lookBack,resumed,exactGoal,exactGoalOpposite}
    }finally{
      delete mark.classList
      delete mark.textContent
      delete mark.style
      Object.assign(p,saved)
      Object.assign(g,prior)
      update()
    }
  })
  console.log(JSON.stringify(compared))
  const {coast,turn,behind,lookBack,resumed,exactGoal,exactGoalOpposite}=compared
  assert.deepEqual(coast,{classChecks:0,textReads:0,textWrites:0,transforms:0,behind:false,text:'100 m',transform:'translateX(0%)',hidden:false})
  assert.deepEqual(turn,{classChecks:0,textReads:0,textWrites:0,transforms:1,behind:false,text:'100 m',transform:'translateX(-29.7%)',hidden:false})
  assert.deepEqual(behind,{classChecks:1,textReads:0,textWrites:0,transforms:0,behind:true,text:'100 m',transform:'translateX(-29.7%)',hidden:false})
  assert.equal(lookBack.hidden,true)
  assert.deepEqual(resumed,{classChecks:1,textReads:0,textWrites:1,transforms:1,behind:false,text:'220 m',transform:'translateX(0%)',hidden:false})
  assert.deepEqual(exactGoal,{classChecks:1,textReads:0,textWrites:1,transforms:0,behind:true,text:'0 m',transform:'translateX(0%)',hidden:false})
  assert.deepEqual(exactGoalOpposite,{classChecks:1,textReads:0,textWrites:0,transforms:0,behind:false,text:'0 m',transform:'translateX(0%)',hidden:false})
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
