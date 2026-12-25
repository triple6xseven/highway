// Offline A/B gate for a visual release. Compare *different* worktrees on
// the same Node runtime; never contact the scoreboard or write a save.
// node tests/orbital-evening-parity.mjs /path/to/old-worktree /path/to/candidate [--full]
import assert from 'node:assert/strict'
import {realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const full=process.argv.includes('--full')
const roots=await Promise.all(process.argv.slice(2).filter(s=>s!=='--full').map(p=>realpath(p)))
assert(roots.length===2&&roots[0]!==roots[1],'Supply distinct baseline and candidate worktree paths')
async function load(root){
  const files=['mountain-contract','touge-track','touge-run','pass-run','pass-standings','leader-recorder',
    'physics/version','drift','conditions','reflex-orbital-input','city/orbit-gate','city/climbs','../bridge/leaderboard']
  return Object.assign({},...await Promise.all(files.map(f=>import(pathToFileURL(join(root,'src',f+'.js'))))))
}
const [before,after]=await Promise.all(roots.map(load)),rows=[]
let samples=0,boardPaths=0,ticks=0,landings=0
assert.strictEqual(before.mountainRoutes.length,15)
assert.deepEqual(after.mountainRoutes.slice(0,before.mountainRoutes.length),before.mountainRoutes)
for(const key of ['cityMountainRoutes','climbs','entryGate','returnGate','orbitGate','orbitArrival','orbitalDescentIndex','tougeLength','tougeVersion','ruleset','stepSeconds'])assert.deepEqual(after[key],before[key],key)
for(const {index} of before.mountainRoutes)for(const direction of [1,-1]){
  const a=before.tougeCourse(direction,index),b=after.tougeCourse(direction,index)
  for(const prop of ['id','index','version','layout','length','halfWidth','banked'])assert.equal(b[prop],a[prop])
  for(let s=0;s<=a.length;s+=2){
    for(const lane of [-a.halfWidth,0,a.halfWidth]){
      assert.deepEqual(b.surface(s,lane,{}),a.surface(s,lane,{}),'Wheel contact at '+[index,direction,s,lane])
      assert.deepEqual(b.point(b.station(s),direction*lane,{}),a.point(a.station(s),direction*lane,{}),'Road point at '+[index,direction,s,lane]);samples++
    }
    for(const f of ['curvature','heading','tunnel','bridge','lookout'])assert.equal(b[f](s),a[f](s),f+' at '+[index,direction,s])
  }
  assert.equal(after.tougeKey('attack',direction,index),before.tougeKey('attack',direction,index))
  for(const kind of [before.legacyPass(direction),before.passTable(direction),before.passTable(direction,true)]){
    const suffix=before.globalPassSuffix(kind,index)
    assert.equal(after.globalPassSuffix(kind,index),suffix)
    for(const weather of before.forecasts)for(const division of ['standard','adrenaline']){
      const url=new URL(`https://example.test/records-v1/${kind}/${weather}/${division}/${suffix??index}`)
      assert.deepEqual(after.boardKey(url),before.boardKey(url),url.pathname);boardPaths++
      for(const previous of [false,true])assert.equal(after.passStorageKey(kind,weather,division,index,previous),before.passStorageKey(kind,weather,division,index,previous))
    }
  }
}
function session(lib,direction){
  const g=new lib.Drift(668,1),capture=new lib.PassRecorder(),s={g}
  assert(lib.startPass(g,'practice',direction,{index:14,preset:'sport'}));lib.setWeather(g,'clear')
  s.run=new lib.PassRun((card,bytes)=>{s.card=card;s.bytes=bytes},capture);s.run.bind(g,14)
  return s
}
function step(lib,s,cmd){
  const {g,run}=s
  if(!lib.activatePass(g,cmd))return
  g.step(lib.stepSeconds,lib.passCommand(g,cmd));lib.stepPass(g);run.tick(g)
}
for(const direction of [1,-1])for(const drift of [false,true]){
  const a=session(before,direction),b=session(after,direction),pilot=before.orbitalReferenceInput(direction,drift)
  let n=0
  for(;!a.card&&n<16000;n++){
    const cmd=Object.freeze(pilot(a.g));step(before,a,cmd);step(after,b,cmd)
    assert.deepEqual(b.g.player,a.g.player,`Vehicle at tick ${n} of ${direction}/${drift}`)
    assert.deepEqual([b.run.elapsed,b.run.score,b.g.hits,b.g.warps,b.g.pass.ticks],[a.run.elapsed,a.run.score,a.g.hits,a.g.warps,a.g.pass.ticks]);ticks++
  }
  assert(a.card?.valid&&a.bytes.length>0&&n<16000)
  assert.deepEqual(b.card,a.card);assert.deepEqual(b.bytes,a.bytes)
  rows.push({direction,drift,ticks:n,time:a.card.time,points:a.card.drift,hits:a.g.hits,warps:a.g.warps??0,filmBytes:a.bytes.length})
}
// Clean reference laps stay grounded. Independently exercise landing rather
// than mistaking zero spontaneous airtime for landing-path coverage.
for(const direction of [1,-1])for(const station of [1420,1760]){
  const games=[before,after].map(lib=>{
    const {g}=session(lib,direction)
    Object.assign(g.player,{s:direction===1?station:2400-station,v:24,airborne:true,airY:2,airV:-1});return g
  })
  for(let i=0;i<180;i++){
    for(const g of games)g.step(before.stepSeconds,{steer:0,throttle:.08})
    assert.deepEqual(games[1].player,games[0].player,`Landing at ${direction}/${station}/${i}`);ticks++
  }
  assert.equal(games[0].player.landings,1);assert.equal(games[0].player.airborne,false);landings++
}
// Optional complete matrix beyond the four sport/drift reference films.
// Compare the old pilot's identical commands through every route's finish.
let completeDrives
if(full){
  const {followRoad}=await import(pathToFileURL(join(roots[0],'tests/pilot.js')))
  completeDrives={finished:0,ticks:0,hits:0,warps:0,landings:0}
  for(const {index} of before.mountainRoutes)for(const direction of [1,-1]){
    const games=[before,after].map(lib=>{
      const g=new lib.Drift(668,1)
      assert(lib.startPass(g,'practice',direction,{index,preset:'sport'}));lib.setWeather(g,'clear');return g
    })
    const [a,b]=games
    for(let n=0;a.player.s<a.course.length;n++){
      assert(n<25000,`No finish at ${index}/${direction}`)
      const cmd=followRoad(a,a.course.curvature,15)
      for(const [lib,g] of [[before,a],[after,b]]){
        assert(lib.activatePass(g,cmd));g.step(lib.stepSeconds,lib.passCommand(g,cmd));lib.stepPass(g)
      }
      assert.deepEqual(b.player,a.player,`Vehicle at ${index}/${direction}/${n}`)
      assert.equal(b.hits,a.hits);assert.equal(b.warps,a.warps);assert.equal(b.pass.ticks,a.pass.ticks)
    }
    completeDrives.finished++;completeDrives.ticks+=a.pass.ticks;completeDrives.hits+=a.hits
    completeDrives.warps+=a.warps??0;completeDrives.landings+=a.player.landings
  }
}
console.log(JSON.stringify({routes:15,directions:2,roadAndContactSamples:samples,boardPaths,ticks,completedLandings:landings,rows,completeDrives},null,2))
