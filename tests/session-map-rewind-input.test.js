import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {DriveRewind} from '../src/drive-rewind.js'
import {setAway} from '../src/online-pause.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
function section(from,to){
  const first=main.indexOf(from),last=main.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Shipping handler changed: '+from)
  return main.slice(first,last)
}

// Run the actual keyboard router, map parking callback, local rewind and
// Away transitions. The map shell delegates input parking as the real map does.
const make=runInNewContext(`()=>{
  const callbacks=new Map(),transitions=[]
  const window={addEventListener:(type,fn)=>callbacks.set(type,fn)}
  const keys={code:c=>c},standings={visible:false},lobbyProfile={visible:false},
    meet={studio:false},hangar={visible:false},replay={active:false}
  const playing=()=>true,phase='drive',countdown=0
  const race={city:true,player:{alive:true,x:0,s:0},match:{id:123,city:true}}
  const cityMap={visible:false,
    open(){parkCity();this.visible=true},
    close(){this.visible=false;parkCity()}
  }
  const rewind=new DriveRewind()
  for(let i=0;i<80;i++){race.player.s=i;rewind.record(race)}
  const room={setPaused:value=>setAway(race.match,race,value,packet=>transitions.push(packet.away),performance.now())}
  const clock={reset(){}},radio={chord(){}},localFlightPose={clear(){}}
  const idle=()=>{},clearHorn=idle,setRear=idle,showAssist=idle,notify=idle,text=idle,idleDrive=idle,
    drivingPad=()=>null,input={clear(){},restart(){}},el=()=>({classList:{add(){},remove(){}}})
  const rewindTag={}
  let rewindKey=false,rewindTap=false,rewindConsumed=false,rewindFinger=false
  let lastLanding=0,lastHits=0,dirtyFrame=false
  const clearRewind=()=>{rewindFinger=false}
  const keyActions={KeyM:8},driveAction=index=>{if(index===8)cityMap.open()}
  ${section('function parkCity(', 'function openCrew(')}
  ${section('function finishRewind(', 'const keyActions=')}
  ${section("window.addEventListener('keydown',e=>{\n  if(e.repeat", "window.addEventListener('blur',")}
  return {transitions,rewind,cityMap,race,tick:()=>scrub(1/60),key:(code,repeat=false)=>{
    callbacks.get('keydown')({code,repeat,target:{matches:()=>false},preventDefault(){}})
  }}
}`,{performance,DriveRewind,setAway})

test('held keyboard Rewind cannot re-enter Ghost when closing the City map',()=>{
  const g=make()
  g.key('KeyQ')
  assert(g.tick())
  g.key('KeyM')
  assert(g.cityMap.visible)
  assert.equal(g.rewind.active,false,'parking ends the old rewind before any map action')
  assert.equal(g.tick(),false)
  assert.equal(g.rewind.active,false)
  g.key('Escape')
  assert.equal(g.cityMap.visible,false)
  g.key('KeyQ',true) // The browser repeats the old physical hold, not a new press.
  assert.equal(g.tick(),false,'the map retired the old driving command')
  assert(g.rewind.seconds>0&&g.rewind.seconds<.05)
  assert.equal(g.race.warps,1,'no extra interpolation cut after closing the map')
  assert.deepEqual(Array.from(g.transitions),[true,false])
  g.key('KeyQ') // A genuinely new press still works.
  assert(g.tick())
  assert.deepEqual(Array.from(g.transitions),[true,false,true])
})

test('queued keyboard Rewind cannot outlive an open and close between frames',()=>{
  const g=make()
  g.key('KeyQ')
  g.key('KeyM')
  g.key('Escape')
  assert.equal(g.cityMap.visible,false)
  assert.equal(g.tick(),false,'a queued tap from before the map must not reach drive')
  assert.equal(g.rewind.seconds,0)
  assert.deepEqual(Array.from(g.transitions),[])
})
