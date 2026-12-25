import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Exercise the actual directory presenter, independent of GPU, audio and
// external signalling. Fake DOM operations make churn deterministic.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)))
function fixture(){
  const counts={created:0,replaced:0,inserted:0,scrolled:0,removed:0,painted:0}
  const host={children:[],replaceChildren(...nodes){
    counts.replaced++
    for(const node of this.children)node.parent=null
    this.children=nodes;for(const node of nodes)node.parent=this
  },insertBefore(node,before){
    counts.inserted++
    const old=this.children.indexOf(node)
    if(old>=0)this.children.splice(old,1)
    const index=before?this.children.indexOf(before):this.children.length
    this.children.splice(index,0,node);node.parent=this
  }}
  const noop=()=>{}
  const env={nearbyCards:new Map(),discovery:{close:noop},peer:null,invited:null,host:true,open:null,
    world:()=>true,nearbyStatus:noop,profile:row=>row,matchRules:row=>row,openCard:()=>false,
    mountainMode:()=>false,worldName:()=> 'Highway',driveLabel:()=> 'Sport',driveOptions:()=>['sport'],
    get:id=>id==='nearbyRooms'?host:{hidden:true},room:{querySelector:()=>null},
    document:{createElement(){
      counts.created++
      const parts={b:{textContent:'Join ›'}}
      const node={classList:{toggle:noop},querySelector:id=>parts[id],
        scrollIntoView:()=>counts.scrolled++,click(){this.onclick?.()},
        remove(){counts.removed++;const i=host.children.indexOf(this);if(i>=0)host.children.splice(i,1);this.parent=null}}
      return node
    }},showDriver(node,who,description){counts.painted++;node.nick=who.nick;node.description=description},
    paintOf:who=>who.paint??0,unlock:noop,update:noop,me:()=>({nick:'Guest'}),
    search:()=>{env.searches++},searches:0,clearInvite:()=>{env.invited=null},waitForLan:noop
  }
  const actions=runInNewContext(section('function stopSearch(){','function teardown(){')+'\n'+
    section('function presentRooms(list){','function search(){')+'\n;({presentRooms,stopSearch})',env)
  const room=(key,nick,join=()=>false)=>({key,info:{driver:{nick,hero:0},rules:{length:1000,physics:'sport'}},join})
  return {env,counts,host,room,...actions}
}

test('incoming previews never recreate existing room cards or repeatedly scroll a choosing driver',()=>{
  const f=fixture(),all=[]
  for(let i=0;i<12;i++){
    all.push(f.room({},'Room '+i))
    f.presentRooms(all)
  }
  assert.equal(f.counts.created,12,'only one button per connection')
  assert.equal(f.counts.scrolled,1,'scroll only as the first room appears')
  const selected=f.host.children[9],before={...f.counts}
  f.presentRooms(all)
  assert.equal(f.host.children[9],selected,'the selected node must remain attached')
  assert.deepEqual(f.counts,before,'an unchanged directory does not write or move any cards')
  let old=0,current=0
  all[9]=f.room(all[9].key,'Renamed room',()=>{old++;return false})
  f.presentRooms(all)
  assert.equal(f.host.children[9],selected)
  assert.equal(selected.nick,'Renamed room')
  all[9]=f.room(all[9].key,'Renamed room',()=>{current++;return true})
  f.presentRooms(all)
  selected.click()
  assert.equal(old,0);assert.equal(current,1,'the preserved card joins only the latest offer')
})

test('removing/reopening a slot retires its old button; an unchanged invited card still auto-joins',()=>{
  const f=fixture(),a=f.room({},'Alpha'),b=f.room({},'Beta');let joins=0
  f.presentRooms([a,b]);const retired=f.host.children[0],remaining=f.host.children[1]
  f.presentRooms([b])
  assert.equal(f.host.children[0],remaining)
  assert.equal(retired.parent,null)
  retired.click();assert.equal(f.env.searches,0,'a detached card cannot initiate another search')
  const next=f.room({},'Alpha',()=>{joins++;return true});next.info.invite='friend'
  f.presentRooms([b,next]);assert.notEqual(f.host.children[1],retired)
  f.env.invited={token:'friend',ticket:'ticket'}
  f.presentRooms([b,next]);assert.equal(joins,1,'invite targeting remains live even without a visual change')
  f.stopSearch();assert.equal(f.host.children.length,0)
})
