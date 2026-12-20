import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fpsMeter,meterDock,meterPace} from '../src/fps-meter.js'

test('reports the live graphics ceiling, distinguishing adaptive and fixed 30',()=>{
  assert.deepEqual(meterPace({profile:'auto',target:0,requested:0}),['profile','Auto · Display pace'])
  assert.deepEqual(meterPace({profile:'saver',target:30,requested:30}),['profile','Saver · 30 cap'])
  assert.deepEqual(meterPace({profile:'custom',target:30,requested:30}),['profile','Custom · 30 cap'])
  assert.deepEqual(meterPace({profile:'ultra',target:30,requested:0}),['adaptive','Adaptive · 30 cap'])
  assert.deepEqual(meterPace({profile:'high',target:60,requested:60,peer:30}),['shared','Shared · 30 cap'])
  assert.deepEqual(meterPace({profile:'high',target:30,requested:60,peer:60}),['adaptive','Adaptive · 30 cap'])
})

test('counts drawn intervals on the real clock, never samples an opt-out or paused meter',()=>{
  const output={hidden:true,firstElementChild:{},lastElementChild:{},dataset:{}}
  let samples=0
  const fps=fpsMeter(output,()=>{++samples;return {profile:'auto',target:30,requested:0}})
  fps.draw(1000)
  assert.equal(samples,0)
  fps.show(true)
  assert.equal(output.firstElementChild.textContent,'— FPS')
  assert.equal(output.lastElementChild.hidden,true)
  for(const ms of [1000,1200,1400,1600])fps.draw(ms)
  assert.equal(output.firstElementChild.textContent,'5 FPS')
  assert.equal(output.lastElementChild.textContent,'Adaptive · 30 cap')
  assert.equal(samples,1)
  fps.show(false)
  fps.draw(123456)
  assert.equal(samples,1)
  fps.show(true)
  fps.draw(123500)
  assert.equal(output.firstElementChild.textContent,'— FPS')
  fps.draw(124100)
  assert.equal(output.firstElementChild.textContent,'2 FPS')
  assert.equal(samples,2)
})

test('a long visible stall is a real sample, but a foreground reset excludes hidden time',()=>{
  const output={hidden:true,firstElementChild:{},lastElementChild:{},dataset:{}}
  const fps=fpsMeter(output,()=>({profile:'eco',target:0,requested:0}))
  fps.show(true)
  fps.draw(100)
  fps.draw(1100)
  assert.equal(output.firstElementChild.textContent,'1 FPS')
  fps.draw(3850)
  assert.equal(output.firstElementChild.textContent,'<1 FPS')
  fps.reset()
  fps.draw(23000)
  assert.equal(output.firstElementChild.textContent,'— FPS')
  for(let i=1;i<=30;i++)fps.draw(23000+i*20)
  assert.equal(output.firstElementChild.textContent,'50 FPS')
})

test('docks the readout without moving the nearby radio or online card',()=>{
  const box={left:726,top:82,width:120,height:36}
  const safe={left:50,top:14,right:846,bottom:385}
  const radio={left:714,top:60,right:768,bottom:94}
  const room={left:721,top:99,right:846,bottom:147}
  const tools={left:600,top:14,right:846,bottom:56}
  assert.deepEqual(meterDock(box,safe,[]),[726,82])
  assert.deepEqual(meterDock(box,safe,[radio]),[726,99])
  assert.deepEqual(meterDock(box,safe,[radio,room,tools]),[726,152])
  assert.equal(meterDock(box,safe,[safe]),null)
})

test('preserves a clear centered portrait online anchor instead of favoring the right edge',()=>{
  const box={left:147,top:763,width:120,height:36}
  const safe={left:16,top:20,right:398,bottom:872}
  assert.deepEqual(meterDock(box,safe,[],false),[147,763])
})
