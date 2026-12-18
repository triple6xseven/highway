import {PassRun,passDivision,passForecast,passEnabled} from './pass-run.js'
import {passes,passIndex,tougeLength} from './touge-track.js'
import {passTable,passTime,recordFinish,emptyTable,readTable,validFinish} from './pass-standings.js'
import {identity} from './city/records.js'
import {weatherName} from './conditions.js'
import './pass-boards.css'

const endpoint=import.meta.env?.VITE_HIGHWAY_RECORDS||'https://highway-link.triple6xseven.workers.dev/records-v1'
const root=document.getElementById('hud')
const get=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const count=n=>Number.isSafeInteger(n)?n.toLocaleString('en-US'):'—'
const scores=(key,n)=>key==='time'?passTime(n):count(n)+' pts'
const best=(table,key)=>table?.[key]?.[0]?.[key]

// Retain only the boards recently on screen. Local and Global are independent.
// One load on approach, one combined finish request, no per-frame traffic.
export function passBoards(saved,game,park,announce){
  const meter=document.createElement('div')
  meter.id='passMeter'
  const chip=document.createElement('button'),ranks=document.createElement('button')
  chip.id='descentChip'
  ranks.id='passRanks'
  chip.hidden=ranks.hidden=true
  ranks.setAttribute('aria-label','Open mountain standings')
  ranks.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 22V3c6-4 9 4 15 0v11c-6 4-9-4-15 0"/><path d="M10 3v10m5-8v10M5 8c6-4 9 4 15 0"/></svg>'
  chip.innerHTML='<span><b></b><small></small></span><strong></strong><div><span>PB <b></b><em></em></span><span>World <b></b><em></em></span></div><i></i>'
  chip.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v4m0 8 3-4m3-2 2-2"/></svg>')
  meter.append(chip,ranks)
  root.append(meter)
  const [clock,points,bests,progress]=chip.children
  const panel=document.createElement('dialog')
  panel.id='descentBoard'
  panel.setAttribute('aria-labelledby','descentTitle')
  panel.innerHTML=`
    <header><div><small id="descentRules"></small><h2 id="descentTitle"></h2></div>
      <button id="leaveDescent" aria-label="Close standings" autofocus><svg><use href="#i-close"/></svg></button>
    </header>
    <div class="passSides" role="group" aria-label="Direction">
      <button data-dir="1">↓ Downhill</button><button data-dir="-1">↑ Uphill</button>
    </div>
    <div class="boardTabs">
      <button data-sort="time">Fastest</button><button data-sort="drift">Drift</button>
      <select id="descentScope" aria-label="Mountain standings filter">
        <option value="all">Global</option><option value="class">My class</option><option value="local">Local</option>
      </select>
    </div>
    <div id="personalSplits"><span>Your best <b></b></span><span>World best <b></b></span></div>
    <ol aria-label="Mountain standings"></ol>
    <footer></footer>`
  document.body.append(panel)
  const list=panel.querySelector('ol'),note=panel.querySelector('footer')
  const splits=get('personalSplits').querySelectorAll('b')
  const scope=get('descentScope')
  let run,owner,active,detail,key='time',prior='',lastDeci=-1
  let lastScore=-1,lastPersonal=-1,lastWorld=-1,lastTime=-1,worldTime=-1
  const cache=new Map()
  const nickname=()=>String(saved.nick||get('nick').value||'Driver').trim()||'Driver'
  function book(index,g,direction){
    const division=passDivision(g),forecast=passForecast(g)
    const id=[passTable(direction),forecast,division,index].join('/')
    if(cache.has(id))return cache.get(id)
    let local=emptyTable()
    try{
      const data=localStorage.getItem('highway.'+id)
      if(data&&data.length<=32000)local=readTable(JSON.parse(data),division)
    }catch{}
    const b={id,index,direction,division,forecast,local,world:null,seq:0,stamp:-Infinity}
    if(cache.size>=8)cache.delete(cache.keys().next().value)
    cache.set(id,b)
    return b
  }
  function refresh(index,direction=1){
    for(const b of cache.values()){
      if(b.index!==index||b.direction!==direction)continue
      b.stamp=-Infinity
      if(b!==detail&&(b!==active||chip.hidden))continue
      if(b.loading)b.changed=true
      else fetchBoard(b)
    }
  }
  async function fetchBoard(b,entry=null,reload=false,pilot=null){
    if(!entry&&(b.loading||performance.now()-b.stamp<(reload?1800:35000)))return
    const seq=++b.seq
    b.loading=true
    b.offline=false
    b.stamp=performance.now()
    try{
      if(!navigator.onLine)throw Error('Offline')
      const r=await fetch(endpoint+'/'+b.id+'?scope=all',{
        ...(entry&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)}),
        signal:AbortSignal.timeout(6000)
      })
      if(!r.ok)throw Error('Standings unavailable')
      const data=await r.json()
      if(!Array.isArray(data?.rows?.time)||!Array.isArray(data?.rows?.drift))throw Error('Invalid board')
      if(seq===b.seq){
        b.filtered=readTable(data.rows,b.division)
        b.world=Array.isArray(data.overall?.time)&&Array.isArray(data.overall?.drift)?
          readTable(data.overall,'all'):null
        if(!b.world)b.offline=true
        if(entry){
          b.failed=false
          announce?.(pilot,b.index,b.direction)
        }
      }
    }catch{
      if(seq===b.seq){b.offline=true;if(entry)b.failed=true}
    }finally{
      if(seq===b.seq){
        b.loading=false
        if(panel.open&&b===detail)draw()
        if(b.changed){
          b.changed=false
          b.stamp=-Infinity
          if((b===detail||b===active&&!chip.hidden)&&navigator.onLine)fetchBoard(b)
        }
      }
    }
  }
  function finish(r){
    if(!r.valid)return
    const g=game(),b=book(r.index,g,r.direction)
    const entry=validFinish({...r,name:nickname()},b.division)
    if(!entry)return
    const next=recordFinish(b.local,entry,32)
    r.pb=next!==b.local
    if(next!==b.local){
      b.local=next
      try{localStorage.setItem('highway.'+b.id,JSON.stringify(next))}
      catch{b.storageFailed=true}
    }
    if(saved.quickMode==='global')fetchBoard(b,entry,false,g.match)
    else fetchBoard(b,null,true)
    if(panel.open&&b===detail)draw()
  }
  function personal(b){
    const name=nickname()
    if(b.mine?.name!==name||b.mine?.local!==b.local){
      const id=identity(name),own=row=>identity(row.name)===id
      b.mine={name,local:b.local,time:b.local.time.find(own)?.time,drift:b.local.drift.find(own)?.drift}
    }
    return b.mine
  }
  function draw(){
    const b=detail,online=scope.value!=='local',all=scope.value==='all'
    const table=all?b.world:online?b.filtered:b.local
    const rows=table?.[key]??[]
    text(get('descentTitle'),passes[b.index][0])
    text(get('descentRules'),all?'All weather · All handling':weatherName(b.forecast)+' · '+(b.division==='adrenaline'?'Adrenaline':'Sport + Pro'))
    for(const el of panel.querySelectorAll('[data-dir]'))el.setAttribute('aria-pressed',String(+el.dataset.dir===b.direction))
    for(const el of panel.querySelectorAll('[data-sort]'))el.setAttribute('aria-pressed',String(el.dataset.sort===key))
    const val=table=>best(table,key)?scores(key,best(table,key)):'—'
    const own=identity(nickname())
    const mine=online?rows.find(row=>identity(row.name)===own)?.[key]:personal(b)[key]
    text(splits[0],mine?scores(key,mine):'—')
    text(splits[1],b.loading&&!b.world?'…':val(b.world))
    list.replaceChildren()
    for(let i=0;i<rows.length;i++){
      const row=rows[i],item=document.createElement('li')
      item.innerHTML='<i></i><div><b></b><small></small></div><strong></strong>'
      item.classList.toggle('mine',identity(row.name)===own)
      const [rank,person,metric]=item.children
      text(rank,String(i+1).padStart(2,'0'))
      text(person.firstChild,row.name)
      text(person.lastChild,row.car+' · '+row.handling+(row.weather?' · '+weatherName(row.weather):''))
      text(metric,scores(key,row[key]))
      list.append(item)
    }
    if(!rows.length){
      const empty=document.createElement('li')
      empty.className='blank'
      text(empty,online&&b.loading?'Checking records…':online&&b.offline?'World board offline':key==='time'?'Finish a full run to set a time':'Finish with a clean slide to set a score')
      list.append(empty)
    }
    const rank=rows.findIndex(r=>identity(r.name)===own)
    const position=rank>=0?'You · #'+(rank+1)+' / '+rows.length+'   ·   ':''
    text(note,b.failed?'Upload failed · Check Local':b.storageFailed?'Device storage unavailable':online?
      position+'Global · Unverified community scores':position+'Best runs on this device')
  }
  function open(index=run?.index){
    if(panel.open||!Number.isInteger(index)||!passes[index])return
    park()
    detail=book(index,game(),index===run?.index?run.direction:1)
    list.scrollTop=0
    scope.value=navigator.onLine?'all':'local'
    fetchBoard(detail,null,true)
    draw()
    panel.showModal()
  }
  function fold(value){
    chip.classList.toggle('folded',value)
    chip.setAttribute('aria-expanded',String(!value))
    chip.setAttribute('aria-label',value?'Show running timer and points':'Hide timer and points, keep scoring')
    lastDeci=-1
  }
  fold(false)
  chip.onclick=()=>fold(!chip.classList.contains('folded'))
  ranks.onclick=()=>open()
  for(const el of panel.querySelectorAll('[data-dir]'))el.onclick=()=>{
    if(+el.dataset.dir===detail.direction)return
    detail=book(detail.index,game(),+el.dataset.dir)
    fetchBoard(detail,null,true)
    draw()
    list.scrollTop=0
  }
  get('leaveDescent').onclick=()=>panel.close()
  panel.onclose=()=>{park();detail=null}
  scope.onchange=()=>{if(scope.value!=='local')fetchBoard(detail);draw();list.scrollTop=0}
  for(const el of panel.querySelectorAll('[data-sort]'))el.onclick=()=>{
    key=el.dataset.sort
    draw()
    list.scrollTop=0
  }
  function attach(g){
    if(owner===g)return
    owner=g
    active=null
    prior=null
    run=passEnabled(g)?new PassRun(finish):null
    if(run)run.bind(g,g.city?g.player.ridge-1:passIndex)
  }
  function tick(g){
    if(owner!==g)attach(g)
    run?.tick(g)
  }
  function hide(){
    if(!chip.hidden){
      chip.hidden=ranks.hidden=true
      root.classList.remove('passDash')
    }
  }
  function render(g){
    if(owner!==g)attach(g)
    if(!run||g.lookBack||run.index<0)return hide()
    const result=run.displayUntil>g.time?run.result:null
    if(!run.active&&!result)return hide()
    if(chip.hidden){
      chip.hidden=ranks.hidden=false
      root.classList.add('passDash')
      lastDeci=-1
    }
    if(!active||active.index!==run.index||active.direction!==run.direction||active.forecast!==passForecast(g)||active.division!==passDivision(g)){
      active=book(run.index,g,run.direction)
      chip.dataset.direction=run.direction===1?'down':'up'
      lastDeci=-1
      fetchBoard(active)
    }
    if(chip.classList.contains('folded'))return
    const elapsed=result?result.time:run.elapsed
    const deci=Math.floor(elapsed/100)
    const mode=result?(result.valid?result.pb?'NEW PB':'FINISH':'PRACTICE'):!run.valid&&!run.waiting?'PRACTICE':''
    const start=run.waiting&&run.previous<0
    const first=result?mode:start?Math.ceil(-run.previous)+' m START':
      Math.ceil(100*(1-Math.min(1,Math.max(0,run.previous/tougeLength))))+'% LEFT'
    text(clock.lastElementChild,(run.direction===1?'↓ ':'↑ ')+first)
    const practice=mode==='PRACTICE'&&!result
    if(chip.classList.contains('practice')!==practice)chip.classList.toggle('practice',practice)
    if(deci!==lastDeci||mode!==prior){
      text(clock.firstElementChild,passTime(elapsed,result?3:1))
      progress.style.transform='scaleX('+(result?1:Math.min(1,Math.max(0,run.previous/tougeLength)))+')'
      lastDeci=deci
      prior=mode
    }
    const current=result?result.drift:run.score
    if(lastScore!==current){text(points,count(current)+' pts');lastScore=current}
    if(chip.classList.contains('finish')!==!!result)chip.classList.toggle('finish',!!result)
    const mine=personal(active),world=active.loading&&!active.world?'…':best(active.world,'drift')
    if(mine.drift!==lastPersonal){
      text(bests.firstElementChild.children[0],count(mine.drift))
      lastPersonal=mine.drift
    }
    if(world!==lastWorld){
      text(bests.lastElementChild.children[0],world==='…'?world:count(world))
      lastWorld=world
    }
    const lap=mine.time,global=best(active.world,'time')
    if(lap!==lastTime){
      text(bests.firstElementChild.lastChild,passTime(lap))
      lastTime=lap
    }
    if(global!==worldTime){
      text(bests.lastElementChild.lastChild,passTime(global))
      worldTime=global
    }
  }
  return {open,render,tick,hide,refresh,get run(){return run},get folded(){return chip.classList.contains('folded')},get visible(){return panel.open},close(){if(panel.open)panel.close()}}
}
