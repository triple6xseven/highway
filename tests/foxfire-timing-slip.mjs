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
  browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:
    process.platform==='win32'?{channel:'chromium'}:{})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/timing-slip-fixture',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/desktop.css"><div id="hud" class="passRoad"><div id="angleMeter" hidden><span>0°</span><i><b class="slipMotion"><em></em></b></i><small hidden></small></div></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">'}))
  const p=await ctx.newPage()
  await p.goto(url+'timing-slip-fixture')
  const states=await p.evaluate(async()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    const {passBoards}=await import('/src/pass-boards.js')
    const {passes,selectPass,tougeLength}=await import('/src/touge-track.js')
    const {climbs,crest}=await import('/src/city/climbs.js')
    const {ridgePoint}=await import('/src/city/ridge-road.js')
    const {driftGauge}=await import('/src/drift-gauge.js')
    const {passSlide}=await import('/src/pass-slide.js')
    const fox=passes.findIndex(([name])=>name==='Foxfire Steps')
    const saved={nick:'Driver',quickMode:'solo',showLeader:false}
    let g
    const board=passBoards(saved,()=>g,()=>{})
    const chip=document.getElementById('descentChip')
    const sample=()=>[chip.querySelector('.stageTag small').textContent,chip.firstElementChild.lastElementChild.textContent]
    const begin=(index=fox,city=false)=>{
      selectPass(index)
      document.getElementById('hud').classList.toggle('city',city)
      g={city,time:0,hits:0,handling:'sport',warps:0,course:city?null:{direction:1},pass:{event:'practice'},
        player:{s:0,slip:0,variant:0},resetChain(){}}
      if(city){
        Object.assign(g.player,ridgePoint(climbs[index],crest))
        g.player.azimuth+=Math.PI
      }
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
    const paintGauge=driftGauge(document.getElementById('angleMeter'),saved)
    window.scoreFixture=(scenario)=>{
      const city=scenario==='city',foxfire=scenario==='foxfire'
      begin(foxfire?fox:0,city)
      const run=board.run
      g.player.slip=.27
      Object.assign(run,{elapsed:1799999,waiting:false,valid:true,slideState:passSlide.clean})
      board.render(g)
      return (score,wall,practice=false)=>{
        Object.assign(run,{score,multiplier:3.76,wallUntil:wall?g.time+1:g.time-1,valid:!practice})
        board.render(g)
        paintGauge(g,true,run)
      }
    }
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
  for(const [width,height] of [[1194,552],[896,414],[667,375],[568,320],[320,568],[375,667],[414,896]]){
    await p.setViewportSize({width,height})
    for(const scenario of ['foxfire','standalone','city']){
      const result=await p.evaluate(({scenario,width,height})=>{
        const paint=window.scoreFixture(scenario),chip=document.getElementById('descentChip')
        const meter=document.getElementById('passMeter'),pill=document.querySelector('#angleMeter .cleanDrift')
        const current=chip.querySelector(':scope > strong')
        const best=[...chip.querySelectorAll(':scope > div b')],times=[...chip.querySelectorAll(':scope > div em')]
        const rect=el=>el.getBoundingClientRect()
        const vector=el=>{const b=rect(el);return [b.x,b.y,b.width,b.height]}
        const glyph=el=>{const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect()}
        const dimensions=()=>[chip,meter,...['passRanks','restartClimb'].map(id=>document.getElementById(id))].map(vector)
        // Font ascent/descent rectangles overlap slightly across compact
        // lines, even when the element line boxes and printed digits do not.
        const crosses=(a,b)=>a&&b&&a.width>0&&b.width>0&&a.left<b.right-.5&&a.right>b.left+.5
        const off=(b,x)=>b.left<x.left-.5||b.right>x.right+.5||b.top<x.top-.5||b.bottom>x.bottom+.5
        const viewport={left:0,top:0,right:width,bottom:height}
        const results=[]
        let reference
        const gaugeReferences=new Map()
        for(const [score,wall,practice] of [[8,false,false],[999,false,false],[1000,false,false],
          [99999,false,false],[100000,false,false],[999999,false,false],[999999,true,false],[999999,true,true]]){
          paint(score,wall,practice)
          // Provide the most demanding legal comparison strings without
          // publishing fictional scores to a service or waiting 30 minutes.
          best.forEach(e=>e.textContent=score.toLocaleString('en-US'))
          times.forEach(e=>e.textContent='30:00.000')
          const layout=dimensions()
          reference??=layout
          const shifts=layout.map((v,i)=>Math.max(...v.map((q,j)=>Math.abs(q-reference[i][j]))))
          if(shifts.some(v=>v>.5))results.push({score,wall,practice,shifts,layout,reference})
          if(current.textContent!==score.toLocaleString('en-US')+' pts')results.push({score,wrongText:current.textContent})
          const frame=rect(chip),labels=[current,...best,...times].map(glyph).filter(b=>b.width>0&&b.height>0)
          if(labels.some(b=>off(b,frame)))results.push({score,clipped:labels.map(b=>b.toJSON()),frame:frame.toJSON()})
          if(crosses(...best.map(glyph))||crosses(...times.map(glyph)))results.push({score,columnsOverlap:true})
          if(pill.hidden||pill.classList.contains('wall')!==wall)results.push({score,wrongWallState:wall})
          if(!gaugeReferences.has(wall))gaugeReferences.set(wall,vector(pill))
          if(vector(pill).some((q,j)=>Math.abs(q-gaugeReferences.get(wall)[j])>.5))results.push({score,pillMoved:true})
          if(off(rect(pill),viewport))results.push({score,pillOutside:rect(pill).toJSON()})
        }
        return results
      },{scenario,width,height})
      assert.deepEqual(result,[],`${scenario} ${width}×${height}: score growth and Practice must not resize the HUD`)
    }
  }
  console.log('Foxfire timing and 21 standalone, City and compact score layouts: 8–999,999 points keep the timing card and actions fixed through Practice.')
}finally{await browser?.close();await server.close()}
