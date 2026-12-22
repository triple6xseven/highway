import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

// Three normal player profiles and the local Worker handlers. Hold only
// the second admitted driver's app delivery to the host; no network or
// clock changes on either of the driving clients.
const root=fileURLToPath(new URL('../',import.meta.url))
const out=await mkdtemp(join(tmpdir(),'highway-seat-health-'))
const relay='ws://127.0.0.1:45841/v1/'
const pattern=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
process.env.VITE_HIGHWAY_BRIDGE=relay
let browser,server
try{
  await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
    name:'one-quiet-seat',
    transform(code,id){
      if(!id.endsWith('/src/online.js'))return
      const boundary='if(link===peer)receive(message,seat)'
      assert(code.includes(boundary),'Use the shipping app-level receive boundary')
      return code.replace(boundary,`if(link===peer){
        if(message.type==='duo'&&globalThis.quietSeatProbe&&seat===2&&!globalThis.deliverHistory){
          globalThis.deliverHistory=()=>{if(link===peer)receive(message,seat)}
          return
        }
        if(globalThis.quietSeatProbe?.hold&&seat===2){
          globalThis.quietSeatProbe.held++;
          return
        }
        if(globalThis.quietSeatProbe&&seat===1)globalThis.quietSeatProbe.healthy++;
        if(message.type==='pong'&&globalThis.watchLobbyPong){
          globalThis.watchLobbyPong(()=>receive(message,seat))
        }else receive(message,seat)
      }`)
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
  async function profile(nick){
    const context=await browser.newContext({viewport:{width:720,height:340},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'})
    const p=await context.newPage()
    p.setDefaultTimeout(75000)
    const cdp=await context.newCDPSession(p)
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true})
    p.on('pageerror',e=>issues.push(e.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))issues.push(m.text())})
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
    await p.routeWebSocket(/^ws[s]?:\/\//,ws=>pattern.test(ws.url())?worker.upgrade(ws):ws.close())
    await p.addInitScript(nick=>{
      const hostId='a'.repeat(32),driverId=nick==='Health Host'?hostId:(nick==='Quiet guest'?'b':'c').repeat(32)
      if(nick==='Quiet guest')localStorage.setItem('highway.afterglow.v1.duos',JSON.stringify({id:driverId,
        pairs:[{id:hostId,nick:'Health Host',mine:{wins:2},other:{wins:3}}]}))
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick,driverId,quality:'eco',muted:true,
        quickMode:'global',globalGroup:'QUIETSEATQA',weather:'clear',shareVisits:false,
        graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
      if(nick==='Health Host')globalThis.quietSeatProbe={hold:false,held:0,healthy:0}
      globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must stay on the local relay')}}
    },nick)
    await p.goto(url)
    await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    await tap(p,'online');await p.waitForFunction(()=>highwayReport().phase==='room')
    return p
  }
  const host=await profile('Health Host')
  await tap(host,'ruleToggle')
  await host.locator('#format button[data-len="-2"]').tap()
  await tap(host,'lanHost')
  const good=await profile('Healthy guest')
  const quiet=await profile('Quiet guest')
  for(const [p,approval] of [[good,'lanAccept'],[quiet,'acceptGuest']]){
    await p.locator('#nearbyRooms button').filter({hasText:'Health Host'}).tap()
    await tap(host,approval)
    await p.locator('#matchActions').waitFor()
  }
  await host.locator('#readyState').filter({hasText:'0/2'}).waitFor()
  // The host is reading a shared history, while its guest is looking at
  // room rules. Neither subtree belongs to the RTT clock. Observe only
  // synchronous writes inside shipping receive(), not concurrent UI events.
  await tap(host,'statsToggle')
  await host.waitForFunction(()=>typeof deliverHistory==='function')
  assert.deepEqual(await host.evaluate(()=>{
    const total=()=>document.querySelector('.duoTotal').textContent.split(' MMR')[0]
    const before=total()
    deliverHistory()
    return [before,total()]
  }),['1000','1020'],'The late secondary-seat history updates the open ledger without waiting for a heartbeat')
  for(const p of [host,good])await p.evaluate(()=>{
    const room=document.querySelector('#room'),status=document.querySelector('#network')
    globalThis.pongPaints=[]
    globalThis.watchLobbyPong=deliver=>{
      const observer=new MutationObserver(()=>{})
      observer.observe(room,{attributes:true,childList:true,subtree:true,characterData:true})
      deliver()
      const writes=observer.takeRecords()
      observer.disconnect()
      pongPaints.push({other:writes.filter(change=>change.target!==status&&!status.contains(change.target)).length,
        total:writes.length,label:status.textContent})
    }
  })
  for(const [p,source] of [[host,'Max'],[good,'Host']]){
    await p.waitForFunction(()=>pongPaints.length>=3)
    const paints=await p.evaluate(()=>{delete globalThis.watchLobbyPong;return pongPaints})
    console.log(source+' lobby ping writes:',JSON.stringify(paints))
    for(const paint of paints){
      assert.match(paint.label,new RegExp(source+' [0-9]+ ms'))
      assert.equal(paint.other,0,'A ping may not rebuild records, crew, rules or driver cards')
      assert(paint.total<=1,'Only a changed latency label needs a write')
    }
  }
  await tap(host,'statsToggle')
  await Promise.all([good,quiet].map(p=>tap(p,'readyRace')))
  await host.locator('#readyState').filter({hasText:'2/2'}).waitFor()
  await tap(host,'readyRace')
  await Promise.all([host,good,quiet].map(p=>p.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.arcade&&r.drivers===3&&r.networkPath==='bridge'&&document.querySelector('#count').hidden
  })))
  console.log('Three drivers connected to the local Worker.')
  await host.waitForFunction(()=>document.querySelector('#ridePing[data-target="max"] b')?.textContent.endsWith(' ms'))
  const closes=worker.stats.closed
  const before=await host.evaluate(()=>{
    quietSeatProbe.hold=true
    return {healthy:quietSeatProbe.healthy,seconds:highwayReport().rideTime}
  })
  const badge=host.locator('#ridePing')
  await badge.filter({hasText:'1 quiet'}).waitFor()
  const middle=await host.evaluate(()=>{
    const r=highwayReport(),b=document.querySelector('#ridePing')
    return {healthy:quietSeatProbe.healthy,held:quietSeatProbe.held,seconds:r.rideTime,drivers:r.drivers,
      phase:r.phase,paused:r.ghostPause,ping:b.querySelector('b').textContent,label:b.querySelector('small').textContent}
  })
  assert(middle.held>0&&middle.healthy>before.healthy&&middle.seconds>before.seconds)
  assert.equal(middle.drivers,3)
  assert.equal(middle.phase,'drive')
  assert.equal(middle.paused,false)
  assert.match(middle.ping,/ ms$/)
  assert.equal(await good.evaluate(()=>highwayReport().phase),'drive')
  assert.equal(await quiet.evaluate(()=>highwayReport().phase),'drive')
  await host.evaluate(()=>quietSeatProbe.hold=false)
  await host.waitForFunction(()=>document.querySelector('#ridePing[data-target="max"] small')?.textContent==='Max')
  assert.equal(worker.stats.closed,closes,'the indication must not close any channel')
  assert.deepEqual(issues,[])
  console.log(JSON.stringify({before,middle,recovered:true,closes:0,issues}))
}finally{
  await browser?.close()
  await server?.close()
  await rm(out,{recursive:true,force:true})
}
