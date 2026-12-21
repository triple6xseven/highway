import test from 'node:test'
import assert from 'node:assert/strict'
import {RideStages} from '../src/ride-stages.js'
import {extendedLog} from '../src/ride-trace.js'
import {columns,spikeColumns,summaryColumns,version} from '../diagnostics/format.js'

function clock(t){
  let time=0
  t.mock.method(performance,'now',()=>time)
  const tracker=new RideStages(0)
  return {tracker,set:(n)=>time=n,
    frame(start,stages=[],kind=1,tail=0,ride=0,airborne=false){
      time=start
      tracker.begin(start)
      for(let i=0;i<=10;i++){time+=stages[i]??0;tracker.mark(i)}
      time+=tail
      tracker.end(kind,ride,airborne)
    },
    first:()=>tracker.report('a6b4ce70').spans[0]
  }
}

test('A 709 ms draw gap attributes the previous callback rather than its later submission',t=>{
  const {frame,first}=clock(t),a=[]
  a[5]=654;a[7]=26
  frame(400,a)
  frame(1109,[1,5,0,0,0,0,0,7,0,1,0])
  const s=first()
  assert.equal(s.drawGapMs,709)
  assert.equal(s.previousDraw.workMs,680)
  assert.equal(s.previousDraw.stages.renderSubmit,26)
  assert.equal(s.outsideMaxMs,29)
  assert.deepEqual(s.dominant,{callback:'previousDraw',stage:'cockpitPrep',ms:654})
  assert.equal(s.currentDraw.stages.renderSubmit,7)
})

test('local frame detail labels Hangar plane gaps without changing ordinary rows',t=>{
  const {frame,tracker}=clock(t)
  frame(100)
  frame(165,[],1,0,3,true)
  frame(245)
  const rows=tracker.report('preview').spans
  assert.equal(rows[1].hangarRide,3)
  assert.equal(rows[1].airborne,true)
  assert.ok(!('hangarRide' in rows[0]))
  assert.ok(!('airborne' in rows[0]))
})

test('local frame detail labels external HUD and viewport tasks without charging them twice',t=>{
  const {frame,tracker,set}=clock(t)
  tracker.hudReflow(8) // no prior draw
  frame(100)
  tracker.hudReflow(3.2)
  frame(140,[],2)
  tracker.hudReflow(1.7)
  tracker.viewportResize(8.5)
  set(230);tracker.begin(230)
  tracker.viewportResize(25) // runs inside a measured callback
  tracker.end(1)
  frame(310)
  const [record,next]=tracker.report('preview').spans
  assert.deepEqual(record.outsideGameTasks,{
    hudReflow:{count:2,totalMs:4.9,maxMs:3.2},
    viewportResize:{count:1,totalMs:8.5,maxMs:8.5}
  })
  assert.equal(record.skippedCallbacks,1)
  assert.equal(record.outsideMaxMs,90)
  assert.ok(!('outsideGameTasks' in next))
})

test('Isolated input, adaptation and real FPS tail hitches have separate names',t=>{
  for(const [index,name] of [[1,'inputAndAudio'],[4,'adaptAndResize'],[8,'drawStatsOverlay'],[11,'fpsTail']]){
    const {frame,first}=clock(t),a=[]
    if(index<11)a[index]=330
    frame(300,a,1,index===11?330:0)
    frame(646)
    assert.deepEqual(first().dominant,{callback:'previousDraw',stage:name,ms:330})
    assert.equal(first().outsideMaxMs,16)
    t.mock.restoreAll()
  }
})

test('Queue poll, capture sampling and fence subtract from their parents rather than double count',t=>{
  const {tracker,set,frame,first}=clock(t)
  set(100);tracker.begin(100)
  set(240);tracker.queue(140)
  set(281);tracker.sample(41)
  set(284);tracker.mark(0)
  for(let i=1;i<=9;i++)tracker.mark(i)
  set(332);tracker.queue(48,true)
  set(338);tracker.mark(10)
  set(340);tracker.end(1)
  frame(352)
  const s=first()
  assert.deepEqual(s.previousDraw.stages,{diagnosticsStart:3,diagnosticsEnd:6,fpsTail:2,queuePoll:140,queueFence:48,captureSample:41})
  assert.equal(Object.values(s.previousDraw.stages).reduce((a,b)=>a+b),s.previousDraw.workMs)
  assert.deepEqual(s.dominant,{callback:'previousDraw',stage:'queuePoll',ms:140})
})

test('Keeps the largest paced skip and outside interval, not a gap across idle',t=>{
  const {tracker,frame,first}=clock(t)
  frame(120,[0,0,1,0,0,0,0,1])
  frame(142,[0,0,1,0,0,0,0,0,0,0,7],2)
  frame(155,[0,0,76],2)
  frame(240)
  assert.equal(first().skippedCallbacks,2)
  assert.equal(first().outsideMaxMs,20)
  assert.deepEqual(first().dominant,{callback:'largestSkip',stage:'simulation',ms:76})
  assert.equal(first().largestSkip.atMs,155)
  frame(250,[],0)
  frame(900)
  tracker.breakDraw()
  frame(2800)
  assert.equal(tracker.report('local').spans.length,1,'menu, visibility and pause may not invent hitches')
  for(let i=1,now=2800;i<=30;i++)frame(now+=50+i*10)
  const kept=tracker.report('local').spans.map(s=>s.drawGapMs)
  assert.deepEqual(kept,[350,340,330,320,310,300,290,280])
})

test('Downhill section construction and warm slices are separate from remaining submit time',t=>{
  const {tracker,set,frame,first}=clock(t)
  tracker.downhillBuild(99,false) // no callback yet
  set(100);tracker.begin(100)
  tracker.downhillBuild(4,true) // outside the render bracket
  for(let i=0;i<=6;i++)tracker.mark(i)
  set(141);tracker.downhillBuild(41,false)
  set(144);tracker.downhillBuild(3,true)
  set(152);tracker.mark(7)
  tracker.downhillBuild(7,true) // after the submit bracket
  tracker.end(1)
  frame(160)
  const {previousDraw,dominant}=first()
  assert.deepEqual(previousDraw.stages,{renderSubmit:8,downhillSectionBuild:41,downhillSectionWarm:3})
  assert.equal(Object.values(previousDraw.stages).reduce((a,b)=>a+b),previousDraw.workMs)
  assert.deepEqual(dominant,{callback:'previousDraw',stage:'downhillSectionBuild',ms:41})
})

function stub(t,key,value){
  const before=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>before?Object.defineProperty(globalThis,key,before):Reflect.deleteProperty(globalThis,key))
}
test('Help frame detail stays in the tab, copies before/after v8 acknowledgement and can be selected without Clipboard',async t=>{
  const nodes=new Map(),posts=[],copies=[]
  const create=()=>({hidden:false,value:'',style:{},textContent:'',addEventListener(){},setAttribute(){},
    append(...children){for(const child of children)nodes.set(child.id,child)},remove(){nodes.delete(this.id)},
    focus(){this.focused=true},select(){this.selected=true}})
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{...create(),id})
    return nodes.get(id)
  }
  stub(t,'document',{getElementById:node,createElement:create})
  stub(t,'addEventListener',()=>{})
  stub(t,'localStorage',{getItem:()=>1})
  stub(t,'innerWidth',896);stub(t,'innerHeight',414);stub(t,'devicePixelRatio',2)
  stub(t,'matchMedia',()=>({matches:false}))
  stub(t,'__RIDE_BUILD__','a6b4ce70')
  let deny=false,waitCopy=false,releaseCopy
  stub(t,'navigator',{userAgent:'test',onLine:true,clipboard:{async writeText(text){
    if(deny)throw Error('clipboard denied')
    if(waitCopy)await new Promise(resolve=>{releaseCopy=resolve})
    copies.push(text)
  }}})
  stub(t,'fetch',async(_endpoint,{body})=>{
    posts.push(body)
    return {ok:posts.length>1,async json(){return {stored:true,serial:15}}}
  })
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const game={player:{},city:false}
  const read=()=>({state:[],details:[],audio:{},transport:{sent:0,skipped:0},
    extra:{g:game,settings:{graphics:{}},area:()=>'Highway',slide:()=>false}})
  const session=()=>({changed(){},add(){},summary:()=>({})})
  class Times{bins=new Float64Array(501)}
  const ui=extendedLog(read,()=>{},session,Times)
  assert(!nodes.has('serverRideDetail'))
  assert(!ui.current)
  node('serverRecord').onclick()
  assert(!nodes.has('serverRideDetail'),'do not add any detail UI while driving')
  const s=ui.current.timing
  s.begin(1000)
  now=1600
  s.mark(1)
  s.end(1)
  now=1630
  s.begin(1630);s.end(1)
  node('serverRecord').onclick()
  const copy=node('serverRideDetail')
  await copy.onclick()
  assert.equal(posts.length,0)
  const parse=text=>{
    assert(text.startsWith('Highway frame timing v1\n'))
    return JSON.parse(text.slice(text.indexOf('\n')+1))
  }
  const pre=parse(copies[0])
  assert.equal(pre.log,null)
  assert.equal(pre.build,'a6b4ce70')
  assert.equal(pre.spans[0].dominant.ms,600)
  await node('serverRecord').onclick()
  assert.match(node('serverRideStatus').textContent,/Upload failed/)
  waitCopy=true
  const delayedCopy=copy.onclick()
  await node('serverRecord').onclick()
  assert.match(node('serverRideStatus').textContent,/Log #15 saved/)
  waitCopy=false
  releaseCopy()
  await delayedCopy
  assert.match(node('serverRideStatus').textContent,/Log #15 saved/,
    'A delayed clipboard completion must not erase the inbox receipt')
  assert.equal(parse(copies[1]).log,null,'Clipboard text reflects the instant the user clicked')
  assert.match(node('serverRideDetailStatus').textContent,/copy again to include Log #15/i)
  assert.equal(posts.length,2)
  assert.equal(posts[0],posts[1],'retry uses the original v8 bytes and receipt')
  const [meta,rows,spikes,...extra]=posts[0].split('\n').map(JSON.parse)
  assert.equal(meta[0],version)
  assert.equal(meta[3].length,summaryColumns.length)
  assert.equal(rows[0].length,columns.length)
  assert(spikes.every(row=>row.length===spikeColumns.length))
  assert.equal(extra.length,0)
  await copy.onclick()
  const post=parse(copies[2])
  assert.equal(post.log,15)
  assert.deepEqual(post.spans,pre.spans)
  assert(!copies[2].includes(meta[1]),'random upload token is not included in the companion')
  deny=true
  await copy.onclick()
  assert.deepEqual(parse(node('serverRideDetailText').value),post)
  assert(node('serverRideDetailText').selected)
  assert.match(node('serverRideStatus').textContent,/Log #15 saved/)
  assert.match(node('serverRideDetailStatus').textContent,/Select and copy/)
  assert.equal(posts.length,2,'viewing the supplemental report never posts')
  deny=false
  waitCopy=true
  const staleCopy=copy.onclick()
  node('serverRecord').onclick()
  releaseCopy()
  await staleCopy
  assert.match(node('serverRideStatus').textContent,/Recording locally/)
  assert(!nodes.has('serverRideDetail')&&!nodes.has('serverRideDetailText')&&!nodes.has('serverRideDetailStatus'))
  node('serverRecord').onclick()
  node('serverDiscard').onclick()
  assert(!nodes.has('serverRideDetail'))
})
