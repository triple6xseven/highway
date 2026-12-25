import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fpsMeter,meterDock,meterPace,savedMeterMode} from '../src/fps-meter.js'

test('preserves legacy boolean preferences and explicit number-only',()=>{
  assert.equal(savedMeterMode({}),'off')
  assert.equal(savedMeterMode({meter:false,meterMode:'number'}),'off')
  assert.equal(savedMeterMode({meter:true}),'detail')
  assert.equal(savedMeterMode({meter:true,meterMode:'detail'}),'detail')
  assert.equal(savedMeterMode({meter:true,meterMode:'number'}),'number')
})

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
  fps.show('detail')
  assert.equal(output.firstElementChild.textContent,'— FPS')
  assert.equal(output.lastElementChild.hidden,true)
  for(const ms of [1000,1200,1400,1600])fps.draw(ms)
  assert.equal(output.firstElementChild.textContent,'5 FPS')
  assert.equal(output.lastElementChild.textContent,'Adaptive · 30 cap')
  assert.equal(samples,1)
  fps.show('off')
  fps.draw(123456)
  assert.equal(samples,1)
  fps.show('detail')
  fps.draw(123500)
  assert.equal(output.firstElementChild.textContent,'— FPS')
  fps.draw(124100)
  assert.equal(output.firstElementChild.textContent,'2 FPS')
  assert.equal(samples,2)
})

test('a long visible stall is a real sample, but a foreground reset excludes hidden time',()=>{
  const output={hidden:true,firstElementChild:{},lastElementChild:{},dataset:{}}
  const fps=fpsMeter(output,()=>({profile:'eco',target:0,requested:0}))
  fps.show('number')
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

test('number-only measures FPS without reading or retaining a previous cap',()=>{
  const output={hidden:true,firstElementChild:{},lastElementChild:{},dataset:{}}
  let reads=0
  const fps=fpsMeter(output,()=>{++reads;return {profile:'ultra',requested:0,target:30}})
  fps.show('detail')
  fps.draw(0)
  fps.draw(600)
  assert.equal(output.dataset.pace,'adaptive')
  assert.equal(output.lastElementChild.textContent,'Adaptive · 30 cap')
  fps.show('number')
  assert.equal(output.dataset.mode,'number')
  assert.equal(output.dataset.pace,undefined)
  assert.equal(output.lastElementChild.hidden,true)
  assert.equal(output.lastElementChild.textContent,'')
  for(let i=0;i<=30;i++)fps.draw(600+i*20)
  assert.equal(output.firstElementChild.textContent,'50 FPS')
  assert.equal(reads,1)
  fps.show('off')
  assert.equal(output.hidden,true)
  for(let i=0;i<=30;i++)fps.draw(1200+i*20)
  assert.equal(reads,1)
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

test('already-clear mobile anchors skip the candidate grid, including safe-area clamps',()=>{
  const safe={left:47,top:15,right:797,bottom:375}
  const occupied=[{left:60,top:20,right:195,bottom:125},{left:60,top:225,right:210,bottom:375}]
  // Count every grid-construction pass, not elapsed time. The requested
  // point is the unique nearest in-bounds point, so all others cost more.
  let grids=0
  occupied.flatMap=function(...args){grids++;return Array.prototype.flatMap.apply(this,args)}
  assert.deepEqual(meterDock({left:790,top:360,width:100,height:32},safe,occupied),[697,343])
  assert.deepEqual(meterDock({left:330,top:140,width:100,height:32},safe,occupied,false),[330,140])
  assert.equal(grids,0,'clear anchors must not enumerate any obstacles to construct the search grid')
})

test('mobile docking matches the exhaustive layout across widths, safe insets and collisions',()=>{
  // The released exhaustive solver is the behavioral oracle; preserve exact
  // coordinates, null and tie order, not merely the non-overlap result.
  function reference(box,safe,occupied,wide,gap){
    const minX=wide?Math.max(safe.left,(safe.left+safe.right)/2-box.width*.15):safe.left
    const maxX=safe.right-box.width,minY=safe.top,maxY=safe.bottom-box.height
    if(maxX<minX||maxY<minY)return null
    const fit=(n,min,max)=>Math.max(min,Math.min(max,n))
    const xs=new Set([box.left,minX,maxX,...occupied.flatMap(b=>[b.left-box.width-gap,b.right+gap])].map(x=>fit(x,minX,maxX)))
    const ys=new Set([box.top,minY,maxY,...occupied.flatMap(b=>[b.top-box.height-gap,b.bottom+gap])].map(y=>fit(y,minY,maxY)))
    let best=null,score=Infinity
    for(const x of xs)for(const y of ys){
      const cost=Math.abs(x-box.left)+Math.abs(y-box.top)
      if(cost>=score||occupied.some(b=>x<b.right+gap&&x+box.width>b.left-gap&&
        y<b.bottom+gap&&y+box.height>b.top-gap))continue
      score=cost;best=[x,y]
    }
    return best
  }
  let seed=42
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sizes=[[844,390],[390,844],[667,375],[375,667],[568,320],[320,568]]
  for(let i=0;i<2000;i++){
    const [w,h]=sizes[i%sizes.length]
    const safe={left:w>h?47:14,top:14,right:w-(w>h?51:14),bottom:h-21}
    const box={left:w*(random()*1.5-.25),top:h*(random()*1.5-.25),width:14+random()*140,height:15+random()*90}
    const obstacles=Array.from({length:Math.floor(random()*42)},()=>{
      const x=random()*w,y=random()*h
      return {left:x,top:y,right:x+30+random()*110,bottom:y+20+random()*100}
    })
    const wide=random()<.5,gap=4+i%3
    assert.deepEqual(meterDock(box,safe,obstacles,wide,gap),reference(box,safe,obstacles,wide,gap),`scenario ${i}`)
  }
})
