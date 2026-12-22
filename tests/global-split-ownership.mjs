// Two independently connected browser profiles, the production Global
// transport, Worker handlers and real City/CoDrive/PassengerLink sessions.
// Scene drawing/menus are exercised separately by split-lan-handoff.mjs.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {localRelay} from './local-relay.js'
const root=fileURLToPath(new URL('../',import.meta.url)),relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  cacheDir:resolve(root,'.local/split-ownership-vite'),optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  const {upgrade,stats}=await localRelay(),errors=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  async function profile(host){
    const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage()
    p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',r=>{
      const u=r.request().url()
      if(u===origin+'/')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Highway split room</title>'})
      return new URL(u).origin===origin?r.continue():r.abort('blockedbyclient')
    })
    await p.routeWebSocket(/^ws[s]?:\/\//,ws=>ws.url().startsWith(relay)?upgrade(ws):ws.close())
    await p.goto(origin+'/')
    await p.evaluate(async host=>{
      const [{LanLink},{City},{CityMatch},{PassengerLink},{CoDrive}]=await Promise.all(
        ['/src/lan.js','/src/city/drive.js','/src/city/session.js','/src/passenger-link.js','/src/co-drive.js'].map(u=>import(u)))
      const s=window.ride={},noop=()=>{},rules={length:-5,physics:'sport'}
      const name=host?'Hall':'Vale',other=host?'Vale':'Hall'
      const game=s.game=new City(861,0,'sport')
      const link=s.link=new LanLink({world:true,group:'SEATHANDOFFQA',ready:()=>{s.ready=true},
        rooms:cards=>{s.card=cards.find(c=>c.info.driver.nick===other)},
        preview:()=>({driver:{nick:name},rules,rideId:861,openRide:1}),
        request:noop,onClose:reason=>{s.closed=reason},
        onOpen(){
          const m=game.match=new CityMatch(861,rules,host,{nick:other},0,link,new Map(),true)
          m.passenger=new PassengerLink(m,()=>game,{driver:noop,second:noop})
        },
        onMessage(msg,from){game.match?.receiveCity(msg,from??0,game)}
      })
      s.split=nick=>{s.pair=new CoDrive(game,'city',[{nick:name,variant:0},{nick,variant:31}],{handling:'sport',weather:'clear',analog:{}})}
      s.leave=()=>{s.pair.disconnect();s.pair=null}
      let time=1000
      s.send=()=>{time+=250;game.time=time/1000;game.match.update(game,1/120,time);s.pair?.sync(time)}
      s.report=()=>{s.pair?.sync(performance.now());return {riders:(game.localRiders??game.match.drivers).map(d=>d.friend.nick),
        remote:game.secondGuest?.friend.nick??null,pitch:game.secondGuest?.previous.car.tumblePitch??null,path:link.path,closed:!!s.closed}}
      await link.start(host)
    },host)
    await p.waitForFunction(()=>ride.ready);return p
  }
  const guest=await profile(false),host=await profile(true)
  await guest.waitForFunction(()=>!!ride.card)
  await guest.evaluate(()=>ride.card.join({nick:'Vale'}))
  for(const p of [host,guest])await p.waitForFunction(()=>!!ride.game.match)
  await host.evaluate(()=>ride.split('Hall P2'));await guest.evaluate(()=>ride.split('Vale P2'))
  await Promise.all([host,guest].map(p=>p.evaluate(()=>ride.send())))
  await Promise.all([[host,'Vale P2'],[guest,'Hall P2']].map(([p,n])=>p.waitForFunction(n=>ride.report().remote===n,n)))
  const read=p=>p.evaluate(()=>ride.report())
  const before=await read(host)
  assert.deepEqual(before.riders,['Hall P2','Vale','Vale P2'])
  await host.evaluate(()=>{ride.leave();ride.send()})
  await guest.waitForFunction(()=>ride.report().remote===null)
  const after=await read(host)
  assert.deepEqual(after.riders,['Vale','Vale P2'])
  assert.deepEqual((await read(guest)).riders,['Vale P2','Hall'])
  // Swap the real guest between outbound samples. The previous driver is
  // not entitled to keep the new occupant's identity, artwork or body pose.
  await guest.evaluate(()=>{ride.leave();ride.split('Second');ride.pair.games[1].player.tumblePitch=.85;ride.send()})
  await host.waitForFunction(()=>ride.report().remote==='Second')
  const replaced=await read(host)
  assert.deepEqual(replaced.riders,['Vale','Second']);assert.equal(replaced.pitch,.85)
  assert.equal(replaced.path,'bridge');assert(!replaced.closed)
  assert.deepEqual(errors,[]);assert(stats.accepted>=2&&stats.frames>0)
  console.log(JSON.stringify({before,after,replaced,relay:stats}))
}finally{await browser?.close();await server.close()}
