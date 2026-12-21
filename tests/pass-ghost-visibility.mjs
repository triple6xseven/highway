import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Actual controller, touch input, persistence, two-seat tape sampler and
// Three.js ghost models without a GPU. Fix the two shell positions inside
// the frustum: camera visibility is not the switch being tested here.
const root=fileURLToPath(new URL('../',import.meta.url))
const deps=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'/.local/visibility-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,deps]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/ghost-controls',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="viewport" content="width=device-width,initial-scale=1"><style>#showLeader{position:fixed;right:5px;bottom:5px;z-index:10}</style><div id="hud"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">'}))
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url+'ghost-controls')
  const boot=()=>page.evaluate(async()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    const {passBoards}=await import('/src/pass-boards.js')
    const {loadPreferences,writePreferences}=await import('/src/preferences.js')
    const {leaderCar}=await import('/src/leader-car.js')
    const THREE=await import('/node_modules/three/build/three.module.js')
    const storage=()=>localStorage,saved=loadPreferences(storage)
    const player={s:0,x:0,slip:0,variant:0},g={city:false,player,time:0,hits:0,handling:'sport',warps:0,course:{index:0,direction:1},pass:{event:'practice'},resetChain(){}}
    const board=passBoards(saved,()=>g,()=>{},null,null,null,()=>writePreferences(storage,saved))
    board.tick(g);board.render(g)
    Object.assign(board.run,{waiting:false,elapsed:6000,previous:83})
    const p2=board.secondSeat({...g,localPass:board.run},'Seat 2')
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,2,.1,500),renderer=leaderCar({},camera)
    const peer=new THREE.Object3D();scene.add(peer)
    window.inspectGhosts=()=>{
      board.render(g)
      const live=board.pace(g),other=p2()
      if(live)renderer.draw(scene,live,player,(car,pose)=>{
        car.visible=true;car.position.set(pose.x,0,-20)
      },896,414)
      else renderer.park()
      return {poses:[live,live?.other].filter(Boolean).map(p=>p.showName),
        seat2:[other,other?.other].filter(Boolean).map(p=>p.showName),
        cars:scene.children.filter(c=>c!==peer&&c.visible).map(c=>c.uuid),
        tags:[...document.querySelectorAll('.recordPlate:not([hidden])')].map(e=>e.id).sort(),
        peer:scene.children.includes(peer)&&peer.visible,
        focus:saved.leaderFocus,aria:document.getElementById('passGhost').getAttribute('aria-pressed'),
        status:document.querySelector('#passGhost small').textContent}
    }
  })
  const seed=async(value,leaderFocus)=>{
    await page.evaluate(({value,leaderFocus})=>localStorage.setItem('highway.afterglow.v1',JSON.stringify({showLeader:value,leaderFocus,quickMode:'solo',thumbDefaultsRevision:1})),{value,leaderFocus})
    await page.reload();await boot()
  }
  const wait=async(mode,count)=>{
    try{
      await page.waitForFunction(([m,c])=>{const s=inspectGhosts();return s.aria===m&&s.poses.length===c&&s.seat2.length===c},[mode,count],{timeout:10000})
    }catch(e){throw Error('Expected '+mode+' / '+count+', got '+JSON.stringify(await page.evaluate(()=>inspectGhosts()))+'; '+errors.join('; '),{cause:e})}
    return page.evaluate(()=>inspectGhosts())
  }
  await seed(true,'both')
  let a=await wait('true',2)
  assert.deepEqual(a.tags,['ghostDriftPlate','ghostPlate']);assert.equal(a.cars.length,2)
  // A second finger can cycle once while the first stays on the road.
  const touch=await ctx.newCDPSession(page),box=await page.locator('#passGhost').boundingBox()
  const held={id:1,x:540,y:245},tap={id:2,x:box.x+box.width/2,y:box.y+box.height/2}
  const signal=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  await signal('touchStart',[held]);await signal('touchStart',[held,tap])
  await signal('touchEnd',[tap])
  let b
  try{b=await wait('mixed',2)}finally{await signal('touchEnd',[])}
  assert.deepEqual(b.poses,[false,false]);assert.deepEqual(b.seat2,b.poses)
  assert.deepEqual(b.tags,[]);assert.deepEqual(b.cars,a.cars);assert.equal(b.status,'Cars')
  await page.reload();await boot()
  b=await wait('mixed',2);assert.deepEqual(b.tags,[]);assert.equal(b.cars.length,2)
  await page.locator('#passGhost').tap()
  let c=await wait('false',0)
  assert.deepEqual(c.cars,[]);assert.deepEqual(c.tags,[]);assert(c.peer);assert.equal(c.status,'Off')
  await page.reload();await boot();await wait('false',0)
  await page.locator('#showLeader').tap()
  a=await wait('true',2)
  assert.deepEqual(a.poses,[true,true]);assert.deepEqual(a.seat2,a.poses)
  assert.deepEqual(a.tags,['ghostDriftPlate','ghostPlate']);assert.equal(a.focus,'both')
  for(const legacy of [undefined,false]){
    await seed(legacy,'drift')
    if(legacy===false){await wait('false',0);await page.locator('#passGhost').tap()}
    a=await wait('true',1);assert.deepEqual(a.tags,['ghostDriftPlate']);assert.equal(a.focus,'drift')
    for(const [m,c] of [['mixed',1],['false',0],['true',1]]){
      await page.locator('#passGhost').tap()
      assert.equal((await wait(m,c)).focus,'drift')
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS: landscape touch; pass HUD + settings; legacy unset/on/off; all→cars→off→all; Time + Drift nameplates, same shells, P2, persistence and category focus.')
}finally{await browser?.close();await server.close()}
