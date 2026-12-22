// npm run build && node tests/garage-draft-ownership-live.mjs [local preview URL]
// Real native touch holds/releases and keyboard; pagehide/pageshow below are
// dispatched lifecycle signals, not a claim about a physical iOS BFCache.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
const server=process.argv[2]?null:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const base=process.argv[2]??server.resolvedUrls.local[0],origin=new URL(base).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const c=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await c.routeWebSocket('**/*',s=>s.close())
  await c.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:0,quickMode:'solo',quality:'eco',muted:true,graphics:{adaptiveQuality:false,aa:'none',target:'30'}}))})
  // Model OS suspension losing this pointer's terminal messages, without
  // changing input/commit handlers; fresh keyboard or touch must still work.
  await c.addInitScript(()=>{for(const t of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(t,e=>{if(window.dropOldTerminal&&e.target?.id==='tuneFine-finalDrive')e.stopImmediatePropagation()},true)})
  const p=await c.newPage(),errors=[];p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(String(e)))
  const at=s=>p.locator(s),tap=s=>at(s).tap(),read=()=>p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('highway.afterglow.v1')).tuning)),cdp=await c.newCDPSession(p)
  const nav=page=>'.setupNav [data-page='+page+']',dial='#tuneFine-finalDrive',other='#tuneFine-diff'
  const native=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const pt=(id,x,y)=>({id,x,y})
  await p.goto(base);await tap('#openGarage');await tap('#garageTuning')
  async function fresh(){
    // Reset fixtures through the real UI handlers without extra animation-frame
    // waits. Gestures under test always enter through native pointer/keyboard.
    await p.evaluate(()=>{const q=s=>document.querySelector(s);q('.setupNav [data-page=quick]').click();q('[data-preset=street]').click();q('.setupNav [data-page=adjust]').click();const system=q('#tuneSystem');system.value='powertrain';system.dispatchEvent(new Event('change'))})
  }
  async function startDrag(){
    await at(dial).evaluate(e=>e.scrollIntoView({block:'center'}));const r=await at(dial).boundingBox(),x=r.x+r.width*.5,y=r.y+r.height*.5
    assert.ok(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='tuneFine-finalDrive',{x,y}))
    await native('touchStart',[pt(1,x,y)]);await native('touchMove',[pt(1,x+r.width*.15,y)])
    assert.notEqual(Number(await at(dial).inputValue()),0,'real preview started');return {x:x+r.width*.15,y}
  }
  const group=process.env.GARAGE_DRAFT_GROUP??'all'
  const scopes={navigation:['section','system','outer-tab','car','car-return'],lifecycle:['blur','pagehide','escape','cancel'],input:[]}
  if(group!=='all')assert.ok(Object.hasOwn(scopes,group),'unknown GARAGE_DRAFT_GROUP')
  for(const scope of group==='all'?[...scopes.navigation,...scopes.lifecycle]:scopes[group]){
    await fresh();const before=await read(),{x,y}=await startDrag()
    assert.equal(await read(),before,'press+drag is only a preview')
    // Invoke authentic app actions while the native finger is still down,
    // modelling another input source acting before the original touch releases.
    if(scope==='section')await at(nav('parts')).evaluate(e=>e.click())
    if(scope==='system')await at('#tuneSystem').selectOption('brakes')
    if(scope==='outer-tab')await at('#garageBody').evaluate(e=>e.click())
    if(scope==='car'||scope==='car-return')await at('#next').evaluate(e=>e.click())
    if(scope==='car-return')await at('#prev').evaluate(e=>e.click())
    if(scope==='blur')await p.evaluate(()=>window.dispatchEvent(new FocusEvent('blur')))
    if(scope==='pagehide')await p.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))})
    if(scope==='escape'){await p.keyboard.press('Escape');assert.equal(await at('#garage').isHidden(),true);await at('#openGarage').evaluate(e=>e.click());assert.equal(await at('#garage').isVisible(),true)}
    const afterTransition=await read()
    if(scope==='cancel')await native('touchCancel',[])
    else{await native('touchMove',[pt(1,x+18,y)]);await native('touchEnd',[])}
    assert.equal(await read(),afterTransition,scope+' stale finger committed after invalidation')
    assert.equal(afterTransition,before,scope+' transition itself saved a draft')
    if(scope==='outer-tab')await tap('#garageTuning')
    if(scope==='car')await tap('#prev')
    console.log('PASS',scope,'live drag invalidated before release')
  }
  if(group==='all'||group==='input'){
  await fresh();const suspended=await read();await startDrag()
  await p.evaluate(()=>{window.dropOldTerminal=true;window.dispatchEvent(new FocusEvent('blur'))})
  await native('touchEnd',[]);await p.evaluate(()=>{window.dropOldTerminal=false;window.dispatchEvent(new FocusEvent('focus'))})
  assert.equal(await read(),suspended);assert.equal(Number(await at(dial).inputValue()),0)
  await at(dial).focus();await p.keyboard.press('ArrowRight')
  assert.equal(Number(await at(dial).inputValue()),1,'new keyboard adjustment blocked after lost terminal event')
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).tuning[0].custom.finalDrive),1)
  console.log('PASS fresh keyboard after suspension with missing terminal events')
  await fresh();const before=await read();await at(dial).focus();await p.keyboard.press('ArrowRight')
  assert.notEqual(await read(),before);assert.equal(Number(await at(dial).inputValue()),1)
  await p.keyboard.press('ArrowRight');assert.equal(Number(await at(dial).inputValue()),2)
  await fresh();const {x,y}=await startDrag();await native('touchMove',[pt(1,x+12,y)]);const live=Number(await at(dial).inputValue());await native('touchEnd',[])
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).tuning[0].custom.finalDrive),live)
  console.log('PASS two independent keyboard changes; ordinary release saved exact preview')
  await fresh();await at(dial).scrollIntoViewIfNeeded()
  const mb=await at(dial).boundingBox(),mx=mb.x+mb.width*.5,my=mb.y+mb.height*.5
  const mouseBefore=await read();await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.move(mx+mb.width*.25,my,{steps:5})
  const mouseValue=Number(await at(dial).inputValue());assert.notEqual(mouseValue,0);assert.equal(await read(),mouseBefore)
  await p.mouse.up();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).tuning[0].custom.finalDrive),mouseValue)
  console.log('PASS mouse preview and release')
  await fresh();await p.setViewportSize({width:1195,height:552})
  const point=await p.evaluate(()=>{
    const a=document.querySelector('#tuneFine-finalDrive'),b=document.querySelector('#tuneFine-diff'),s=document.querySelector('.setupScroll')
    const A=a.getBoundingClientRect(),B=b.getBoundingClientRect(),S=s.getBoundingClientRect()
    s.scrollTop+=(A.top+A.height/2+B.top+B.height/2)/2-(S.top+S.height/2)
    return [a,b].map(n=>{const r=n.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;return {x,y,id:n.id,hit:document.elementFromPoint(x,y)===n}})
  })
  assert.ok(point.every(p=>p.hit),'both sliders must be real hit targets: '+JSON.stringify(point))
  const [a,b]=point,baseline=await read()
  await p.evaluate(()=>{window.dialReleases=[];document.querySelector('#tuneFittings').addEventListener('pointerup',e=>window.dialReleases.push(e.target.id),true)})
  await native('touchStart',[pt(1,a.x,a.y)]);await native('touchMove',[pt(1,a.x+32,a.y)])
  await native('touchStart',[pt(1,a.x+32,a.y),pt(2,b.x,b.y)])
  await native('touchMove',[pt(1,a.x+32,a.y),pt(2,b.x+36,b.y)])
  await native('touchEnd',[pt(2,b.x+36,b.y)]);assert.deepEqual(await p.evaluate(()=>window.dialReleases),['tuneFine-diff'],'release second finger first');assert.equal(await read(),baseline,'secondary pointer promoted provisional setup')
  await native('touchEnd',[]);const combo=await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).tuning[0])
  assert.deepEqual(await p.evaluate(()=>window.dialReleases),['tuneFine-diff','tuneFine-finalDrive']);assert.equal(combo.custom.diff,0);assert.ok(combo.custom.finalDrive>0)
  console.log('PASS native two-finger ownership at reported landscape size')
  }
  assert.deepEqual(errors,[]);await c.close()
}finally{await browser.close();await new Promise(r=>server?server.httpServer.close(r):r())}
