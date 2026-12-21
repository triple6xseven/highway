import test from 'node:test'
import assert from 'node:assert/strict'
import {installRideLog} from '../src/ride-log.js'
import {rideDevice,deviceCode,deviceLabel} from '../diagnostics/device.js'
import {devices,endpoint,summaryColumns} from '../diagnostics/format.js'
import inbox from '../diagnostics/worker.js'
import {summarizeRides} from '../scripts/ride-summary.mjs'
import {storage} from './ride-fixture.js'

const samples=[
  ['console',{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox) Edge/44.0',platform:'Win32'}],
  ['console',{userAgent:'Mozilla/5.0 (PlayStation 5) AppleWebKit/605.1.15'}],
  ['console',{userAgent:'Mozilla/5.0 (Nintendo Switch; WifiWebAuthApplet)'}],
  ['ios',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS like Mac OS X)'}],
  ['ios',{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:5}],
  ['ios',{userAgentData:{platform:'iOS'}}],
  ['android',{userAgent:'Mozilla/5.0 (Linux; Android)'}],
  ['android',{userAgentData:{platform:'Android'}}],
  ['pc',{userAgent:'Mozilla/5.0 (Windows NT 10.0)',maxTouchPoints:10}],
  ['pc',{platform:'MacIntel',maxTouchPoints:0}],
  ['pc',{userAgent:'Mozilla/5.0 (X11; Linux x86_64)'}],
  ['pc',{userAgent:'Mozilla/5.0 (X11; CrOS x86_64)'}],
  ['unknown',{userAgent:'Mozilla/5.0'}],['unknown',{}]
]
test('device hints are coarse and do not probe controllers, high-entropy hints, or touch on generic PCs',()=>{
  assert.deepEqual(devices.slice(0,3),['other','ios','android'],'never reinterpret stored values')
  for(const [family,hints] of samples){
    const nav={...hints,getGamepads(){assert.fail('gamepad is not a device family')}}
    nav.userAgentData={...hints.userAgentData,getHighEntropyValues(){assert.fail('no device fingerprint')}}
    assert.equal(rideDevice(nav),family)
    assert.equal(devices[deviceCode(family)],family)
  }
})

test('Help click/copy/send: private reader and both clipboard reports agree without submitting UA',async t=>{
  const nodes=new Map(),clipboard=[],requests=[]
  const create=()=>({hidden:false,style:{},textContent:'',addEventListener(){},setAttribute(){},
    append(...children){for(const node of children)nodes.set(node.id,node)},remove(){nodes.delete(this.id)}})
  const el=id=>{if(!nodes.has(id))nodes.set(id,{...create(),id});return nodes.get(id)}
  const stub=(key,value)=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):Reflect.deleteProperty(globalThis,key))
  }
  stub('document',{getElementById:el,createElement:create,addEventListener(){}})
  stub('localStorage',{getItem:()=>'1'});stub('addEventListener',()=>{})
  stub('__RIDE_BUILD__','abcd1234');stub('innerWidth',800);stub('innerHeight',450)
  stub('devicePixelRatio',1);stub('matchMedia',()=>({matches:false}))
  const nav={onLine:true,clipboard:{writeText:async text=>clipboard.push(text)}}
  stub('navigator',nav)
  const db=storage();t.after(db.close)
  stub('fetch',async(url,{body,headers,method})=>{
    requests.push(body)
    assert.equal(url,endpoint);assert.equal(method,'POST')
    return inbox.fetch(new Request(url,{method,headers:{...headers,Origin:'https://triple6xseven.github.io','Content-Length':String(body.length)},body}),{RIDES:db})
  })
  const read=()=>({state:[],details:[],audio:{},transport:{sent:0,skipped:0},
    extra:{g:{player:{}},settings:{graphics:{}},area:()=>'Highway',slide:()=>false}})
  installRideLog(el('rideLogToggle'),el('rideLogCopy'),el('rideLogStatus'),read,()=>{})
  const copyJson=()=>JSON.parse(clipboard.at(-1).split('\n').slice(1).join('\n'))
  // Simulate fresh recordings in the same tab. No request on start, stop,
  // or either Copy action. Exercise the original inbox, an in-memory D1
  // analogue and the actual reader; never contact the production endpoint.
  for(const [i,[family,hints]] of [samples[0],samples[4],samples[6],samples[8],samples[12]].entries()){
    delete nav.platform;delete nav.maxTouchPoints
    Object.assign(nav,hints,{userAgent:(hints.userAgent||'')+' PrivateUA_marker'})
    el('rideLogToggle').onclick();await el('rideLogCopy').onclick()
    assert.equal(copyJson().platform,family);assert(!clipboard.at(-1).includes('PrivateUA_marker'))
    el('serverRecord').onclick();el('serverRecord').onclick()
    assert(el('serverRideStatus').textContent.includes(deviceLabel(family)))
    await el('serverRideDetail').onclick()
    assert.equal(copyJson().platform,family);assert(!clipboard.at(-1).includes('PrivateUA_marker'))
    assert.equal(requests.length,i)
    await el('serverRecord').onclick()
    assert(el('serverRideStatus').textContent.includes('Log #'+(i+1)+' saved'))
    const rows=(await db.batch([db.prepare('SELECT * FROM rides WHERE seq=?').bind(i+1)]))[0]
    assert.equal(summarizeRides(JSON.stringify(rows))[0].platform,family)
    assert(!requests[i].includes('PrivateUA_marker'))
    if(i===0){
      const summary=JSON.parse(rows.results[0].summary)
      summary[summaryColumns.indexOf('platform')]=0
      assert.equal(summarizeRides(JSON.stringify({...rows.results[0],summary}))[0].platform,'other')
    }
  }
})
