import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {City} from '../src/city/drive.js'
import {climbByIndex,climbs,crest,approach,end,entryGate} from '../src/city/climbs.js'
import {ridgePoint,ridgeSurfaceAtPose,roadFloor,railContact,validLocation,stopOnRoad} from '../src/city/ridge-road.js'
import {deckSteps} from '../src/city/ridge-art.js'
import {TileWriter,Geometry} from '../src/city/blocks-view.js'
import {CityMatch,readPose,snapshot,moveCityDriver,driver,cityProtocol} from '../src/city/session.js'
import {passChase} from '../src/city/pass-camera.js'
import {PassRun} from '../src/pass-run.js'
import {PassRecorder,cityPose} from '../src/leader-recorder.js'
import {ReplayTape} from '../src/replay/tape.js'
import {readTape} from '../src/world-ghost.js'
import {eclipseBranchCenter,eclipseForks} from '../src/course-design/eclipse-cathedral-contract.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {angle,clamp,elevation,wrap,eventById,activities} from '../src/city/atlas.js'
import {createHash} from 'node:crypto'
import {Exploration} from '../src/city/exploration.js'
import {mountainRoute,routeFromPose,replayRouteCode,poseFromReplay,globalPassSuffix} from '../src/mountain-contract.js'

const gate=climbByIndex(15),topology=gate.branch,L=2400
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,`${a} != ${b}`)
const roadSide=pose=>ridgeSurfaceAtPose(pose,{}).side
const point=(d,side)=>ridgePoint(gate,d,side)
const poseAt=(p,d,side,down=false)=>({...p,...point(d,side),azimuth:angle(point(d,side).azimuth+(down?Math.PI:0))})
const ease=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(-15+6*t))}
const forks=dir=>dir===1?eclipseForks:[...eclipseForks].reverse().map(f=>[...f].reverse().map(q=>L-q))
function target(d,dir,a,b){
  const s=crest-d,u=dir===1?s:L-s
  if(u<0||u>L)return 0
  const f=forks(dir),merge=f[0][4]+15,split=f[1][1]-45,blend=ease((u-merge)/(split-merge))
  // Recenter inside the last shared boulevard before the narrower City exit.
  const lane=(a+(b-a)*blend)*ease(u/(f[0][1]-40))*ease((L-u)/(L-f[1][4]-20))
  return eclipseBranchCenter(s,lane)
}
function control(p,speed,steer){return {throttle:clamp(.19+(speed-p.v)*.17,0,.7),brake:clamp((p.v-speed-.04)*.18,0,.54),steer}}

test('Native Cathedral appends pose/film/board without moving prior City identities',()=>{
  const route=mountainRoute(15)
  assert.deepEqual([route.id,route.pose,route.replay,route.layout],['ridge15',17,20,3])
  assert.equal(climbs.at(-1),gate)
  assert.deepEqual(climbs.slice(0,-1).map(g=>g.index),[...Array.from({length:15},(_,i)=>i),16])
  assert.equal(routeFromPose(15)?.id,'ridge16');assert.equal(routeFromPose(16)?.id,'ridge14')
  assert.equal(replayRouteCode(17,0),20);assert.equal(poseFromReplay(20),17)
  assert.equal(globalPassSuffix('descent2',15),'15/layout3');assert.equal(globalPassSuffix('ridgeDown2',15),'15/layout3')
  assert.equal(cityProtocol,'cg4-a41')
  assert.equal(eventById.ridge15.climb,gate);assert.equal(eventById['eclipse-cathedral'],undefined)
  // The ReplayTape stop table uses activities' index. Pin the exact 53
  // prior published pairs, then append the new route at the next slot.
  const published=activities.slice(0,-1).map(a=>[a.id,a.title])
  assert.equal(published.length,53)
  assert.equal(createHash('sha256').update(JSON.stringify(published)).digest('hex'),'148779bece339aae05b28390c5792fc9c26af3b26d4a707ce27918ab33622d6f')
  assert.deepEqual([activities[53].id,activities[53].title],['ridge15','Eclipse Cathedral'])
  const values=new Map([['highway.city.cathedral1','1'],['highway.city.explore1','ridge7|ridge16']])
  const book=new Exploration().load({getItem:key=>values.get(key),setItem:(k,v)=>values.set(k,v)},[])
  assert.equal(book.routes,17);assert.deepEqual([...book.passes].sort(),['ridge15','ridge16','ridge7'])
  assert.equal(values.get('highway.city.cathedral1'),'1')
})

test('The former 46m void is neither a City travel target, supporting deck nor accepted wire location',()=>{
  const game=new City(1),p=game.player
  for(const s of [599,1760])for(const side of [-32.5,32.5]){
    const d=crest-s,voidPose=point(d,side)
    assert.equal(validLocation(voidPose),false)
    assert.equal(roadFloor({...voidPose},{}).paved,false)
    assert.equal(game.travel(gate.id,0,voidPose),false)
    assert.equal(readPose(snapshot({...p,...voidPose})),null)
    for(const lane of [-1,0,1]){
      const {min,max}=topology.strip(d,lane),legal=point(d,(min+max)*.5)
      assert(validLocation(legal));assert(roadFloor({...legal},{}).paved)
      assert(game.travel(gate.id,0,legal));assert(readPose(snapshot(game.player)))
      const film=new ReplayTape();film.begin(game);film.tick(game,{})
      const frame=film.read(0).player
      assert(frame.ridge===gate.pose&&validLocation(frame))
      near(roadSide(frame),roadSide(game.player),.001)
    }
  }
})

test('City rail rejects a forced cross-gap step and uses a real angled impulse before support',()=>{
  for(const dir of [-1,1])for(const [from,to] of [[65,-65],[-65,32.5],[0,70]]){
    const game=new City(1),p=game.player,d=crest-599
    assert(game.travel(gate.id,0,poseAt(p,d,from,dir===1)))
    const old=topology.bounds(d,from),q=point(d,to)
    // Deliberately adversarial integrator candidate. No movement or teleport
    // to this invalid destination is claimed as a playable traversal.
    Object.assign(p,{x:q.x,z:q.z});const row=roadFloor(p,{})
    p.mx=-row.fz*Math.sign(to-from)*70;p.mz=row.fx*Math.sign(to-from)*70
    railContact(game,row,d,from)
    assert.equal(topology.bounds(p.climb,row.side).lane,old.lane)
    assert(validLocation(p)&&row.paved);near(p.climb,d,.01);assert.equal(p.railGap,0)
  }
  // At the moving outer edge, a car moving straight along the lane receives
  // a component of the wall's normal along the road, not just sideways.
  const game=new City(1),p=game.player,d=crest-330,b=topology.bounds(d,42)
  assert(game.travel(gate.id,0,point(d,b.max-1)))
  const row=roadFloor(p,{})
  p.mx=row.fx*20;p.mz=row.fz*20;p.invulnerable=0
  const priorD=p.climb
  railContact(game,row,priorD,row.side)
  assert(validLocation(p)&&row.paved);near(p.climb,priorD)
  assert.equal(game.hits,1)
  assert(p.mx*row.fx+p.mz*row.fz<20)
  assert(p.mx*(-row.fz)+p.mz*row.fx<0)
  assert(Math.hypot(p.mx,p.mz)<20)
})

// A real TileWriter still shares rows within each indexed strip. Inspect
// the unindexed triangle footprints too, independent of material/shader.
function inside(x,z,poly){
  const signs=poly.map((p,i)=>{const q=poly[(i+1)%poly.length];return (q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0])})
  return signs.every(v=>v>=-1e-7)||signs.every(v=>v<=1e-7)
}
test('All physical branch asphalt rows are disjoint at the gaps, joined only in the plazas',()=>{
  for(const s of [0,80,200,330,460,599,760,890,1020,1120,1170,1220,1360,1490,1620,1760,1900,2030,2160,2280,2398]){
    const d=crest-s-1,q=ridgeSurfaceAtPose(point(d,0),{}),quads=[]
    const writer={quad:(a,b,c,d,ink,mode)=>{if(mode===11)quads.push([a.slice(),b.slice(),c.slice(),d.slice()])},box(){}}
    deckSteps(writer,gate,d-1,d+1,false).next()
    assert.equal(quads.length,3,'no old enclosing strip at '+s)
    const rows=[-1,0,1].map(l=>topology.strip(d,l))
    const covered=side=>quads.filter(poly=>inside(q.x-side*q.fz,q.z+side*q.fx,poly)).length
    for(const r of rows)assert.equal(covered((r.min+r.max)*.5),1)
    for(let i=0;i<2;i++)if(rows[i+1].min-rows[i].max>.1)
      assert.equal(covered((rows[i].max+rows[i+1].min)*.5),0,'never join a divided span across its asphalt gap')
  }
  const from=crest-600-120,to=from+120
  const direct=new TileWriter(),packed=new TileWriter()
  deckSteps({quad:direct.quad.bind(direct),box:direct.box.bind(direct)},gate,from,to,false).next()
  const sliced=deckSteps(packed,gate,from,to,true);while(!sliced.next().done){}
  const a=direct.finish(),b=packed.finish()
  assert.deepEqual(b.index.array,a.index.array)
  assert.deepEqual(b.attributes.position.array,a.attributes.position.array)
  assert.deepEqual(b.attributes.tint.array,a.attributes.tint.array)
  a.dispose();b.dispose()
})

test('Recovery, regroup, camera, wire transitions and extrapolation stay on the occupied branch',()=>{
  for(const dir of [-1,1])for(const side of [-65,65]){
    const game=new City(1),p=game.player,d=crest-599
    assert(game.travel(gate.id,0,poseAt(p,d,side,dir===1)))
    p.v=24
    const q=ridgeSurfaceAtPose(p,{});p.mx=q.fx*24*-dir;p.mz=q.fz*24*-dir
    const regroup=stopOnRoad(p,[])
    assert(validLocation(regroup));assert(Math.sign(roadSide(regroup))===Math.sign(side));assert(Math.abs(roadSide(regroup))>55)
    const run=new PassRun(()=>{});run.bind(game,15);assert(run.recover(game))
    near(p.climb,d,.001);assert(Math.abs(roadSide(p))>55);assert.equal(Math.sign(roadSide(p)),Math.sign(side))
    const camera=new PerspectiveCamera(55,896/414,.23,915)
    camera.position.set(p.x,p.altitude+2.32,p.z)
    assert(Number.isFinite(passChase()(game,camera,896,414,null,false,false,1/60,1,0,true,true,0,'chase')))
    const road=ridgeSurfaceAtPose(p,{})
    const cameraSide=wrap(camera.position.z-road.z)*road.fx-wrap(camera.position.x-road.x)*road.fz
    assert(Math.abs(cameraSide)>55&&Math.sign(cameraSide)===Math.sign(side))
  }
  const race=new City(1),peer={send(){return true}},match=race.match=new CityMatch(91,{},true,{},0,peer,new Map(),true)
  const d=crest-599,p=race.player,one=poseAt(p,d,65),three=poseAt(p,d,-65)
  const send=(seq,warp,car)=>match.receiveCity({type:'cityPose',id:91,version:cityProtocol,seq,warp,car:snapshot(car)},1,race)
  send(1,0,one);assert.equal(match.previous.seq,1)
  send(2,0,three);assert.equal(match.previous.seq,1,'illegal same-span wire branch jump is refused')
  send(3,1,three);assert.equal(match.previous.seq,3,'an explicit recovery cut is not interpolated through the gap')
  const accepted=readPose(snapshot(one)),remote=driver({},1);Object.assign(remote.remote,accepted)
  remote.previous={car:accepted};remote.lastReceived=0
  const q=ridgeSurfaceAtPose(accepted,{})
  // Fake extreme transverse velocity for this rendering-only extrapolation
  // probe. Its authoritative received center stays on the outer branch.
  remote.remote.mx=accepted.mx=110*q.fz;remote.remote.mz=accepted.mz=-110*q.fx
  for(let i=0;i<10;i++)moveCityDriver(remote,p,1/60,100,.12)
  assert(roadSide(remote.remote)>=55.5-.001&&roadSide(remote.remote)<=74.5+.001)
})

test('All 18 physical City branch combinations: actual street ingress, timed run, valid films and natural exit',()=>{
  const results=[]
  for(const dir of [1,-1])for(const a of [-1,0,1])for(const b of [-1,0,1]){
    const game=new City(1,0,'sport'),p=game.player,book=new Exploration().load(null,[])
    setWeather(game,'clear')
    const x=gate.x-(dir===1?entryGate.side:2.45)*gate.dir,z=gate.z-3*gate.dir
    assert(game.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:gate.dir>0?Math.PI:0}))
    const initialWarps=game.warps
    assert.equal(p.ridge,0)
    for(let i=0;i<1400&&(dir===1?!game.portalStart:!p.ridge);i++){game.step(dt,{throttle:.65});book.visit(game)}
    assert(p.ridge===gate.pose&&validLocation(p))
    assert.equal(game.portalStart,dir===1)
    assert.equal(game.warps,initialWarps+(dir===1?1:0))
    let receipt,bytes
    const run=new PassRun((r,b)=>{if(!receipt){receipt=r;bytes=b}},new PassRecorder())
    run.bind(game,15)
    const visited=[new Set(),new Set()]
    let ticks=0,maxError=0,minGap=Infinity
    for(;ticks<40000&&p.ridge&&(dir===1||p.climb<crest+9);ticks++){
      const d=clamp(p.climb-dir*clamp(p.v*.63,4,16),0,end),aim=point(d,target(d,dir,a,b))
      const desired=dir===1&&p.climb<8?gate.dir<0?Math.PI:0:Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))
      game.step(dt,control(p,15,clamp(angle(desired-p.azimuth)*3.1,-.97,.97)))
      run.tick(game);book.visit(game,false)
      if(p.ridge){
        const row=topology.bounds(p.climb,game.ground.side)
        if(row.splitId>=0)visited[row.splitId].add(row.lane)
        assert(validLocation(p)&&game.ground.paved,`${dir}/${a}/${b}: invalid at ${p.climb}`)
        maxError=Math.max(maxError,Math.abs(game.ground.side-target(p.climb,dir,a,b)))
        minGap=Math.min(minGap,p.railGap)
      }
    }
    assert(ticks<40000);assert.equal(game.hits,0)
    assert.equal(game.warps,initialWarps+(dir===1?1:0),'only physical left lens may advance warp')
    assert.deepEqual(visited.map(s=>[...s]),dir===1?[[a],[b]]:[[b],[a]])
    if(dir===1)assert.equal(p.ridge,0,'natural City exit keeps the same scene')
    else assert(p.ridge===gate.pose&&p.climb>=crest+9,'direct climb reaches actual summit')
    assert(book.passes.has(gate.id)&&book.passes.size===1)
    assert(receipt?.valid&&bytes&&receipt.index===15&&receipt.direction===dir)
    const clip=readTape(bytes.buffer,dir===1?'ridgeDown2':'ridgeUp2',15,{...receipt,weather:'clear',name:'test'},3)
    assert(clip,'actual City film uses native layout3 key')
    for(let ms=0;ms<clip.duration;ms+=113)assert(validLocation(cityPose(clip,ms,{})))
    // One ordinary U-turn at the public cross street, then physical re-entry
    // without calling travel(), map, or changing the City/player object.
    if(dir===1&&a===1&&b===-1){
      const tick=(heading,speed)=>{game.step(dt,control(p,speed,clamp(angle(heading-p.azimuth)*3.1,-.97,.97)));book.visit(game,false)}
      for(let i=0;i<1400&&p.z>gate.z-15;i++)tick(0,5)
      assert(p.z<=gate.z-15&&!p.ridge)
      for(let i=0;i<1200&&Math.abs(angle(p.azimuth-Math.PI))>.08;i++)game.step(dt,control(p,4,.97))
      assert(Math.abs(angle(p.azimuth-Math.PI))<=.08&&!p.ridge)
      for(let i=0;i<900&&p.z<gate.z-6;i++)tick(Math.atan2(x-.15-p.x,-(z-p.z)),4)
      for(let i=0;i<1400&&game.warps<initialWarps+2;i++)tick(Math.PI,5)
      assert.equal(game.warps,initialWarps+2,'only second native portal may advance warp')
      assert(p.ridge===gate.pose&&p.climb>crest&&validLocation(p))
      assert.equal(game.hits,0);assert.equal(book.passes.size,1)
    }
    results.push({dir,choice:[a,b],ticks,time:receipt.time,maxError,minGap,bytes:bytes.length})
  }
  console.log('Eclipse native City choice runs',JSON.stringify(results))
})
