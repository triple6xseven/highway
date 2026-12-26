import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {cityStandaloneDescents,cityDescentBlock} from '../src/city/descent-entry.js'
import {orbitGate} from '../src/city/orbit-gate.js'
import {cathedralGate} from '../src/city/cathedral-gate.js'
import {climbByIndex} from '../src/city/climbs.js'
const basslineGate=climbByIndex(16)

const source=readFileSync(new URL('../src/city/map.js',import.meta.url),'utf8')
const first=source.indexOf("  const passList=get('passList')"),last=source.indexOf('  directions.onclick=',first)
assert(first>=0&&last>first,'Find production City pass controls')

// Run the actual map's selection/launch handlers; only its DOM and entry
// effects are substituted. Pose/route/restore assertions live separately.
const setup=runInNewContext(`(city)=>{
  const panel={open:true},nodes=new Map(),launched=[],closed=[]
  const localGate={id:'ridge2',pose:3,index:2,number:'03',name:'Foxfire Steps',ink:0xffffff}
  const passEntries=[localGate,orbitGate,cathedralGate,basslineGate],exploration={passes:new Set([localGate.id]),routes:17},book={found:new Set()}
  let chosen=null,soloPage=false,soloChosen=cityStandaloneDescents[0],passPage=true,passCount=0,guide=''
  const node=()=>({children:[],dataset:{},style:{setProperty(){}},attrs:{},classList:{toggle(){}},
    setAttribute(k,v){this.attrs[k]=v},append(n){this.children.push(n)},
    querySelector(){return null},get lastElementChild(){return this.span??={}}})
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,node())
    return nodes.get(id)
  }
  const header={nextElementSibling:{}}
  get('passAside').querySelector=()=>header
  const document={createElement:()=>node()},game=()=>city,move=()=>{},districtName=()=> 'District'
  const skies=Array.from({length:17},()=>[0,0,0,'Cloudy'])
  const text=(n,t)=>n.textContent=t,setHidden=(n,v)=>n.hidden=v
  const orbitBlock=()=>cityDescentBlock(city,orbitGate.name),standaloneBlock=route=>cityDescentBlock(city,route.name)
  const startStandaloneDescent=i=>{launched.push(['solo',i]);return true}
  const startOrbitalDescent=()=>{launched.push(['orbital']);return true}
  const startPass=(route,side)=>{launched.push([route.id,side]);return true}
  const streetDescent=g=>g===orbitGate||g===cathedralGate
  const teleportOrbit=()=>true,teleportCathedral=()=>{launched.push(['cathedralTeleport']);return true},notify=()=>{},standings={open(){}}
  const clearGuide=()=>{guide=''},close=()=>{panel.open=false;closed.push(true)}
  ${source.slice(first,last)}
  chooseGate(localGate)
  return {get,city,panel,header,launched,closed,updateStandalonePass,localGate,exploration}
}`,{cityStandaloneDescents,cityDescentBlock,orbitGate,cathedralGate,basslineGate})

test('the real City Passes scope exposes standalone starts without touching native rows or pins',()=>{
  const gui=setup({city:true,player:{}})
  const {get,header}=gui
  const scope=get('soloDescentScope'),list=get('soloDescentList')
  assert.equal(get('passPins').children.length,4)
  assert.equal(get('passList').children.length,4)
  scope.onclick()
  assert.equal(scope.attrs['aria-pressed'],'true')
  assert.equal(get('passPins').hidden,true)
  assert.equal(get('passList').hidden,true)
  assert.equal(list.hidden,false)
  assert.deepEqual(Array.from(list.children,r=>r.dataset.pass),cityStandaloneDescents.map(r=>r.id))
  assert.equal(header.textContent,'Sunline FM')
  assert.equal(get('passGuide').hidden,true)
  assert.equal(get('passOrbitTeleport').hidden,true)
  assert.equal(get('passStandings').hidden,true)
  list.children[2].onclick()
  assert.equal(header.textContent,'Black Sun')
  assert.equal(list.children[0].attrs['aria-pressed'],'false')
  assert.equal(list.children[2].attrs['aria-pressed'],'true')
  scope.onclick()
  assert.equal(get('passPins').hidden,false)
  assert.equal(get('passGuide').hidden,false)
  assert.equal(header.nextElementSibling.textContent,'1 / 17')
  scope.onclick()
  assert.equal(header.textContent,'Black Sun','Changing scopes remembers the previously chosen standalone track')
  get('passSummit').onclick()
  assert.deepEqual(Array.from(gui.launched,row=>Array.from(row)),[['solo',13]])
  assert.equal(gui.panel.open,false)
  assert.equal(gui.closed.length,1)
})

test('a late room join or active challenge refuses a previously enabled standalone launch',()=>{
  const gui=setup({city:true,player:{}}),{get,city}=gui
  get('soloDescentScope').onclick()
  const start=get('passSummit')
  assert.equal(start.disabled,false)
  city.openLAN={}
  start.onclick() // Between the last visible update and the actual press.
  assert.equal(gui.launched.length,0)
  assert.equal(gui.panel.open,true)
  gui.updateStandalonePass()
  assert.equal(start.disabled,true)
  assert.match(get('orbitEntryHint').textContent,/Switch to Solo/)
  delete city.openLAN
  city.daily={status:'running'}
  gui.updateStandalonePass()
  assert.equal(start.disabled,true)
  assert.match(get('orbitEntryHint').textContent,/Finish the current activity/)
})

test('Cathedral has an always-visible landmark and separate direct start and teleport actions',()=>{
  let gui=setup({city:true,player:{}})
  const select=()=>gui.get('passList').children[2].onclick()
  select()
  assert.match(gui.header.textContent,/Night Basilica.*East avenue/)
  assert.equal(gui.get('passList').children[2].lastElementChild.textContent,'Eclipse Cathedral')
  assert.equal(gui.get('passPins').children[2].hidden,false)
  assert.equal(gui.get('passStandings').hidden,true)
  assert.equal(gui.get('passGuide').disabled,false)
  assert.match(gui.get('passGuide').title,/golden eclipse/)
  gui.get('passSummit').onclick()
  assert.deepEqual(Array.from(gui.launched,row=>Array.from(row)),[['solo',15]])
  gui=setup({city:true,player:{}})
  select()
  gui.get('passOrbitTeleport').onclick()
  assert.deepEqual(Array.from(gui.launched,row=>Array.from(row)),[['cathedralTeleport']])
  gui=setup({city:true,player:{}})
  select()
  gui.city.openLAN={}
  gui.get('passSummit').onclick();gui.get('passOrbitTeleport').onclick()
  assert.equal(gui.panel.open,true)
  assert.equal(gui.launched.length,0)
})

test('Bassline uses the real City guide/summit after discovery, while the separate Solo practice stays available',()=>{
  let gui=setup({city:true,player:{}})
  const select=()=>gui.get('passList').children[3].onclick()
  select()
  assert.match(gui.header.textContent,/Signal East.*equalizer/)
  assert.equal(gui.get('passList').children[3].lastElementChild.textContent,'Hidden pass')
  assert.equal(gui.get('passPins').children[3].hidden,true)
  assert.equal(gui.get('passSummit').hidden,true)
  assert.equal(gui.get('passOrbitTeleport').hidden,true)
  assert.equal(gui.get('passStandings').hidden,true)
  assert.equal(gui.get('passGuide').disabled,true)
  gui.get('passSummit').onclick()
  assert.equal(gui.launched.length,0)
  gui.exploration.passes.add('ridge16')
  select()
  assert.equal(gui.get('passList').children[3].lastElementChild.textContent,'Bassline Highway')
  assert.equal(gui.get('passPins').children[3].hidden,false)
  assert.equal(gui.get('passStandings').hidden,false)
  assert.equal(gui.get('passGuide').disabled,false)
  assert.match(gui.get('passGuide').title,/Follow public streets/)
  assert.equal(gui.get('passOrbitTeleport').hidden,true)
  gui.get('passOrbitTeleport').onclick()
  assert.equal(gui.launched.length,0)
  gui.get('passSummit').onclick()
  assert.deepEqual(Array.from(gui.launched,row=>Array.from(row)),[['ridge16',1]])

  gui=setup({city:true,player:{}})
  gui.get('soloDescentScope').onclick()
  gui.get('soloDescentList').children.at(-1).onclick()
  assert.equal(gui.header.textContent,'Bassline Highway')
  assert.equal(gui.get('passStandings').hidden,true)
  gui.get('passSummit').onclick()
  assert.deepEqual(Array.from(gui.launched,row=>Array.from(row)),[['solo',16]])
})
