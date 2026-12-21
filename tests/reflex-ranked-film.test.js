import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PassGhosts,unpackLines,unpackExtraLines} from '../src/pass-ghosts.js'
import {readTable,passTable} from '../src/pass-standings.js'
import {officialReflexResult} from '../src/reflex-official-results.js'
import {rankedReflexResult,rankedReflexFilm,rankedReflexId} from '../src/reflex-ranked.js'
import {mountainRoutes} from '../src/mountain-contract.js'

const published=path=>Uint8Array.from(readFileSync(new URL('../public/'+path,import.meta.url))).buffer
const files=[
  [published('solo-paces.hwg'),published('solo-extra-paces.hwg')],
  [published('paces.hwg'),published('city-extra-paces.hwg')]
]
const empty=()=>({time:[],drift:[]})
function fixture(city,direction,index){
  const board={index,city,direction,division:'standard',id:passTable(direction,city)+'/clear/standard/'+index}
  const [base,extra]=files[Number(city)]
  board.lines=index<8?unpackLines(base,index,direction,city):unpackExtraLines(extra,index,direction,city)
  const official=key=>officialReflexResult(passTable(direction,city),'clear','standard',index,key)
  return {board,official}
}
function normalize(board,raw,division='all'){
  return readTable(raw,division,(row,k,source)=>rankedReflexResult(board,row,k,source))
}

test('official rows and authored replays agree in both metrics for every current mountain start',()=>{
  let inspected=0
  for(const route of mountainRoutes)for(const city of [false,true])for(const direction of [1,-1]){
    if(city&&route.pose===null)continue
    const {board,official}=fixture(city,direction,route.index)
    for(const key of ['time','drift']){
      const row=official(key)
      if(!row)continue
      const checked=normalize(board,{[key]:[row]})[key][0]
      const film=rankedReflexFilm(board,checked,key,board.lines)
      assert(film?.official,board.id+' '+key)
      assert.equal(film.duration,row.time)
      assert.equal(film.points,row.drift)
      assert.equal(film.leader.car,row.car)
      assert.equal(film.id,rankedReflexId(row))
      assert(film.sample(100,{}))
      inspected++
    }
  }
  assert.equal(inspected,104)
})

test('old and same-named human rows remain ordinary; malformed, mismatched and untrusted AI claims do not rank as AI',()=>{
  const {board,official}=fixture(false,1,14),row=official('time'),human={...row,official:false}
  const raw={time:[row,human]}
  assert.deepEqual(normalize(board,raw).time.map(r=>r.official),[true,undefined])
  for(const change of [{archive:true},{previous:true},{city:true},{index:11},{direction:-1}]){
    assert.equal(normalize({...board,...change},raw).time.length,1)
  }
  for(const fake of [{time:row.time+1},{drift:row.drift+1},{weather:'rain'},
      {division:'adrenaline'},{handling:'pro'},{name:'Another driver'},{tapeMetric:'drift'}]){
    assert.equal(normalize(board,{time:[{...row,...fake}]}).time.length,0)
  }
  assert.equal(normalize(board,raw,'standard').time[0].official,true)
  assert.equal(readTable(raw,'standard').time[0].official,undefined,'local data may not self-identify as official')
  assert.equal(rankedReflexResult(board,human,'time'),null)
})

test('Watch/Race consume the real metric-winning tape or the human UUID, even with identical display name',async()=>{
  const {board,official}=fixture(true,1,2),row=official('drift')
  assert.equal(row.tapeMetric,'time','the fastest Foxfire ride actually had more drift points')
  const film=rankedReflexFilm(board,row,'drift',board.lines)
  assert.equal(film.duration,board.lines.time.duration)
  assert.equal(film.key,'drift')
  const wrong={...board.lines,time:board.lines.drift}
  assert.equal(rankedReflexFilm(board,row,'drift',wrong),null)
  let downloads=0
  const ghosts=new PassGhosts(async(id,key,film,leader)=>{
    downloads++
    assert.equal(id,board.id)
    assert.equal(film,'11111111-2222-3333-4444-555555555555')
    assert.notEqual(leader.official,true)
    return {...board.lines.drift,reference:false,id:film,key,leader}
  })
  board.world={...empty(),drift:[row]}
  board.ghosts={drift:rankedReflexId(row)}
  ghosts.drift=await ghosts.read(board,'drift')
  assert.equal(ghosts.drift.official,true)
  const target=ghosts.drift.sample(100,{})
  const g={city:true,player:{x:0,z:0}},run={active:true,index:2,direction:1,elapsed:100,previous:target.a}
  assert.equal(ghosts.pace(g,run)?.tape,ghosts.drift,'the standard ghost path races the exact ranked run')
  assert.equal(downloads,0,'never fetch an official synthetic id from the network')
  const human={...board.lines.drift.leader}
  board.world.drift=[human]
  board.ghosts={drift:'11111111-2222-3333-4444-555555555555'}
  ghosts.drift=await ghosts.read(board,'drift')
  assert.equal(ghosts.drift.official,undefined)
  assert.equal(ghosts.pace(g,run)?.tape,ghosts.drift,'a human with the same nickname has the same ghost flow')
  assert.equal(downloads,1)
})


test('an authored leader and the same recorded tape supplied by the relay produce identical sampled motion',async()=>{
  for(const [city,direction,index] of [[false,1,14],[true,-1,10],[true,1,2]]){
    const {board,official}=fixture(city,direction,index)
    for(const key of ['time','drift']){
      const row=official(key),encoded=board.lines[row.tapeMetric]
      const verified=rankedReflexFilm(board,row,key,board.lines)
      const normal={...encoded,reference:false,id:'ordinary-recording',key}
      const exact=new PassGhosts(),relay=new PassGhosts()
      exact[key]=verified
      relay[key]=normal
      const travelled=t=>{
        // Supply exactly the same projected route distance and ride clock
        // to the normal multiplayer and bundled leader film paths.
        const recorded=normal.sample(t,{})
        const g={city,player:{x:0,z:0}}
        const run={active:true,index,direction,lap:0,elapsed:t,previous:recorded.a}
        const clean=pose=>{
          assert(pose,board.id+' '+key+' at '+t)
          const {tape,other,...sample}=pose
          return sample
        }
        assert.deepEqual(clean(exact.pace(g,run)),clean(relay.pace(g,run)))
      }
      for(const dt of [0,5,8,17,33,66,100,218,413])travelled(19000+dt)
    }
  }
})
