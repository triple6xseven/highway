import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {City} from '../src/city/drive.js'
import {RelicHunt,relics} from '../src/city/relics.js'
import {cityPockets,localPocket} from '../src/city/pockets.js'
import {distance,size,wrap} from '../src/city/atlas.js'

const legacy='highway.reflex.r1',ledger='highway.reflex.r2'
const store=(entries=[])=>{
  const data=new Map(entries)
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
}
function pickup(hunt,id){
  const r=relics[id]
  hunt.tick({...r,altitude:r.y,airborne:r.jump})
  assert(hunt.found.has(id))
}

test('published Reflex R save bits still point to the same 50 world placements',()=>{
  const existing=relics.slice(0,50).map(r=>[r.id,r.x,r.z,r.jump,r.y,r.zone])
  // Fingerprinted on the 50-letter release, commit 0065a06. A reorder
  // would otherwise silently remap every old save even with the same count.
  assert.equal(createHash('sha256').update(JSON.stringify(existing)).digest('hex'),
    '45be2bc133419714ac2f046212f9a53c777a4573febe680cfe3c58262ad6305a')
})

test('old 50-bit profiles keep their progress across pickup, reload and a cached older client',()=>{
  for(const old of ['0'.repeat(50),'10'.repeat(24)+'01','1'.repeat(50)]){
    const storage=store([[legacy,old]])
    const before=[...old].flatMap((b,i)=>b==='1'?[i]:[])
    const run=new RelicHunt(storage)
    assert.deepEqual([...run.found],before)
    assert.equal(run.left,70-before.length)
    assert.equal(storage.getItem(ledger),null,'opening a profile must not rewrite a save')
    pickup(run,68)
    run.save()
    assert.equal(storage.getItem(legacy),old,'a cached build still sees exactly its original 50 bits')
    assert.deepEqual([...new RelicHunt(storage).found],[...before,68])
    assert.equal(new RelicHunt(storage).remaining(relics[68].zone),
      relics.filter(r=>r.zone===relics[68].zone&&!before.includes(r.id)&&r.id!==68).length)
  }
})

test('two loaded runs merge sequential saves; stale clients and future suffixes do not erase finds',()=>{
  const storage=store([[legacy,'0'.repeat(50)]])
  const first=new RelicHunt(storage),second=new RelicHunt(storage)
  pickup(first,49);pickup(first,50);first.save()
  storage.setItem(legacy,'1'+'0'.repeat(49)) // cached pre-extension client saves another find
  const futureSuffix='0001001'
  storage.setItem(ledger,storage.getItem(ledger)+futureSuffix)
  pickup(second,69);second.save()
  assert.deepEqual([...new RelicHunt(storage).found],[0,49,50,69])
  assert.equal(storage.getItem(ledger).slice(70),futureSuffix)
  const third=new RelicHunt(storage)
  pickup(third,69)
  assert.equal(third.dirty,false,'collecting the same letter again must not award progress')
  assert.equal(storage.getItem(legacy),'1'+'0'.repeat(48)+'1')
})

test('all twenty new placements can be driven through on a stock city car',()=>{
  const race=new City(1)
  const next=relics.slice(50)
  assert.equal(next.length,20)
  assert.equal(new Set(next.map(r=>r.zone)).size,9)
  assert.deepEqual(new Set(next.map(r=>localPocket(r.x,r.z)?.id).filter(Boolean)),new Set(cityPockets.map(p=>p.id)))
  for(const r of next){
    for(const other of relics)if(other!==r)assert(distance(r.x,r.z,other.x,other.z)>25,'letters should not stack')
    // Stage a short approach only; collect through the normal chassis and
    // hunt loop, not by teleporting onto the letter or editing found IDs.
    race.travel('orbital',0,{x:r.x,z:r.z+20,azimuth:0})
    assert(!race.hunt.found.has(r.id))
    const hits=race.hits
    for(let i=0;i<600&&!race.hunt.found.has(r.id);i++)race.step(1/120,{throttle:.67})
    assert(race.hunt.found.has(r.id),'unreachable letter '+r.id)
    assert.equal(race.hits,hits,'approach to '+r.id+' should not require an impact')
  }
})

test('fine pickup buckets preserve the exact airborne, height and wrapped radius rules',()=>{
  const sizes=[0,2.4-1e-8,2.4,2.4+1e-8,2.52,3.01]
  for(const item of relics){
    const hunt=new RelicHunt(store())
    const {x,z,y,jump,id}=item
    for(const theta of Array.from({length:24},(_,i)=>i*Math.PI/12)){
      for(const gap of sizes)for(const edge of [0,(jump?2.45:1.55)+1e-8]){
        const px=x+gap*Math.cos(theta),pz=z+gap*Math.sin(theta)
        for(const [ox,oz] of [[0,0],[size,-size]]){
          const p={x:px+ox,z:pz+oz,altitude:y+edge,airborne:edge>0||jump}
          const expected=Math.abs(p.altitude-y)<=(jump?2.45:1.55)&&
            wrap(p.x-x)**2+wrap(p.z-z)**2<=5.76
          hunt.found.clear();hunt.dirty=false
          hunt.tick(p)
          assert.equal(hunt.found.has(id),expected)
          assert.equal(hunt.dirty,expected)
        }
      }
    }
    if(jump){
      hunt.found.clear()
      hunt.tick({x,z,altitude:y,airborne:false})
      assert.equal(hunt.found.has(id),false)
    }
  }
})
