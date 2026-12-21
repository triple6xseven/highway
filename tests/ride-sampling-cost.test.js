import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {installRideLog} from '../src/ride-log.js'
import {columns,endpoint,spikeColumns,summaryColumns,version} from '../diagnostics/format.js'

test('extended draws do not collect unused clipboard-only histories; v8 remains identical',async t=>{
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
  stub('localStorage',{getItem:()=> '1'})
  stub('addEventListener',()=>{})
  stub('__RIDE_BUILD__','abcd1234');stub('innerWidth',800);stub('innerHeight',450)
  stub('devicePixelRatio',1);stub('matchMedia',()=>({matches:false}))
  stub('crypto',{getRandomValues:array=>array.fill(27)})
  stub('navigator',{onLine:true,clipboard:{writeText:async text=>clipboard.push(text)}})
  stub('fetch',async(url,{body,method})=>{
    assert.equal(url,endpoint);assert.equal(method,'POST')
    requests.push(body)
    return {ok:true,async json(){return {stored:true,serial:8}}}
  })
  let now,revision,detailedReads,watches,fullCompact
  t.mock.method(performance,'now',()=>now)
  const game={city:true,player:{s:200,x:10,heading:.1,v:18},match:null,handling:'sport'}
  const tiles={liveBytes:16384,spareBytes:2048,uploadedBytes:0,staticBytes:32768}
  const settings={quickMode:'solo',graphics:{target:'auto'}}
  function makeReport(){
    return {adaptation:{revision,reason:'profile',fps:55},loadLevel:1,relief:2,targetFps:30,resolution:[800,450],
      cityStream:{...tiles},drawDistance:{valley:150,road:70,city:100},aa:'fxaa',renderScale:.7}
  }
  const world={
    renderer:{getContext:()=>({}),info:{render:{calls:8,triangles:220}}},
    target:30,load:1,passBuilt:0,
    get cityBuffers(){watches.tiles++;return tiles},
    get adaptationVersion(){watches.revision++;return revision},
    report(){watches.reports++;return makeReport()}
  }
  const read=(now,detail)=>{
    if(detail)detailedReads++
    const state=['drive','Helios Plaza']
    if(fullCompact)while(state.length<25)state.push(null)
    return {state,details:[0,'chase',0,null,'eco'],
      transport:{sent:0,skipped:0},audio:{underruns:0},
      extra:{g:game,report:makeReport(),settings,area:()=>'Helios Plaza',slide:()=>false}}
  }
  const frame=installRideLog(el('rideLogToggle'),el('rideLogCopy'),el('rideLogStatus'),read,()=>{})
  async function capture(extended,withOrbit=false){
    now=1000;revision=1;detailedReads=0;watches={tiles:0,revision:0,reports:0}
    fullCompact=withOrbit&&!extended
    tiles.uploadedBytes=0
    el(extended?'serverRecord':'rideLogToggle').onclick()
    for(let i=1,stamp=1000;i<=120;i++){
      if(withOrbit&&i===60){
        now=stamp+3
        frame.orbit?.(true)
        stamp+=5000
        now=stamp
        frame.orbit?.(false)
      }
      stamp+=i===40?68:withOrbit&&i===80?94:16
      if(i===60)revision=2
      tiles.uploadedBytes+=128
      now=stamp+.25
      const timing=withOrbit?frame.timing:null
      timing?.begin(stamp)
      frame(stamp)
      frame(stamp,1,1.5,game,world,2)
      now=stamp+2
      frame.hud(stamp,.5,world,1.5,game)
      timing?.end(1)
    }
    if(extended){
      el('serverRecord').onclick()
      await el('serverRideDetail').onclick()
      await el('serverRecord').onclick()
    }else await el('rideLogCopy').onclick()
    return {...watches,detailedReads}
  }
  const before=await capture(false),extended=await capture(true)
  const [meta,rows,spikes]=requests[0].split('\n').map(JSON.parse)
  const col=(row,key)=>row[columns.indexOf(key)]
  const sum=key=>meta[3][summaryColumns.indexOf(key)]
  assert.equal(meta[0],version)
  assert.equal(requests.length,1)
  assert.equal(rows.reduce((n,row)=>n+col(row,'rendered'),0),120)
  assert.equal(sum('draws'),119)
  assert.equal(sum('peakGapMs'),68)
  assert.equal(spikes[0][spikeColumns.indexOf('gap10')],680)
  assert.equal(col(rows[0],'tilesKiB'),18)
  assert(rows.some(row=>col(row,'uploadedKiB')>0),'Wire tile counters still come from the normal window samples')
  const compact=JSON.parse(clipboard[0].split('\n')[1])
  assert.equal(compact.driving.settings.length,2,'Compact recording retains its quality-change history')
  assert.equal(compact.driving.cityTilesKiB.uploaded,15,'Compact recording retains its tile upload totals')
  const hash=createHash('sha256').update(requests[0]).update('\n').update(clipboard[0]).digest('hex')
  assert.equal(hash,'27bfb532c049fba167bbd44fed4257b85bbcb06788304d12713f0ff279446d87',
    'Fixed-time raw v8 and compact clipboard bytes from baseline f227c677')
  t.diagnostic(JSON.stringify({compact:before,extended}))
  assert.deepEqual(before,{tiles:120,revision:120,reports:2,detailedReads:0})
  assert.deepEqual(extended,{tiles:0,revision:0,reports:0,detailedReads:3},
    'Only the requested window snapshots should read coarse renderer state in extended mode')

  await capture(false,true)
  const compactOrbit=JSON.parse(clipboard[2].split('\n')[1])
  assert.equal(compactOrbit.peakFrameMs,94,'A 5 s Orbit interval was not a City callback gap')
  assert.equal(compactOrbit.driving.all.peak,94,'The compact City draw clock kept the real hitch')
  assert.equal(compactOrbit.driving.all.intervals,118,'There is no City draw interval across Orbit')
  assert(compactOrbit.recent.every(row=>row[compactOrbit.columns.split(',').indexOf('windowMs')]<2100))

  await capture(true,true)
  const [orbitMeta,orbitRows,orbitSpikes]=requests[1].split('\n').map(JSON.parse)
  const localOrbit=JSON.parse(clipboard[3].split('\n').slice(1).join('\n'))
  assert.equal(orbitMeta[0],version)
  assert.equal(orbitMeta[3][summaryColumns.indexOf('draws')],118)
  assert.deepEqual(orbitSpikes.map(row=>row[spikeColumns.indexOf('gap10')]).sort((a,b)=>a-b),[680,940],
    'Keep the genuine hitches before and after the handoff')
  assert.equal(Math.max(...orbitRows.map(row=>col(row,'callbackMax'))),94)
  assert(orbitRows.every(row=>col(row,'windowMs')<=1100),'No City sampling window covers the Orbit hold')
  const uncovered=orbitRows.some((row,i)=>i&&col(row,'ms')-col(row,'windowMs')-col(orbitRows[i-1],'ms')>=4900)
  assert(uncovered,'No fields were added to v8: the elapsed hold is simply outside observed windows')
  assert.deepEqual(localOrbit.spans.map(span=>span.drawGapMs),[94,68],'The copied stage report also keeps genuine hitches only')
})

test('real scene switch invokes the recorder exactly at the Orbit boundary',()=>{
  const text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const start='function screenChange(next){'
  const slice=text.slice(text.indexOf(start),text.indexOf('  localRidePreparation.cancel()',text.indexOf(start)))
  assert.match(slice,/if\(phase!==next&&\(phase==='orbit'\|\|next==='orbit'\)\)recordRide\.orbit\(next==='orbit'\)/)
})
