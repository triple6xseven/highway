import test from 'node:test'
import assert from 'node:assert/strict'
import {installPresence} from '../src/presence.js'

function replace(t,key,value){
  const before=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>before?Object.defineProperty(globalThis,key,before):delete globalThis[key])
}

async function fixture(t){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  class Element extends EventTarget {
    classList={add(){}}
    append(){}
    after(){}
    setAttribute(){}
    getAttribute(){return 'true'}
  }
  const doc=new EventTarget(),menu=new Element(),lan=new Element(),refresh=new Element()
  doc.hidden=false
  doc.createElement=()=>new Element()
  doc.getElementById=id=>({online:menu,lanOnline:lan,methodLan:lan,lanRefresh:refresh})[id]
  replace(t,'document',doc)
  replace(t,'window',new EventTarget())
  replace(t,'navigator',{onLine:true})
  replace(t,'MutationObserver',class{observe(){}disconnect(){}})

  // Select the game's global transport, but never open a network connection.
  replace(t,'location',{origin:'https://triple6xseven.github.io'})
  const circles=[],counts=[]
  let started
  const ready=new Promise(resolve=>started=resolve)
  replace(t,'WebSocket',class{
    readyState=1
    constructor(url){
      const wire=new URL(url).pathname.split('/').at(-1)
      if(wire==='p')circles.push(this)
      else if(wire.startsWith('u'))counts.push(this)
      else assert.fail('Unexpected wire: '+wire)
      if(counts.length&&circles.length)started()
    }
    message(data){this.onmessage({data})}
    close(){this.readyState=3}
    send(){}
  })
  const presence=installPresence({size:1},()=>true,()=>'fixture',()=>true)
  t.after(()=>presence.destroy())
  presence.update('menu')
  await ready
  circles[0].message('ready')
  counts[0].message('ready')
  counts[0].message('["count",3]')
  assert.equal(lan.textContent,'3 online')
  return {presence,doc,counts,circles,refresh,lan}
}

test('global count outage reconnects just the badge, not the healthy friend directory',{timeout:3000},async t=>{
  const {presence,counts,circles,lan}=await fixture(t)
  counts[0].onclose()
  assert.equal(lan.hidden,true)
  assert.equal(circles[0].readyState,1,'Friend links and their pending invitations must survive')
  presence.update('menu')
  assert.equal(counts.length,1,'Screen updates must not bypass backoff')
  t.mock.timers.tick(3000)
  assert.equal(counts.length,2)
  assert.equal(circles.length,1)
  counts[1].message('ready')
  counts[1].message('["count",2]')
  assert.equal(lan.textContent,'2 online')
})

test('global badge retries respect lobby admission, manual refresh and page visibility',{timeout:3000},async t=>{
  const {presence,doc,counts,circles,refresh}=await fixture(t)
  counts[0].onclose()
  presence.update('room',true)
  t.mock.timers.tick(3000)
  assert.equal(counts.length,1,'An admitted driver should not also be counted as browsing')
  presence.update('room',false)
  assert.equal(counts.length,2)
  counts[1].onerror()
  refresh.dispatchEvent(new Event('click'))
  refresh.dispatchEvent(new Event('click'))
  assert.equal(counts.length,3,'Only one immediate retry per failure')
  assert.equal(circles.length,1)
  counts[2].onerror()
  doc.hidden=true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(circles[0].readyState,3)
  t.mock.timers.tick(10000)
  assert.equal(counts.length,3,'No queued retry after switching away')
})
