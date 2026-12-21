import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'

function host(t,{rideId}={}){
  t.mock.timers.enable({apis:['setTimeout']})
  const tickets=new Set(['fixture-invite']),requests=[]
  const link=new LanLink({
    onOpen(){},onClose(){},request:driver=>requests.push(driver),
    extraRequest(){},joined(){},
    acceptInvite:ticket=>tickets.delete(ticket),
    preview:()=>({rules:{length:-5},...(rideId==null?{}:{openRide:1,rideId})})
  })
  link.host=true
  link.peer={destroy(){}}
  t.after(()=>link.close())
  function channel(peer){
    const c=Object.assign(new EventEmitter(),{
      peer,open:true,packets:[],dataChannel:{bufferedAmount:0},
      send(raw){this.packets.push(JSON.parse(raw))},
      close(){if(this.open){this.open=false;this.emit('close')}},
      knock(extra={}){this.emit('data',JSON.stringify({type:'knock',party:1,data:{nick:peer},...extra}))}
    })
    link.watch(c)
    c.emit('open')
    return c
  }
  return {link,requests,channel,tickets,setRide:id=>{rideId=id;link.refreshPreview()}}
}
const invite={invitation:'fixture-invite'}
const types=c=>c.packets.map(p=>p.type)

test('an invited driver gets exactly one allow after a short queue stall',t=>{
  const {link,requests,channel,tickets}=host(t)
  const guest=channel('invited'),other=channel('other')
  guest.dataChannel.bufferedAmount=66000
  guest.knock(invite)
  assert.equal(guest.open,true)
  assert.equal(link.requested,guest)
  assert.equal(tickets.size,0)
  assert.deepEqual(link.seats,[])
  assert.deepEqual(requests,[])
  other.knock(invite)
  assert.equal(types(other).at(-1),'busy')
  guest.dataChannel.bufferedAmount=0
  link.accept()
  link.accept()
  assert.deepEqual(types(guest),['preview'])
  t.mock.timers.tick(1000)
  assert.deepEqual(types(guest),['preview','allow'])
  assert.deepEqual(link.seats,[1])
  assert.equal(link.link,guest)
  t.mock.timers.tick(31000)
  assert.deepEqual(types(guest),['preview','allow'])
})

test('a queue still full at the retry releases the seat without restoring the invite',t=>{
  const {link,requests,channel,tickets}=host(t)
  const guest=channel('guest')
  guest.bufferSize=17
  guest.knock(invite)
  assert.equal(guest.open,true)
  t.mock.timers.tick(1000)
  assert.equal(guest.open,false)
  assert.equal(tickets.size,0)
  assert.deepEqual(link.seats,[])
  const next=channel('guest')
  next.knock(invite)
  t.mock.timers.tick(1000)
  assert.equal(link.requested,next)
  assert.equal(requests.at(-1)?.nick,'guest')
  assert.deepEqual(types(next),['preview'])
  link.accept()
  assert.deepEqual(types(next),['preview','allow'])
})

test('a new request on the same channel does not inherit the previous approval',t=>{
  const {link,requests,channel}=host(t)
  const guest=channel('guest')
  guest.bufferSize=17
  guest.knock(invite)
  guest.bufferSize=0
  link.decline()
  guest.knock(invite)
  t.mock.timers.tick(1000)
  assert.equal(link.requested,guest)
  assert.equal(requests.at(-1)?.nick,'guest')
  assert.deepEqual(types(guest),['preview','deny'])
  assert.deepEqual(link.seats,[])
})

test('an open ride changed while approval is queued refuses the outdated ride',t=>{
  const {link,channel,setRide}=host(t,{rideId:31})
  const guest=channel('guest')
  guest.bufferSize=17
  guest.knock({openRide:1,rideId:31})
  assert.equal(link.requested,guest)
  guest.bufferSize=0
  setRide(32)
  t.mock.timers.tick(1000)
  assert.deepEqual(types(guest),['preview','deny'])
  assert.equal(link.requested,null)
  assert.deepEqual(link.seats,[])
})

test('a late retry after the answer deadline cannot admit a guest',t=>{
  const {link,channel}=host(t)
  const guest=channel('guest')
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  guest.bufferSize=17
  guest.knock(invite)
  guest.bufferSize=0
  // Both timers are overdue after a suspended host tab. Deliver the short
  // retry first, before the queued expiry callback has had a turn.
  now+=31000
  t.mock.timers.tick(1000)
  assert.deepEqual(types(guest),['preview','deny'])
  assert.equal(link.requested,null)
  assert.deepEqual(link.seats,[])
})

test('a failed write without queue pressure is not retried',t=>{
  const {link,channel}=host(t)
  const guest=channel('guest')
  let writes=0
  guest.send=()=>{writes++;throw new Error('transport failed')}
  guest.knock(invite)
  t.mock.timers.tick(1000)
  assert.equal(writes,1)
  assert.equal(guest.open,false)
  assert.deepEqual(link.seats,[])
})
