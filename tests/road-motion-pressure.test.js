import test from 'node:test'
import assert from 'node:assert/strict'
import {Peer} from '../src/peer.js'
import {Duel} from '../src/duel.js'
import {PassengerLink} from '../src/passenger-link.js'
import {sendPacket} from '../src/party.js'

// Exercise the native data channel with an explicitly controlled byte buffer.
// Native and PeerJS are distinct transports even when their JSON wire is identical.
function rig(){
  const wire=[],attempts=[]
  const peer=new Peer(),c=peer.channel={readyState:'open',bufferedAmount:0,send:s=>wire.push(s)}
  const m=new Duel(52,{length:-2},true,{},0,p=>{attempts.push(p);return peer.send(p)},()=>{})
  const g={match:m,player:{s:0,v:25,alive:true,hits:0,landings:0},time:0,skipped:0,score:0,warps:0}
  m.passenger=new PassengerLink(m,()=>g,{second(){},driver(){}})
  g.sideDriver={friend:{nick:'Rider 2'}}
  const tick=t=>{g.time=t/1000;g.player.s=t/40;m.update(g,1/120,t)}
  return {wire,attempts,peer,c,m,g,tick}
}

test('Hotspot QR admits the same healthy game bytes and drops only replaceable motion above the soft ceiling',()=>{
  const {peer,c,wire}=rig(),alternate=[]
  const lan={open:true,dataChannel:{bufferedAmount:0},send:s=>alternate.push(s)}
  const moving=[{type:'state',done:false,car:{s:41}},{type:'cityPose',street:null,car:[1,400]}]
  const priority=[{type:'ping',t:3000},{type:'pong',t:3000,clock:4011},{type:'state',done:true},
    {type:'cityPose',street:{seq:1},car:[1,450]},{type:'tandem',inputs:[7,12],ack:2},
    {type:'bump',seq:7},{type:'away',seq:2,away:true}]
  for(const p of [...moving,...priority]){
    assert(peer.send(p));assert(sendPacket(lan,p))
  }
  assert.deepEqual(wire,alternate)
  c.bufferedAmount=4096
  assert(peer.send(moving[0]))
  c.bufferedAmount=4097
  let encodes=0
  for(const p of moving)assert.equal(peer.send({...p,toJSON(){encodes++;return p}}),false)
  assert.equal(encodes,0)
  for(const p of priority)assert(peer.send(p))
  assert.deepEqual(wire.slice(-priority.length),priority.map(p=>JSON.stringify(p)))
  c.bufferedAmount=65537
  for(const p of priority)assert.equal(peer.send(p),false)
})

test('direct road does not rebuild rejected motion each physics tick or credit it to its clock',()=>{
  const {c,m,g,tick,wire,attempts}=rig()
  tick(0)
  const sent=m.mine
  c.bufferedAmount=8192
  for(let i=1;i<=120;i++)tick(i*1000/120)
  assert.equal(attempts.length-1,20)
  assert.equal(wire.length,1)
  assert.equal(m.mine,sent)
  assert.equal(m.lastSend,0)
  // Warp immediately even if an earlier motion attempt used this deadline.
  g.warps=1;m.lastSend=-Infinity
  tick(1008);assert.equal(attempts.at(-1).time,1008)
  c.bufferedAmount=0;tick(1016)
  const packet=JSON.parse(wire.at(-1))
  assert.deepEqual([packet.time,packet.car.s,packet.warps],[1016,1016/40,1])
  assert.equal(m.lastSend,1016)
})

test('a guest passenger still joins promptly; ordinary motion, warp, immunity and detach keep their own meaning',()=>{
  const {c,m,g,tick,wire,attempts}=rig()
  m.host=false;c.bufferedAmount=9000;tick(1000)
  g.companion={player:{...g.player,s:11},warps:0,match:{}}
  tick(1008);c.bufferedAmount=0;tick(1016)
  assert.equal(JSON.parse(wire[0]).mate.who.nick,'Rider 2')
  c.bufferedAmount=9000;tick(1064);tick(1072)
  assert.equal(attempts.at(-1).time,1064)
  g.companion.warps=1;tick(1080)
  g.companion.match.localSafeUntil=1200;tick(1088)
  g.companion=null;tick(1096)
  assert.deepEqual(attempts.slice(-3).map(p=>[p.time,p.mate?.warp,!!p.mate?.safe]),
    [[1080,1,false],[1088,1,true],[1096,undefined,false]])
})

test('one minute of QR motion on a draining queue preserves ping space and sends only current movement',()=>{
  const {peer,c,tick,wire,attempts}=rig()
  let max=0,poses=0,pings=0,now=0
  c.send=raw=>{
    const packet=JSON.parse(raw)
    if(packet.type==='state'){
      poses++
      assert.equal(packet.time,Math.round(now),'no delayed replay of old poses')
    }else if(packet.type==='ping')pings++
    c.bufferedAmount+=Buffer.byteLength(raw);max=Math.max(max,c.bufferedAmount)
    wire.push(raw)
  }
  for(let i=0;i<120*60;i++){
    now=i*1000/120
    c.bufferedAmount=Math.max(0,c.bufferedAmount-15) // modeled drain: 1,800 bytes/s
    tick(now)
    if(i%120===119)peer.send({type:'ping',t:Math.round(now)})
  }
  assert.equal(pings,60)
  assert(poses>250&&poses<1200,'congestion sheds only replaceable frames, not all motion')
  assert.equal(attempts.length,1200)
  assert(max<4700,'no queue growth to the control ceiling')
})
