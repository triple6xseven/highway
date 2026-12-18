import {PassRun,passDivision,passForecast,descentEnabled} from './pass-run.js'
import {passes,passIndex,tougeLength} from './touge-track.js'
import {downhillTable,passTime,recordFinish,emptyTable,readTable,validFinish} from './pass-standings.js'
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
  const chip=document.createElement('button')
  chip.id='descentChip'
  chip.hidden=true
  chip.setAttribute('aria-label','Open downhill standings')
  chip.innerHTML='<span><b></b><small></small></span><strong></strong><div><span>PB <b></b><em></em></span><span>World <b></b><em></em></span></div><i></i>'
  root.append(chip)
  const [clock,points,bests,progress]=chip.children
  const panel=document.createElement('dialog')
  panel.id='descentBoard'
  panel.setAttribute('aria-labelledby','descentTitle')
  panel.innerHTML=`
    <header><div><small>DOWNHILL  /  <span id="descentRules"></span></small><h2 id="descentTitle"></h2></div>
      <button id="leaveDescent" aria-label="Close standings" autofocus><svg><use href="#i-close"/></svg></button>
    </header>
    <div class="boardTabs">
      <button data-sort="time">Fastest</button><button data-sort="drift">Drift</button>
      <button id="descentScope" aria-label="Toggle Global and Local standings"></button>
    </div>
    <div id="personalSplits"><span>Your best <b></b></span><span>World best <b></b></span></div>
    <ol aria-label="Downhill standings"></ol>
    <footer></footer>`
  document.body.append(panel)
  const list=panel.querySelector('ol'),note=panel.querySelector('footer')
  const splits=get('personalSplits').querySelectorAll('b')
  let run,owner,active,detail,key='time',online=false,prior='',lastDeci=-1
  let lastScore=-1,lastPersonal=-1,lastWorld=-1,lastTime=-1,worldTime=-1
  const cache=new Map()
  function book(index,g){
    const division=passDivision(g),forecast=passForecast(g)
    const id=[downhillTable,forecast,division,index].join('/')
    if(cache.has(id))return cache.get(id)
    let local=emptyTable()
    try{
      const data=localStorage.getItem('highway.'+id)
      if(data&&data.length<=32000)local=readTable(JSON.parse(data),division)
    }catch{}
    const b={id,index,division,forecast,local,world:null,seq:0,stamp:-Infinity}
    if(cache.size>=8)cache.delete(cache.keys().next().value)
    cache.set(id,b)
    return b
  }
  function refresh(index){
    const g=game()
    for(const b of cache.values()){
      if(b.index!==index||b.forecast!==passForecast(g)||b.division!==passDivision(g))continue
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
      const r=await fetch(endpoint+'/'+b.id,{
        ...(entry&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)}),
        signal:AbortSignal.timeout(6000)
      })
      if(!r.ok)throw Error('Standings unavailable')
      const data=await r.json()
      if(!Array.isArray(data?.rows?.time)||!Array.isArray(data?.rows?.drift))throw Error('Invalid board')
      if(seq===b.seq){
        b.world=readTable(data.rows,b.division)
        if(entry){
          b.failed=false
          announce?.(pilot,b.index)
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
    const g=game(),b=book(r.index,g)
    const name=String(saved.nick||get('nick').value||'Driver').trim()||'Driver'
    const entry=validFinish({...r,name},b.division)
    if(!entry)return
    const next=recordFinish(b.local,entry,32)
    r.pb=next.time[0]!==b.local.time[0]||next.drift[0]!==b.local.drift[0]
    if(next!==b.local){
      b.local=next
      try{localStorage.setItem('highway.'+b.id,JSON.stringify(next))}
      catch{b.storageFailed=true}
    }
    if(saved.quickMode==='global')fetchBoard(b,entry,false,g.match)
    else fetchBoard(b,null,true)
    if(panel.open&&b===detail)draw()
  }
  function draw(){
    const b=detail,scope=get('descentScope')
    const table=online?b.world:b.local
    const rows=table?.[key]??[]
    text(get('descentTitle'),passes[b.index][0])
    text(get('descentRules'),(b.forecast==='mix'?'Custom':weatherName(b.forecast))+' · '+b.division)
    for(const el of panel.querySelectorAll('[data-sort]'))el.setAttribute('aria-pressed',String(el.dataset.sort===key))
    text(scope,online?'Global ▾':'Local ▾')
    const val=table=>best(table,key)?scores(key,best(table,key)):'—'
    text(splits[0],val(b.local))
    text(splits[1],b.loading&&!b.world?'…':val(b.world))
    list.replaceChildren()
    const own=identity(saved.nick||get('nick').value||'Driver')
    for(let i=0;i<rows.length;i++){
      const row=rows[i],item=document.createElement('li')
      item.innerHTML='<i></i><div><b></b><small></small></div><strong></strong>'
      item.classList.toggle('mine',identity(row.name)===own)
      const [rank,person,metric]=item.children
      text(rank,String(i+1).padStart(2,'0'))
      text(person.firstChild,row.name)
      text(person.lastChild,row.car+' · '+row.handling)
      text(metric,scores(key,row[key]))
      list.append(item)
    }
    if(!rows.length){
      const empty=document.createElement('li')
      empty.className='blank'
      text(empty,online&&b.loading?'Checking records…':online&&b.offline?'World board offline':key==='time'?'Finish a full descent to set a time':'Finish with a clean slide to set a score')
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
    detail=book(index,game())
    online=navigator.onLine
    fetchBoard(detail,null,true)
    draw()
    panel.showModal()
  }
  chip.onclick=()=>open()
  get('leaveDescent').onclick=()=>panel.close()
  panel.onclose=()=>{park();detail=null}
  get('descentScope').onclick=()=>{online=!online;if(online)fetchBoard(detail,null,true);draw()}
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
    run=descentEnabled(g)?new PassRun(finish):null
    if(run)run.bind(g,g.city?g.player.ridge-1:passIndex)
  }
  function tick(g){
    if(owner!==g)attach(g)
    run?.tick(g)
  }
  function hide(){
    if(!chip.hidden){
      chip.hidden=true
      root.classList.remove('passDash')
    }
  }
  function render(g){
    if(owner!==g)attach(g)
    if(!run||g.lookBack||run.index<0)return hide()
    const result=run.displayUntil>g.time?run.result:null
    if(!run.active&&!result)return hide()
    if(chip.hidden){
      chip.hidden=false
      root.classList.add('passDash')
      lastDeci=-1
    }
    if(!active||active.index!==run.index||active.forecast!==passForecast(g)||active.division!==passDivision(g)){
      active=book(run.index,g)
      fetchBoard(active)
    }
    const elapsed=result?result.time:run.elapsed
    const deci=Math.floor(elapsed/100)
    const mode=result?(result.valid?result.pb?'NEW PB':'FINISH':'PRACTICE'):!run.valid&&!run.waiting?'PRACTICE':''
    const first=(result?mode:'')||Math.ceil(100*(1-Math.min(1,Math.max(0,run.previous/tougeLength))))+'% LEFT'
    text(clock.lastElementChild,first)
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
    const personal=best(active.local,'drift'),world=active.loading&&!active.world?'…':best(active.world,'drift')
    if(personal!==lastPersonal){
      text(bests.firstElementChild.children[0],count(personal))
      lastPersonal=personal
    }
    if(world!==lastWorld){
      text(bests.lastElementChild.children[0],world==='…'?world:count(world))
      lastWorld=world
    }
    const lap=best(active.local,'time'),global=best(active.world,'time')
    if(lap!==lastTime){
      text(bests.firstElementChild.lastChild,passTime(lap))
      lastTime=lap
    }
    if(global!==worldTime){
      text(bests.lastElementChild.lastChild,passTime(global))
      worldTime=global
    }
  }
  return {open,render,tick,hide,refresh,get run(){return run},get visible(){return panel.open},close(){if(panel.open)panel.close()}}
}
