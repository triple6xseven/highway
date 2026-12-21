import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'

function lobby(t){
  t.mock.timers.enable({apis:['setTimeout']})
  let nick='Sky'
  const link=new LanLink({
    onOpen(){},onClose(){},request(){},extraRequest(){},joined(){},
    // The departure handler reopens the lobby, sends the profile and
    // syncs rules; all three ask to refresh before LanLink returns.
    left(){link.setLobby(true);link.refreshPreview();link.refreshPreview()},
    preview:()=>({driver:{nick},rules:{length:-2}})
  })
  link.host=true
  link.peer={destroy(){}}
  t.after(()=>link.close())
  function channel(peer){
    const ch=Object.assign(new EventEmitter(),{
      peer,open:true,packets:[],
      send(raw){this.packets.push(JSON.parse(raw))},
      close(){if(this.open){this.open=false;this.emit('close')}},
      knock(){this.emit('data',JSON.stringify({type:'knock',party:1,data:{nick:peer}}))}
    })
    link.watch(ch);ch.emit('open')
    return ch
  }
  function admit(id){const ch=channel(id);ch.knock();link.accept();return ch}
  const a=admit('a'),b=admit('b'),observer=channel('spectator')
  return {link,a,b,observer,channel,rename:name=>{nick=name;link.refreshPreview()}}
}

test('a departure sends one new room card, not one per lobby callback',t=>{
  const {link,a,b,observer}=lobby(t)
  b.close()
  assert.equal(link.link,a)
  assert.deepEqual(observer.packets.map(p=>p.data.size),[3,2])
})

test('a busy preview channel gets only the latest vacancy and profile after it drains',t=>{
  const {link,a,b,observer,rename}=lobby(t)
  observer.bufferSize=17
  b.close()
  rename('New name')
  assert.equal(observer.packets.length,1)
  observer.bufferSize=0
  t.mock.timers.tick(1000)
  assert.deepEqual(observer.packets.map(p=>[p.data.size,p.data.driver.nick]),[[3,'Sky'],[2,'New name']])
  assert.equal(link.link,a)
})

test('a refreshing preview never removes an admitted seat or sends it a room card',t=>{
  const {link,b,observer}=lobby(t)
  observer.bufferSize=17
  b.close()
  observer.bufferSize=0
  observer.knock()
  link.accept()
  t.mock.timers.tick(1000)
  assert.deepEqual(link.seats,[1,2])
  assert.deepEqual(observer.packets.map(p=>p.type),['preview','allow'])
})

test('a pending knock survives a retry even if its preview queue is still busy',t=>{
  const {link,b,observer}=lobby(t)
  observer.bufferSize=17
  b.close()
  observer.knock()
  t.mock.timers.tick(1000)
  assert.equal(link.requested,observer)
  assert.equal(observer.open,true)
  assert.deepEqual(link.seats,[1])
  observer.bufferSize=0
  link.accept()
  assert.deepEqual(link.seats,[1,2])
})

test('after one failed retry only the idle observer is retired; it can reconnect',t=>{
  const {link,a,b,observer,channel}=lobby(t)
  observer.bufferSize=17
  b.close()
  t.mock.timers.tick(1000)
  assert.equal(observer.open,false)
  assert.equal(link.link,a)
  assert.deepEqual(link.seats,[1])
  const replacement=channel('spectator')
  assert.equal(replacement.packets[0].data.size,2)
})
