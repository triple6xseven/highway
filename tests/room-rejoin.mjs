import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/room-rejoin')
// Opt in to a City street outage/recovery run instead of the default Highway rejoin exercise.
const fleetPromotion=process.argv.includes('--fleet-promotion')
const citySoak=process.argv.includes('--city-rejoin-soak')
const cityGap=citySoak||process.argv.includes('--city-receive-gap')
const receiveGap=cityGap||process.argv.includes('--receive-gap')
const relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'room-preparation-test-clock',
  transform(code,id){
    if(fleetPromotion&&id.endsWith('/src/online.js')){
      // Earlier builds omit the profile's fleet size. Exercise that real
      // mixed-version exchange without changing any admission/roster logic.
      const point='fleet:models.length'
      assert(code.includes(point))
      return code.replace(point,'fleet:globalThis.olderRoomFleet?undefined:models.length')
    }
    if(receiveGap&&id.endsWith('/src/online.js')){
      // Hold decoded application deliveries on one test client only. The
      // socket, production heartbeat and room timer run normally.
      const point='if(link===peer)receive(message,seat)'
      assert(code.includes(point),'Application receive hook must match the shipping route')
      return code.replace(point,`if(link===peer){
        if(globalThis.holdRoomRx){
          if(message.type==='state'||message.type==='cityPose')globalThis.heldRoomPoses++;
          return
        }
        const previous=match?.previous?.seq;
        receive(message,seat);
        if(globalThis.sampleRoomReturn){
          globalThis.sampleRoomReturn=false;
          globalThis.roomReturnGrace=(match?.localSafeUntil||0)-performance.now()
        }
        if(message.type==='cityPose'&&match?.previous?.seq===message.seq&&previous!==message.seq){
          const {x,z}=match.previous.car;
          globalThis.lastRoomCityPose={seq:message.seq,x,z};
          globalThis.seenRoomPoses=(globalThis.seenRoomPoses||0)+1
        }else if(message.type==='state')globalThis.seenRoomPoses=(globalThis.seenRoomPoses||0)+1
      }`)
    }
    if(!id.endsWith('/src/room-attempt.js'))return
    const point='const ready=step()'
    assert(code.includes(point),'Preparation test hook must match the shipping implementation')
    return code.replace(point,'const ready=!globalThis.holdTestRoom&&step()')
  }
}]})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {stats,upgrade}=await localRelay()
const errors=[]
let browser
try{await exercise()}
finally{await Promise.all([browser?.close(),server.close()])}
async function exercise(){
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader',
      '--disable-dev-shm-usage','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const tap=(p,id)=>p.locator('#'+id).tap()
  async function openRidePanel(p){
    await tap(p,'rideSocial')
    await p.locator('#rideSocial[aria-expanded="true"]').waitFor()
    await p.locator('#ridePanel').waitFor()
  }
  const phase=(p,name)=>p.waitForFunction(name=>highwayReport().phase===name,name)
  const report=p=>p.evaluate(()=>highwayReport())
  async function profile(name){
    const context=await browser.newContext({viewport:{width:720,height:360},hasTouch:true,serviceWorkers:'block'})
    const page=await context.newPage()
    // These profiles represent players on different devices. Chromium on
    // one CI computer otherwise blurs one when the other receives input;
    // the real game correctly interprets that as a player's ghost pause.
    const protocol=await context.newCDPSession(page)
    await protocol.send('Emulation.setFocusEmulationEnabled',{enabled:true})
    page.setDefaultTimeout(45000)
    page.on('pageerror',error=>errors.push(error.message))
    if(citySoak)page.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error|Context Lost/i.test(m.text()))errors.push(m.text())})
    const local=new URL(relay)
    const endpoint=new RegExp('^ws://'+local.hostname.replaceAll('.','\\.')+':'+local.port+'/v1/[a-f0-9]{32}/[a-z0-9]+$')
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
    await page.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
    await page.addInitScript(({name,fleetPromotion})=>{
      globalThis.olderRoomFleet=fleetPromotion&&name==='Older guest'
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,variant:fleetPromotion&&name==='Host A'?32:0,muted:true,
        quality:'eco',quickMode:'global',globalGroup:'ROOMQA',shareVisits:false,
        graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
      // Any WebRTC use is unexpected in Global mode and must not reach
      // any real ICE endpoints during the synthetic group exercise.
      globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must not open WebRTC')}}
    },{name,fleetPromotion})
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await tap(page,'online')
    await phase(page,'room')
    return page
  }
  const host=await profile('Host A')
  const roam=host.locator(cityGap?'#format button[data-len="-5"]':'#format button[data-len="-2"]')
  await tap(host,'ruleToggle')
  await roam.tap()
  if(fleetPromotion){
    await tap(host,'lanHost')
    const older=await profile('Older guest'),current=await profile('Current guest')
    const admit=async(page,extra)=>{
      await page.locator('#nearbyRooms button').filter({hasText:'Host A'}).tap()
      await tap(host,extra?'acceptGuest':'lanAccept')
      await page.locator('#matchActions').waitFor()
    }
    const format=length=>host.locator('#format button[data-len="'+length+'"]')
    const hint=host.locator('#ruleHint'),bad='Update the other game or choose an earlier car'
    const state=host.locator('#readyState')
    await admit(older,false)
    await admit(current,true)
    await state.filter({hasText:'0/2'}).waitFor()
    await tap(older,'disconnect')
    await state.filter({hasText:'0/1'}).waitFor()
    const select=async length=>{
      const button=format(length)
      await button.tap()
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      return (await hint.innerText()).includes(bad)
    }
    const observed=[]
    observed.push(await select(-4),await select(-3))
    // A real profile edit refreshes the current primary before the reverse
    // case; otherwise the original stale legacy value could mask that bug.
    await current.locator('#nick').fill('Current B')
    await host.locator('#opponent').filter({hasText:'Current B'}).waitFor()
    assert(!await select(-4),'A freshly received current profile supports the taxi')
    await select(-2)
    await admit(older,true)
    await state.filter({hasText:'0/2'}).waitFor()
    await tap(current,'disconnect')
    await state.filter({hasText:'0/1'}).waitFor()
    observed.push(await select(-4),await select(-3),await select(-2))
    assert.deepEqual(observed,[false,false,true,true,false],
      'Mountain compatibility follows the promoted partner in both directions; Free Roam stays available')
    assert.deepEqual(errors,[])
    console.log('Three profiles: after a primary departure and seat reuse both mountain modes follow the promoted fleet, not the departed one. Free Roam remains available.')
    return
  }
  // The straight-line pose check is about delivery, not dodging traffic.
  if(!cityGap){
    const traffic=host.locator('#traffic')
    if(await traffic.getAttribute('aria-pressed')==='true')await traffic.tap()
    assert.equal(await traffic.getAttribute('aria-pressed'),'false')
  }
  await tap(host,'startOpen')
  await phase(host,'drive')
  const solo=await report(host)
  if(cityGap)assert(solo.city&&!solo.city.pass&&solo.openLAN&&solo.drivers===1)
  await host.keyboard.down('w')
  try{await host.waitForFunction(city=>{
    const r=highwayReport()
    return city?Math.hypot(r.city.x-city.x,r.city.z-city.z)>20:r.metres>20
  },solo.city)}
  finally{await host.keyboard.up('w')}
  const before=await report(host)
  console.log('The host advanced before anyone joined.')

  const guest=await profile('Guest B')
  console.log('Two independent profiles are online in the test group.')
  const each=fn=>Promise.all([host,guest].map(fn))
  const card=()=>guest.locator('#nearbyRooms button').filter({hasText:'Host A'})
  async function join(){
    await card().tap()
    await each(p=>p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().openLAN&&highwayReport().drivers===2))
    const [a,b]=await each(report)
    if(!cityGap)assert.ok(a.metres>=before.metres,'Host restarted its ride')
    else assert([a,b].every(r=>r.city&&!r.city.pass&&!r.trial&&!r.city.light&&!r.city.map),'Expected ordinary City streets')
    assert.ok(a.rideTime>=before.rideTime,'Host reset its ride clock')
    assert.equal(a.peer,'Guest B')
    assert.equal(b.peer,'Host A')
    assert.equal(a.networkPath,'bridge')
    assert.equal(b.networkPath,'bridge')
  }
  async function checkPoseDelivery(sender,receiver){
    // An admission snapshot can satisfy the roster or a lit car marker.
    // The receiver must see the *same* new absolute distance reached by
    // the sender, above both baselines, not merely a separate +8 m delta.
    const [a,b]=await Promise.all([report(sender),report(receiver)])
    assert(Number.isFinite(a.metres)&&Number.isFinite(b.remote),'Expected both admitted positions')
    assert(a.activeTraffic===0&&b.activeTraffic===0,'The motion check requires an empty road')
    assert([a,b].every(r=>r.phase==='drive'&&!r.ghostPause&&!r.lost),'Both players must be actively driving before measuring pose delivery')
    const target=Math.max(a.metres,b.remote)+12
    const witness=p=>p.evaluate(()=>{
      const r=highwayReport()
      return {phase:r.phase,visible:!document.hidden,focused:document.hasFocus(),lost:r.lost,away:r.ghostPause,
        bridge:r.networkPath,drivers:r.drivers,metres:r.metres,remote:r.remote,speed:r.speed,ticks:r.ticks,
        hits:r.hits,warps:r.warps,transport:r.transport,notice:document.querySelector('#notice')?.textContent}
    }).catch(()=>null)
    async function cross(p,field){
      const result=await p.waitForFunction(({field,target})=>{
        const r=highwayReport()
        if(r.phase!=='drive'||!r.openLAN||r.drivers!==2||r.networkPath!=='bridge'||r.lost)return 'ride interrupted'
        return r[field]>=target?'crossed':false
      },{field,target},{polling:100})
      try{assert.equal(await result.jsonValue(),'crossed',field+' did not reach the live pose')}
      finally{await result.dispose()}
    }
    await sender.keyboard.down('w')
    try{await Promise.all([cross(sender,'metres'),cross(receiver,'remote')])}
    catch(error){
      console.error('Live pose check:',JSON.stringify({from:b.peer,to:a.peer,target,
        initial:[a.metres,b.remote],current:await Promise.all([witness(sender),witness(receiver)]),relay:stats}))
      throw error
    }finally{await sender.keyboard.up('w')}
  }
  await join()
  if(receiveGap){
    await guest.waitForFunction(()=>globalThis.seenRoomPoses>0)
    const closedBeforeGap=stats.closed
    const start=await guest.evaluate(cityGap=>{
      if(cityGap){
        const notice=document.querySelector('#notice')
        globalThis.citySilenceWarnings=0
        globalThis.citySilenceObserver=new MutationObserver(()=>{
          if(notice.textContent==='Peer connection interrupted · Free roam continues')globalThis.citySilenceWarnings++
        })
        globalThis.citySilenceObserver.observe(notice,{childList:true,characterData:true,subtree:true})
      }
      globalThis.heldRoomPoses=0
      globalThis.holdRoomRx=true
      return {at:performance.now(),remote:highwayReport().remote,seen:globalThis.seenRoomPoses,cityPose:globalThis.lastRoomCityPose}
    },cityGap)
    await host.keyboard.down('w')
    try{
      // The watchdog samples every 3 s. 14 s spans its 10 s threshold
      // and a full tick, but stays well short of the hard 30 s disconnect.
      await guest.waitForFunction(at=>performance.now()-at>=14000,start.at,{polling:100})
      const stale=await guest.evaluate(()=>({game:highwayReport(),dropped:globalThis.heldRoomPoses,
        seen:globalThis.seenRoomPoses,cityPose:globalThis.lastRoomCityPose,quality:document.querySelector('#ridePing').dataset.quality,
        badge:document.querySelector('#ridePing').title}))
      assert(stale.dropped>0&&stale.seen===start.seen)
      assert.equal(stale.game.phase,'drive','A temporary receive gap parked the local driver')
      assert.equal(stale.game.ghostPause,false)
      assert.equal(stale.quality,'bad','The stale peer remains visible as a connection warning')
      if(cityGap){
        assert.equal(await guest.evaluate(()=>globalThis.citySilenceWarnings),1,'Open City should warn rather than interrupt the ride')
        assert.equal(stale.badge,'Connection interrupted','The bad badge must represent silence, not a slow ping')
        assert.deepEqual(stale.cityPose,start.cityPose,'No City pose should have been delivered during the outage')
      }else assert.equal(stale.game.remote,start.remote)
      const {city,metres}=stale.game
      await guest.keyboard.down('w')
      try{await guest.waitForFunction(({city,metres})=>{
        const r=highwayReport()
        return r.phase==='drive'&&!r.ghostPause&&(city?
          Math.hypot(r.city.x-city.x,r.city.z-city.z)>4:r.metres>metres+4)
      },{city,metres})}
      finally{await guest.keyboard.up('w')}
      await tap(guest,'pause')
      await phase(guest,'pause')
      await guest.evaluate(()=>{globalThis.sampleRoomReturn=true;globalThis.holdRoomRx=false})
      await guest.waitForFunction(({seen,remote,cityPose})=>{
        const latest=globalThis.lastRoomCityPose
        return globalThis.seenRoomPoses>seen&&(cityPose?
          latest.seq>cityPose.seq&&Math.hypot(latest.x-cityPose.x,latest.z-cityPose.z)>4:highwayReport().remote>remote+4)
      },start)
      if(cityGap)assert(await guest.evaluate(()=>globalThis.roomReturnGrace>0),'First returning delivery must arm City contact grace')
      assert((await report(guest)).ghostPause,'A returning peer must not resume a manual pause')
      await tap(guest,'resume')
      await phase(guest,'drive')
      console.log('A real 14 s receive gap left '+(cityGap?'City streets':'Free Roam')+' drivable; reconnect did not dismiss manual Pause.')
      if(cityGap){
        assert((await each(report)).every(r=>r.phase==='drive'&&r.city&&!r.city.pass&&r.openLAN&&r.drivers===2&&r.networkPath==='bridge'&&!r.lost&&!r.ghostPause))
        await guest.waitForFunction(()=>document.querySelector('#ridePing').title!=='Connection interrupted')
        assert.deepEqual(errors,[])
        assert(stats.closed===closedBeforeGap&&stats.frames>20,'The same test Worker sockets must carry recovery')
        console.log('Validated fresh City poses and contact grace on recovery.',JSON.stringify({dropped:stale.dropped,...stats}))
        if(citySoak){
          await host.keyboard.up('w')
          // Exercise a real leave/rejoin after the receive-gap recovery. Releasing
          // the guest seat must not restart the host's session or leave frozen
          // cars on either client. Local relay only; timings are diagnostics.
          const sample=async p=>p.evaluate(()=>{
            const r=highwayReport()
            return {phase:r.phase,drivers:r.drivers,peer:r.peer,seen:globalThis.seenRoomPoses||0,
              sent:r.transport.sent,skipped:r.transport.skipped,warps:r.warps,hits:r.hits,ticks:r.ticks,
              ride:r.rideTime,seq:globalThis.lastRoomCityPose?.seq,
              city:!!r.city,pass:!!r.city?.pass,x:r.city?.x,z:r.city?.z,
              resolution:r.resolution,fps:r.fps,frameP95:r.frameMs?.p95,simP95:r.simulationAndGameMs?.p95,
              submitP95:r.renderSubmissionMs?.p95,path:r.networkPath,away:r.ghostPause,lost:r.lost}
          })
          const recovered=await each(sample)
          await openRidePanel(guest);await tap(guest,'rideLeave');await phase(guest,'room')
          await host.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&r.city&&r.openLAN&&r.drivers===1})
          const solo=await sample(host)
          assert(solo.ticks>=recovered[0].ticks&&solo.ride>=recovered[0].ride)
          await tap(guest,'lanRefresh');await join()
          await each(p=>p.waitForFunction(()=>highwayReport().cityResident>0))
          const rejoined=await each(sample)
          // Both cars share one ordinary street, stay in the same document, and
          // continue to receive fresh absolute poses even after the seat is reused.
          await host.keyboard.down('w');await guest.keyboard.down('w')
          let tail
          try{
            await host.waitForTimeout(18000)
            tail=await each(sample)
          }finally{await Promise.all([host,guest].map(p=>p.keyboard.up('w')))}
          for(const [i,t] of tail.entries()){
            const prev=rejoined[i]
            assert(t.phase==='drive'&&t.city&&!t.pass&&t.drivers===2&&t.path==='bridge'&&!t.away&&!t.lost)
            assert(t.ticks>prev.ticks+30&&t.ride>prev.ride)
            assert(t.seen>prev.seen+2,'Peer poses stopped after seat reuse')
            assert.equal(t.warps,prev.warps)
            assert(Number.isFinite(t.x)&&Number.isFinite(t.z))
            assert.deepEqual(t.resolution,prev.resolution)
          }
          assert.deepEqual(errors,[])
          console.log('Open City recovered, left, rejoined, and drove on both profiles.',JSON.stringify({
            dropped:stale.dropped,recovered,solo,rejoined,tail,relay:stats,
            limits:'One shared software GPU and a loopback Worker, not physical phones, WAN, or real WebRTC.'}))
        }
        return
      }
    }finally{
      await host.keyboard.up('w')
      await guest.evaluate(()=>{globalThis.holdRoomRx=false;globalThis.citySilenceObserver?.disconnect()})
    }
  }
  await checkPoseDelivery(host,guest)
  await checkPoseDelivery(guest,host)
  console.log('The guest joined the host’s open ride and current positions propagated both ways.')
  // A fresh peer position may show/hide Catch up after a driver aims at
  // the ride menu. Hit-test both layouts within one frame, then restore
  // the real state before the touch or the next network/physics update.
  const targets=await guest.evaluate(()=>{
    const menu=document.querySelector('#rideSocial'),warp=document.querySelector('#warp')
    const hidden=warp.hidden
    const center=node=>{const r=node.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}
    const hit=point=>document.elementFromPoint(...point)?.closest('button')?.id
    try{
      warp.hidden=true
      const aim=center(menu),alone=hit(aim)
      warp.hidden=false
      return [alone,hit(aim),hit(center(warp))]
    }finally{warp.hidden=hidden}
  })
  assert.deepEqual(targets,['rideSocial','rideSocial','warp'],'Catch up must not steal a touch aimed at the ride menu')
  await openRidePanel(guest)
  await tap(guest,'rideLeave')
  await phase(guest,'room')
  await host.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().openLAN&&highwayReport().drivers===1)
  await join()
  await checkPoseDelivery(guest,host)
  await checkPoseDelivery(host,guest)
  console.log('The host kept the same open ride and the vacated seat accepted the same guest again.')

  await openRidePanel(host)
  await tap(host,'rideLobby')
  await each(p=>phase(p,'room'))
  console.log('Both drivers returned to the party lobby.')
  await host.evaluate(()=>window.holdTestRoom=true)
  await tap(guest,'readyRace')
  await host.locator('#readyRace:enabled').waitFor({state:'visible'})
  await tap(host,'readyRace')
  await host.locator('#readyRace').filter({hasText:'Syncing'}).waitFor({state:'visible'})
  console.log('Held the old room in preparation before disconnecting.')
  await tap(host,'disconnect')
  await each(p=>p.locator('#lanPanel').waitFor({state:'visible'}))
  await host.evaluate(()=>window.holdTestRoom=false)
  console.log('Both drivers are back in discovery.')
  assert((await each(report)).every(s=>s.phase==='room'&&!s.duel&&!s.openLAN),'An old prepare must not launch after leaving')

  await tap(host,'lanHost')
  // The guest was disconnected by the host rather than leaving itself.
  // The lobby keeps its disconnect message until the player taps Refresh.
  await tap(guest,'lanRefresh')
  await card().tap()
  await host.locator('#lanRequest').filter({hasText:'Guest B'}).waitFor({state:'visible'})
  await tap(host,'lanAccept')
  console.log('The host accepted the guest into a fresh room.')
  await each(p=>p.locator('#matchActions').waitFor({state:'visible'}))
  await tap(guest,'readyRace')
  await host.locator('#readyRace:enabled').waitFor({state:'visible'})
  await tap(host,'readyRace')
  await each(p=>p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().duel&&highwayReport().drivers===2))
  assert((await each(report)).every(s=>s.networkPath==='bridge'),'Fresh room must connect via local test Worker')
  assert.deepEqual(errors,[])
  assert(stats.accepted>=4&&stats.closed>=2&&stats.frames>20,'The exercise must hit the Worker, including connection closure')
  console.log('Two profiles left during preparation and successfully played in a new room.',JSON.stringify(stats))
}
