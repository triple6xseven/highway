import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Use the shipped HUD, scoring and local boards, but advance the car one
// metre per sample: finish comparisons don't depend on a GPU or a ghost.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/timing-slip-fixture',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><div id="hud" class="passRoad"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">'}))
  const p=await ctx.newPage()
  await p.goto(url+'timing-slip-fixture')
  const states=await p.evaluate(async()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    const {passBoards}=await import('/src/pass-boards.js')
    const {passes,selectPass,tougeLength}=await import('/src/touge-track.js')
    const fox=passes.findIndex(([name])=>name==='Foxfire Steps')
    const saved={nick:'Driver',quickMode:'solo',showLeader:false}
    let g
    const board=passBoards(saved,()=>g,()=>{})
    const chip=document.getElementById('descentChip')
    const sample=()=>[chip.querySelector('.stageTag small').textContent,chip.firstElementChild.lastElementChild.textContent]
    const begin=(index=fox)=>{
      selectPass(index)
      g={time:0,hits:0,handling:'sport',warps:0,course:{direction:1},pass:{event:'practice'},
        player:{s:0,slip:0,variant:0},resetChain(){}}
      board.tick(g);board.render(g)
    }
    const finish=dt=>{
      begin()
      for(let s=1;s<=tougeLength;s++){g.time+=dt;g.player.s=s;board.tick(g)}
      board.render(g)
      return sample()
    }
    begin(0)
    const other=!chip.classList.contains('foxfire')&&chip.querySelector('.stageTag').hidden
    begin()
    const ready=sample()[0]
    g.time=.02;g.player.s=1;board.tick(g);board.render(g)
    const timed=sample()[0]
    // A jumped timing line is unranked, not a lost record.
    g.time+=.02;g.player.s+=3;board.tick(g);board.render(g)
    const practice=sample()[0]
    for(let s=g.player.s+1;s<=tougeLength;s++){g.time+=.02;g.player.s=s;board.tick(g)}
    board.render(g)
    const unranked=sample(),first=finish(.02),tied=finish(.02),slower=finish(.03),pb=finish(.015)
    chip.click()
    const folded=chip.querySelector('.stageTag').getBoundingClientRect().width===0
    chip.click();board.render(g)
    return {other,ready,timed,practice,unranked,first,tied,slower,pb,folded}
  })
  assert.equal(states.other,true)
  assert.equal(states.ready,'Ready')
  assert.equal(states.timed,'Timed')
  assert.equal(states.practice,'Practice')
  assert.deepEqual(states.unranked,['Practice','Not ranked'])
  assert.deepEqual(states.first,['Finish','First time'])
  assert.deepEqual(states.tied,['Finish','Tied PB'])
  assert.deepEqual(states.slower,['Finish','+23.990 s'])
  assert.deepEqual(states.pb,['Time PB','−11.995 s'])
  assert.equal(states.folded,true)
  await p.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[896,414],[667,375],[568,320],[320,568],[375,667],[414,896]]){
    await p.setViewportSize({width,height})
    const overlap=await p.evaluate(()=>{
      const chip=document.getElementById('descentChip'),frame=chip.getBoundingClientRect()
      // Worst-case dimensions: longest permitted times, drift and margin.
      chip.querySelector(':scope > strong').textContent='999,999 pts'
      chip.firstElementChild.firstElementChild.textContent='30:00.000'
      chip.firstElementChild.lastElementChild.textContent='+29:45.500'
      chip.querySelectorAll('em').forEach(e=>e.textContent='30:00.000')
      const boxes=[...chip.querySelectorAll('.stageTag b,.stageTag small,:scope > span:first-child > *,em,:scope > strong')].map(e=>{
        const range=document.createRange();range.selectNodeContents(e);return range.getBoundingClientRect()
      })
      if(boxes.some(b=>!b.width||b.left<frame.left||b.right>frame.right||b.top<frame.top||b.bottom>frame.bottom))return 'clipped'
      for(const [i,a] of boxes.entries())for(let j=i+1;j<boxes.length;j++){
        const b=boxes[j]
        if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)return ['overlap',i,j,a.toJSON(),b.toJSON()]
      }
      return null
    })
    assert.equal(overlap,null,width+'x'+height)
  }
  console.log('Foxfire slip: ready, timing, unranked finish, four finish comparisons, route isolation, fold, six phone layouts passed.')
}finally{await browser?.close();await server.close()}
