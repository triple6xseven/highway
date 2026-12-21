import assert from 'node:assert/strict'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

// Production lobby, shipping relay and rules packets; only the transport
// backpressure and an ordered delivery delay are injected in this fixture.
// node tests/lobby-rules-busy.mjs . [--reproduce-stall]
const root=resolve(process.argv[2]??'.'),reproduce=process.argv.includes('--reproduce-stall')
const req=createRequire(join(root,'package.json'))
const {chromium}=req('playwright')
const {build,preview}=await import(pathToFileURL(req.resolve('vite')))
const {localRelay}=await import(pathToFileURL(join(root,'tests/local-relay.js')))
const out=await mkdtemp(join(tmpdir(),'highway-lobby-rules-'))
const relay='ws://127.0.0.1:45841/v1/'
const pattern=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
process.env.VITE_HIGHWAY_BRIDGE=relay
let browser,server
try{
  await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
    name:'lobby-rules-queue-proof',
    transform(code,id){
      if(id.endsWith('/src/party.js')){
        const point='const queue=c.bufferSize||0,bytes='
        assert(code.includes(point),'The fixture must exercise the shipping party queue gate')
        return code.replace(point,`const test=globalThis.rulesProbe;
          const rulesBusy=message.type==='rules'&&test?.oneBusy;
          if(rulesBusy){test.oneBusy=false;test.refused++}
          if(test&&['rules','ready','prepare','start'].includes(message.type))test.tx.push({...message,busy:!!rulesBusy});
          const queue=rulesBusy?17:c.bufferSize||0,bytes=`)
      }
      if(id.endsWith('/src/online.js')){
        const point='if(link===peer)receive(message,seat)'
        assert(code.includes(point),'The fixture must exercise the shipping lobby receiver')
        return code.replace(point,`if(link===peer){
          const test=globalThis.rulesProbe;
          if(test&&['rules','ready','prepare','start'].includes(message.type))test.rx.push(message);
          if(test?.holdRules&&message.type==='rules')test.held.push({message,deliver:()=>{if(link===peer)receive(message,seat)}});
          else receive(message,seat)
        }`)
      }
    }
  }]})
  server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:out},
    preview:{host:'127.0.0.1',port:0,open:false}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin,worker=await localRelay(),issues=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const tap=(p,id)=>p.locator('#'+id).tap()
  const ready=p=>p.locator('#readyState')
  const go=p=>p.locator('#readyRace')
  const text=(p,id)=>p.locator('#'+id+' b').textContent()
  const waitText=(p,id,w)=>p.locator('#'+id).filter({hasText:w}).waitFor()
  async function profile(nick){
    const ctx=await browser.newContext({viewport:{width:720,height:340},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'})
    const p=await ctx.newPage();p.setDefaultTimeout(45000)
    const cdp=await ctx.newCDPSession(p)
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true})
    p.on('pageerror',e=>issues.push(e.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))issues.push(m.text())})
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
    await p.routeWebSocket(/^ws[s]?:\/\//,ws=>pattern.test(ws.url())?worker.upgrade(ws):ws.close())
    await p.addInitScript(nick=>{
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick,quality:'eco',muted:true,
        quickMode:'global',globalGroup:'RULEQUEUEQA',weather:'clear',shareVisits:false,
        graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
      globalThis.rulesProbe={oneBusy:false,refused:0,holdRules:false,held:[],rx:[],tx:[]}
      globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must stay on the local relay')}}
    },nick)
    await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    await tap(p,'online');await p.waitForFunction(()=>highwayReport().phase==='room')
    return p
  }
  const host=await profile('Rule Host')
  await tap(host,'ruleToggle')
  await host.locator('#format button[data-len="-2"]').tap()
  await tap(host,'lanHost')
  const guest=await profile('Rule Guest')
  await guest.locator('#nearbyRooms button').filter({hasText:'Rule Host'}).tap()
  await tap(host,'lanAccept')
  await Promise.all([host,guest].map(p=>p.locator('#matchActions').waitFor()))
  await guest.waitForFunction(()=>rulesProbe.rx.some(m=>m.type==='rules'))
  console.error('Both clients paired in shipping lobby')
  const prevRevision=await guest.evaluate(()=>rulesProbe.rx.findLast(m=>m.type==='rules').revision)
  assert(Number.isSafeInteger(prevRevision))
  assert.equal(await text(host,'roomWeather'),'Clear')
  assert.equal(await text(guest,'roomWeather'),'Clear')
  await tap(guest,'readyRace')
  await waitText(host,'readyState','1/1')
  assert.equal(await go(host).isEnabled(),true)
  const hostReadyCount=await host.evaluate(()=>rulesProbe.rx.filter(m=>m.type==='ready').length)
  const closes=worker.stats.closed
  await guest.evaluate(()=>{rulesProbe.holdRules=true})
  await host.evaluate(()=>{rulesProbe.oneBusy=true})
  await tap(host,'roomWeather')
  assert.equal(await text(host,'roomWeather'),'Rain')
  await host.waitForFunction(()=>rulesProbe.refused===1)
  await waitText(host,'readyState','0/1')
  assert.equal(await go(host).isDisabled(),true)
  assert.equal(await text(guest,'roomWeather'),'Clear')
  // The host can clear the visual Ready flag via the roster packet even
  // while the actual rules revision is still withheld.
  const unreadyFirst=await go(guest).textContent()==='Unready'
  if(unreadyFirst)await tap(guest,'readyRace')
  assert.equal(await go(guest).textContent(),'Ready')
  await tap(guest,'readyRace')
  const old=await host.waitForFunction(({n,count})=>{
    const ready=rulesProbe.rx.filter(m=>m.type==='ready').slice(n)
    return ready.length>=count?ready:null
  },{n:hostReadyCount,count:unreadyFirst?2:1}).then(h=>h.jsonValue())
  assert.deepEqual(old.map(m=>[m.yes,m.revision]),unreadyFirst?[[false,prevRevision],[true,prevRevision]]:[[true,prevRevision]])
  assert.equal(await ready(host).textContent(),'Ready 0/1')
  assert.equal(await go(host).isDisabled(),true)
  assert.equal(await text(guest,'roomWeather'),'Clear')
  assert.equal(await guest.evaluate(()=>highwayReport().phase),'room')
  console.error('One refusal observed; host ignored stale Ready at revision '+prevRevision)
  const next=prevRevision+1
  if(reproduce){
    await host.waitForTimeout(1000)
    const attempts=await host.evaluate(rev=>rulesProbe.tx.filter(m=>m.type==='rules'&&m.revision===rev),next)
    assert.deepEqual(attempts.map(m=>m.busy),[true])
    assert.equal(await guest.evaluate(()=>rulesProbe.held.length),0)
    assert.equal(await text(guest,'roomWeather'),'Clear')
    assert.equal(await go(host).isDisabled(),true)
    assert.equal(worker.stats.closed,closes)
    assert.deepEqual(issues,[])
    console.log(JSON.stringify({mode:'baseline',prevRevision,next,refusals:1,attempts:1,staleApprovalAccepted:false,
      hostWeather:'Rain',guestWeather:'Clear',started:false,noSocketCloses:true}))
  }else{
    await guest.waitForFunction(rev=>rulesProbe.held.some(r=>r.message.revision===rev),next)
    const attemptFlags=await host.evaluate(rev=>rulesProbe.tx.filter(m=>m.type==='rules'&&m.revision===rev).map(m=>m.busy),next)
    assert.deepEqual(attemptFlags,[true,false],'Exactly one refusal and one successful re-offer')
    await guest.evaluate(()=>{rulesProbe.holdRules=false;for(const entry of rulesProbe.held.splice(0))entry.deliver()})
    await waitText(guest,'roomWeather','Rain')
    assert.equal(await go(guest).textContent(),'Ready','The guest must approve the received revision again')
    assert.equal(await ready(host).textContent(),'Ready 0/1')
    await tap(guest,'readyRace')
    await waitText(host,'readyState','1/1')
    console.error('Guest approved revised rules; starting shared round')
    await tap(host,'readyRace')
    const rides=await Promise.all([host,guest].map(async p=>{
      await p.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&r.duel&&r.drivers===2&&r.weather.mode==='rain'})
      return p.evaluate(()=>{const r=highwayReport();return {peer:r.peer,arcade:r.arcade,drivers:r.drivers,weather:r.weather.mode,
        online:r.networkPath,handling:r.handling,lost:r.lost,tx:rulesProbe.tx,rx:rulesProbe.rx}})
    }))
    const sent=rides[0].tx.findLast(m=>m.type==='start'),received=rides[1].rx.findLast(m=>m.type==='start')
    const prep=rides[1].rx.findLast(m=>m.type==='prepare'),approve=rides[0].rx.findLast(m=>m.type==='ready'&&m.yes)
    assert(Number.isInteger(sent?.id));assert.equal(received?.id,sent.id);assert.equal(prep?.id,sent.id)
    assert.equal(prep.revision,next);assert.equal(approve.revision,next)
    for(const r of rides){assert.equal(r.arcade,true);assert.equal(r.lost,false);assert.equal(r.weather,'rain')}
    assert.equal(rides[0].peer,'Rule Guest');assert.equal(rides[1].peer,'Rule Host')
    assert.equal(rides[0].handling,rides[1].handling)
    assert.equal(worker.stats.closed,closes)
    assert.deepEqual(issues,[])
    console.log(JSON.stringify({mode:'candidate',prevRevision,next,refusals:1,attempts:2,staleApprovalAccepted:false,
      approvedRevision:approve.revision,round:sent.id,drivers:2,weather:'rain',started:true,noSocketCloses:true}))
  }
}finally{await browser?.close();await server?.close();await rm(out,{recursive:true,force:true})}
