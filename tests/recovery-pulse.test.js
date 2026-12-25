import test from 'node:test'
import assert from 'node:assert/strict'
import {startRecovery,stepRecovery,putRecovery,takeRecovery,sampleRecovery,recoveryLifetime} from '../src/recovery-pulse.js'
import {CityMatch,cityProtocol,snapshot} from '../src/city/session.js'
import {PassRecorder,StreetRecorder} from '../src/leader-recorder.js'
import {readTape} from '../src/world-ghost.js'
import {leaderReplay} from '../src/replay/leader.js'
import {ReplayTape} from '../src/replay/tape.js'
import {SplitGame,restartLocalPass} from '../src/split-game.js'
import {City} from '../src/city/drive.js'
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,`${a} != ${b}`)
const fixture={weather:'clear',handling:'sport',car:'Kaido'}
test('replaceable motion: lost first pose, duplicate, reordered, legacy and malformed fields',()=>{
  const p={s:80,v:6},link={remote:{s:5}},packet={}
  putRecovery(packet,p);assert.deepEqual(packet,{})
  startRecovery(p);stepRecovery(p,.13);putRecovery(packet,p)
  const relay={};takeRecovery(link,packet.halo,100,relay)
  near(link.remote.recoveryFx,.77);assert.equal(relay.halo,packet.halo)
  takeRecovery(link,packet.halo,720);sampleRecovery(link,820);near(link.remote.recoveryFx,.05)
  const late={};takeRecovery(link,packet.halo,1300,late)
  assert.deepEqual(late,{});assert.equal(link.remote.recoveryFx,0)
  startRecovery(p);putRecovery(packet,p);takeRecovery(link,packet.halo,1320)
  takeRecovery(link,relay.halo,1330);sampleRecovery(link,1340);near(link.remote.recoveryFx,.88)
  assert.equal(link.remote.s,5);assert.equal(p.v,6)
  for(const word of [undefined,null,true,{},NaN,Infinity,-2,'1924',1024,1925,2**45,.5]){
    const remote={remote:{}};takeRecovery(remote,word,0);assert.deepEqual(remote,{remote:{}})
  }
})
test('real multi-seat city receiver authenticates id/version, source seat, pose and sequence BEFORE forwarding halo',()=>{
  const forwarded=[],members=new Map([[1,{seat:1,who:{nick:'One'}}],[2,{seat:2,who:{nick:'Two'}}]])
  const peer={multi:true,broadcast:(m,ex)=>forwarded.push([m,ex])}
  const link=new CityMatch('private',{},true,members.get(1).who,0,peer,members)
  const race=new City(1),p=race.player;startRecovery(p)
  const packet={type:'cityPose',id:'private',version:cityProtocol,warp:1,seq:1,car:snapshot(p)}
  putRecovery(packet,p)
  for(const invalid of [{...packet,id:'other'},{...packet,version:'old'},{...packet,seq:-1},{...packet,car:[]}]){
    link.receiveCity(invalid,1,race);assert.equal(forwarded.length,0);assert.equal(link.remote.recoveryFx,undefined)
  }
  link.receiveCity({...packet,via:2},1,race)
  near(link.remote.recoveryFx,.9);assert.equal(link.extras[0].remote.recoveryFx,undefined)
  assert.equal(forwarded[0][0].via,1);assert.equal(forwarded[0][1],1)
  assert.equal(forwarded[0][0].halo,packet.halo)
  link.receiveCity(packet,1,race);assert.equal(forwarded.length,1)
  link.receiveCity({...packet,seq:2,halo:'1924'},1,race);assert.equal(forwarded[1][0].halo,undefined)
  assert.equal(race.warps,0)
})
test('instant replay uses the car pose not a wall-clock event: two riders, backwards seek, pause, hard expiry',()=>{
  const race=new City(91),remote={...race.player}
  race.match={remote,friend:{nick:'Two'},previous:{},lastReceived:performance.now()}
  const tape=new ReplayTape(),step=()=>{for(let i=0;i<6;i++)tape.tick(race,{})}
  step();startRecovery(remote);step();stepRecovery(remote,.05);startRecovery(race.player);step()
  stepRecovery(remote,2);stepRecovery(race.player,2);step()
  const check=(time,a,b)=>{const f=tape.read(time);near(f.player.recoveryFx,a);near(f.match.remote.recoveryFx,b)}
  check(.1,.9,.85);check(.05,0,.9);check(.05,0,.9);check(.049,0,0);check(.15,0,0)
  assert.equal(race.player.recoveryFx,0)
})
function film(mark,tumble=false){
  const c=new PassRecorder(),g={warps:0,player:{v:8,s:0,x:0,roll:0,brake:.6,yaw:.05,steer:.13}}
  const run={index:3,city:false,direction:1,who:1,mode:'clear',preset:'sport',score:0,elapsed:0,distance:p=>p.s}
  c.start(g,run)
  for(let i=1;i<6000;i++){
    if(i===41)g.warps++ // a plain teleport is not a recovery
    if(i===101||i===3999){g.warps++;if(mark)startRecovery(g.player)}
    stepRecovery(g.player,.05)
    if(tumble&&i===230)g.player.tumbleRoll=2.1
    else g.player.tumbleRoll=0
    run.elapsed=i*50;g.player.s=run.elapsed*.008;c.tick(g,run)
  }
  run.elapsed=300000
  return c.stop(g,run)
}
test('World ghosts and Watch: old cuts never grow wings, new cues survive both compaction boundaries; seek/pause pure, no score or cut changes',()=>{
  const entry={...fixture,time:300000,drift:0}
  const bytes=film(true,true),old=film(false,true)
  const clip=readTape(bytes.buffer,'descent2',3,entry),legacy=readTape(old.buffer,'descent2',3,entry)
  assert.equal(bytes.byteLength,old.byteLength);assert.equal(clip.step,100)
  assert.equal(clip.points,legacy.points);assert.equal(clip.duration,legacy.duration)
  for(const ms of [0,2100,5099,6000,199999,200900])near(clip.sample(ms,{}).recoveryFx,0)
  for(const ms of [5100,200000]){
    near(clip.sample(ms,{}).recoveryFx,.9);near(clip.sample(ms+400,{}).recoveryFx,.5)
    near(legacy.sample(ms,{}).recoveryFx,0)
    assert.equal(clip.cutAt(ms/100),legacy.cutAt(ms/100))
    assert.equal(clip.sample(ms,{}).a,legacy.sample(ms,{}).a)
  }
  assert.equal(clip.sample(11500,{}).tumbleRoll,legacy.sample(11500,{}).tumbleRoll)
  assert.ok(clip.sample(11500,{}).tumbleRoll>2)
  const replay=leaderReplay(clip)
  near(replay.read(5.3,true).player.recoveryFx,.7);near(replay.read(5.3,false).player.recoveryFx,.7)
  near(replay.read(4.9,true).player.recoveryFx,0);near(replay.read(6.1,true).player.recoveryFx,0)
})
test('city history reset on warp records the first true recovery but the next ordinary warp is silent',()=>{
  const reg=new StreetRecorder(),g={time:0,warps:0,handling:'sport',player:{x:1,z:10,v:5,variant:1,azimuth:0}}
  for(let n=0;n<=100;n++){
    g.time=n*.05
    if(n===60){g.warps++;startRecovery(g.player)}
    reg.tick(g);stepRecovery(g.player,.05)
  }
  const bytes=reg.finish(g,'slalom',2000),trace=readTape(bytes.buffer,'slalom',null,{...fixture,value:2000})
  near(trace.sample(0,{}).recoveryFx,.9);near(trace.sample(670,{}).recoveryFx,.23)
  g.warps++
  for(let n=101;n<=145;n++){g.time=n*.05;reg.tick(g)}
  const next=reg.finish(g,'slalom',2000)
  near(readTape(next.buffer,'slalom',null,{...fixture,value:2000}).sample(0,{}).recoveryFx,0)
})
test('split: only a successful Recover lights the corresponding seat; Restart and refused Recover never do',()=>{
  const g=new SplitGame('downhill',2,[{variant:0,nick:'One'},{variant:1,nick:'Two'}],{handling:'sport',weather:'clear',analog:{}},123)
  const [a,b]=g.games
  assert.ok(restartLocalPass(a,-1.9,100));assert.equal(a.player.recoveryFx,undefined)
  assert.ok(restartLocalPass(b,1.9,100));assert.equal(b.player.recoveryFx,undefined)
  g.recover(1);near(b.player.recoveryFx,recoveryLifetime);assert.equal(a.player.recoveryFx,undefined)
  g.finished[0]=1;g.recover(0);assert.equal(a.player.recoveryFx,undefined)
  g.finished[0]=0;g.recover(0);near(a.player.recoveryFx,recoveryLifetime)
})
test('Downhill lockstep starts on the executed lane-return tick, never Restart; old packet inputs remain sufficient',async()=>{
  const {MountainMatch}=await import('../src/tandem.js'),{Drift}=await import('../src/drift.js')
  const a=new Drift(45,1),b=new Drift(45,0),packets=[],rules={length:-4,direction:1,challenge:false}
  const sender=new MountainMatch(45,rules,true,{variant:0},0,p=>{packets.push(p);return true},()=>{})
  const guest=new MountainMatch(45,rules,false,{variant:1},0,()=>true,()=>{})
  sender.setup(a);guest.setup(b)
  const tick=n=>{sender.advance(a,{});guest.advance(b,{});sender.update(a,1/120,n);const p=packets.shift()
    if(p){assert.equal(p.halo,undefined);assert.ok(guest.receive(p));assert.equal(guest.receive(p),false)}
    guest.update(b,1/120,n)}
  assert.ok(sender.resetPass(false));assert.equal(a.player.recoveryFx,undefined)
  tick(0);near(a.player.recoveryFx,.9);near(guest.remote.recoveryFx,.9)
  assert.equal(b.player.recoveryFx,undefined)
  stepRecovery(a.player,2);guest.update(b,2,2000);assert.equal(guest.remote.recoveryFx,0)
  assert.ok(sender.resetPass(true));tick(2050);assert.equal(a.player.recoveryFx,0);assert.equal(guest.remote.recoveryFx,0)
})
for(const city of [false,true])test((city?'City':'Highway')+' online split: a passenger recovery is not applied to the primary or physics',async()=>{
  const {Duel}=await import('../src/duel.js'),{PassengerLink}=await import('../src/passenger-link.js')
  const wire=[],io={send:p=>{wire.push(structuredClone(p));return true}}
  const end=host=>{
    const game={city,player:{x:1,v:10,s:2,alive:true},warps:0,skipped:0,score:0,time:0}
    const m=game.match=city?new CityMatch('private',{},host,{nick:'One'},0,io,new Map(),true):
      new Duel('private',{length:-2},host,{nick:'One'},0,io.send,()=>{})
    m.openLAN=true;m.passenger=new PassengerLink(m,()=>game,{second(){},driver(){}})
    return game
  }
  const a=end(true),b=end(false)
  a.sideDriver={friend:{nick:'Two'}}
  a.companion={player:{...a.player},match:{},warps:1}
  startRecovery(a.companion.player)
  a.time=1;a.match.update(a,1/120,1000)
  const pose=wire.at(-1);assert.equal(pose.halo,undefined);assert.ok(pose.mate.halo)
  if(city)b.match.receiveCity(pose,0,b);else b.match.receive(pose)
  near(b.match.passenger.peer.remote.recoveryFx,.9)
  assert.equal(b.match.remote.recoveryFx,undefined);assert.equal(b.warps,0)
})
