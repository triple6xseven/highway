import {rankedReflexId,rankedReflexResult} from './reflex-ranked.js'
import {rivalFilm,liveRivalResult} from './reflex-rival-result.js'
import {dialogSession} from './dialog-session.js'
import {bindRideTap} from './ride-tap.js'
import {PassRecorder} from './leader-recorder.js'
import {readLocalPassGhost,saveLocalPassGhost} from './local-pass-ghost.js'
import {isSoloNitroPractice} from './nitro-practice.js'
import {PassGhosts,practiceLines,chooserPracticeCars,readRankedReflexFilm} from './pass-ghosts.js'
import {boardRequest,watchLeaderWithRefresh} from './leader-network.js'
import {PassRun,passDivision,passForecast,passEnabled} from './pass-run.js'
import {passes,passIndex} from './touge-track.js'
import {tougeLength,isSharedPass,globalPassSuffix,mountainRoute,passIndexFromPose,hasPreviousPassLayout,passStorageKey} from './mountain-contract.js'
import {categories,passTable,legacyPass,passTime,recordFinish,readTable,validFinish} from './pass-standings.js'
import {initialPassMetric,initialPassScope,passNickname,readLocalPassBoard,usesLocalPassRows} from './local-pass-board.js'
import {identity} from './city/records.js'
import './pass-boards.css'

const root=document.getElementById('hud')
const get=id=>document.getElementById(id)
const setHidden=(element,hidden)=>{if(element.hidden!==hidden)element.hidden=hidden}
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
let integers
const count=n=>Number.isSafeInteger(n)?(integers??=new Intl.NumberFormat('en-US')).format(n):'—'
const scores=(key,n)=>key==='time'?passTime(n):count(n)+' pts'
const best=(table,key)=>table?.[key]?.[0]?.[key]
const foxfire=b=>!b.city&&passes[b.index]?.[0]==='Foxfire Steps'
// Compare the clock with this driver's old time, not the combined time/drift PB flag.
function timeMargin(ms){
  if(ms===undefined)return 'First time'
  if(ms===0)return 'Tied PB'
  const d=Math.abs(ms)
  return (ms<0?'−':'+')+(d>=60000?passTime(d):(d/1000).toFixed(3)+' s')
}

// Retain only the boards recently on screen. Local and Global are independent.
// One load on approach, one combined finish request, no per-frame traffic.
export function passBoards(saved,game,park,announce,watchLeader,restart,save,warmGhost){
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
  const actions=document.createElement('div'),echo=document.createElement('button')
  actions.id='passActions'
  echo.id='passGhost'
  echo.hidden=true
  echo.setAttribute('aria-label','Race world leader')
  echo.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20V10a8 8 0 0 1 16 0v10l-4-3-4 3-4-3z"/><path d="M9 10v2m6-2v2"/></svg><small>#1</small>'
  const retry=document.createElement('button')
  retry.id='restartClimb'
  retry.setAttribute('aria-label','Restart pass')
  retry.title='Restart from the timing line'
  retry.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13a8 8 0 1 0 2-6l-2 2m0-6v6h6"/></svg><span>Retry</span>'
  bindRideTap(retry,restart,()=>!root.classList.contains('editing'))
  actions.append(ranks,echo,retry)
  retry.hidden=true
  meter.append(chip,actions)
  root.append(meter)
  const [clock,points,bests,progress]=chip.children
  const digits=clock.firstElementChild,headline=clock.lastElementChild
  const [personalBest,worldBest]=bests.children
  const personalPoints=personalBest.children[0],worldPoints=worldBest.children[0]
  const personalTime=personalBest.lastChild,worldClock=worldBest.lastChild
  const stage=document.createElement('span')
  stage.className='stageTag'
  stage.hidden=true
  stage.innerHTML='<b>Foxfire Steps</b><small></small>'
  chip.append(stage)
  const stageLabel=stage.lastElementChild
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
        <option value="archive">Legacy</option><option value="saved">Old local</option><option value="layout" hidden>Previous layout</option>
      </select>
    </div>
    <div id="personalSplits"><span>Your best <b></b></span><span>World best <b></b></span></div>
    <section id="passReference" aria-label="AI opponent result" hidden>
      <div><small>AI opponent</small><b>ReflexCore</b><span id="rivalCarInfo"></span></div>
      <strong id="rivalBest"></strong><button id="watchPractice" aria-label="Watch ReflexCore AI replay">▶ Watch AI</button>
    </section>
    <p id="rivalLiveResult" hidden></p>
    <div id="localFilm" hidden>
      <button id="watchPersonal" hidden>▶ Watch my ghost</button>
    </div>
    <div id="rankFilm" hidden>
      <button id="watchRank">▶ Watch #1</button>
      <button id="raceRank">Race ghost</button>
    </div>
    <ol aria-label="Mountain standings"></ol>
    <footer></footer>`
  document.body.append(panel)
  const list=panel.querySelector('ol'),note=panel.querySelector('footer')
  const splits=get('personalSplits').querySelectorAll('b'),reference=get('passReference')
  const rivalCarInfo=get('rivalCarInfo'),rivalBest=get('rivalBest'),liveResult=get('rivalLiveResult')
  const rivalResults=new WeakMap()
  const scope=get('descentScope'),localFilm=get('localFilm')
  const watchPractice=get('watchPractice'),watchPersonal=get('watchPersonal')
  let run,owner,active,detail,key='time',prior='',lastDeci=-1
  let lastScore=-1,lastPersonal=-1,lastWorld=-1,lastTime=-1,worldTime=-1
  let folded=false,showStage=false,stageState='',lastPractice=false,lastFinish=false
  let labelKind=-1,labelValue,labelDirection,progressValue
  let ghostState=-1,ghostLabel='',controlsBoard,controlsReceipt
  const cache=new Map()
  const watch=get('watchRank'),challenge=get('raceRank'),status=echo.lastElementChild
  const leaders=new PassGhosts()
  let pending=null,generation=0,watchRequest=null
  const show=get('showLeader')
  // Room compatibility is not score compatibility: a solo ride can still
  // be a Global run when the driver chose Global. Never publish Solo or LAN.
  const shareRuns=b=>!b.localOnly&&!b.archive&&!b.previous&&saved.quickMode==='global'
  const autoWorld=b=>!b.localOnly&&(saved.quickMode==='global'||isSharedPass(b.index))
  const enabled=metric=>saved.showLeader!==false&&saved.leaderFocus!==(metric==='time'?'drift':'time')
  const same=b=>leaders.has(b,'time')||leaders.has(b,'drift')||!!(b&&b===active&&(leaders.selected('time')||leaders.selected('drift')))
  function fillPersonal(b,pack,name){
    const who=identity(name),prior=pack.localSource
    if(!prior||prior.board!==b||prior.rows!==b.local||prior.who!==who){
      const own=row=>identity(row.name)===who
      const time=readLocalPassGhost(b,b.local.time.find(own),'time')
      const drift=readLocalPassGhost(b,b.local.drift.find(own),'drift')
      pack.localSource={board:b,rows:b.local,who,time,drift}
    }
    pack.local(pack.localSource,enabled('time'),enabled('drift'))
  }
  function reflect(){
    show.setAttribute('aria-pressed',String(saved.showLeader!==false))
    for(const metric of categories)get('pace-'+metric).setAttribute('aria-pressed',String(enabled(metric)))
  }
  function setVisible(on){
    saved.showLeader=on
    generation++
    pending=null
    watchRequest=null
    if(!enabled('time'))leaders.time=null
    if(!enabled('drift'))leaders.drift=null
    if(active?.explicitAI&&!enabled(active.explicitAI))active.explicitAI=null
    leaders.local(leaders.localSource,enabled('time'),enabled('drift'))
    leaders.practice(active?.lines,enabled('time'),enabled('drift'))
    reflect()
    save()
    if(on)autoPace()
  }
  function toggle(metric){
    const other=metric==='time'?'drift':'time'
    const on=!enabled(metric)
    saved.leaderFocus=enabled(other)?(on?'both':other):on?metric:'both'
    setVisible(on||enabled(other))
  }
  reflect()
  show.onclick=()=>setVisible(saved.showLeader===false)
  for(const metric of categories)get('pace-'+metric).onclick=()=>toggle(metric)
  function adopt(b,ids){
    const titles={}
    for(const key of categories){
      const row=b.world?.[key]?.[0]
      const official=rankedReflexResult(b,row,key)
      // A film upload response may still carry the underlying human title.
      // Never pair that UUID with a different leader's times or car.
      if(official)titles[key]=rankedReflexId(official)
      else if(ids?.[key])titles[key]=ids[key]
    }
    b.ghosts=titles
    b.missing={}
    if(b!==active)return
    leaders.prune(b)
    leaders.practice(b.lines,enabled('time'),enabled('drift'))
    if(!b.loading)autoPace()
  }
  // Both packs have a common reference car. Let the chooser paint first,
  // and do not build any models on an unrelated screen or during a race.
  let warmOwner
  async function warm(city,visible){
    // A reused map can become visible again before an old read or idle
    // callback resolves. Only the newest chooser visit may warm models.
    const visit=warmOwner={}
    if(saved.showLeader===false)return
    const active=()=>visit===warmOwner&&saved.showLeader!==false&&visible()&&!document.hidden
    const cars=await chooserPracticeCars(city,active).catch(()=>null)
    if(!cars||!active())return
    const prepare=()=>{
      const key=enabled('time')?'time':'drift'
      if(active()&&enabled(key)&&cars[key]!==undefined)warmGhost(cars[key],key)
    }
    if(window.requestIdleCallback)requestIdleCallback(prepare,{timeout:350})
    else requestAnimationFrame(()=>setTimeout(prepare,0))
  }
  // A slow leaderboard must not delay the start. Resolve the matching
  // offline lines in parallel, once per board across both local seats.
  // An authored replay is Watch #1 only when it matches the ranked official row.
  function fillPractice(b,pack,current){
    if(b.lines!==undefined){
      pack.practice(b.lines,enabled('time'),enabled('drift'))
      return
    }
    if(pack.time&&pack.drift&&pack.time.id!==pack.drift.id)return
    b.reading??=practiceLines(b.index,b.direction,b.city).catch(()=>null).then(lines=>{
      b.lines=lines
      b.reading=null
    })
    b.reading.then(()=>{
      if(current())pack.practice(b.lines,enabled('time'),enabled('drift'))
    })
  }
  // Start only on board changes. The first valid tape can already be
  // racing while the other one is downloading or unavailable.
  async function autoPace(){
    if(run?.index<0)return
    const b=active
    if(!b||owner!==game()||chip.hidden||panel.open||saved.showLeader===false)return
    fillPersonal(b,leaders,nickname())
    fillPractice(b,leaders,()=>active===b&&owner===game()&&saved.showLeader!==false)
    if(b.localOnly||b.loading||pending)return
    const todo=categories.filter(k=>!b.offline&&navigator.onLine&&enabled(k)&&b.ghosts?.[k]&&!leaders.has(b,k)&&!b.missing?.[k])
    if(!todo.length)return
    const token=++generation
    pending=b
    await Promise.all(todo.map(async k=>{
      const id=b.ghosts[k]
      try{
        const data=await leaders.read(b,k)
        if(token===generation&&active===b&&b.ghosts?.[k]===id&&enabled(k)){
          leaders[k]=data
          leaders.practice(b.lines,enabled('time'),enabled('drift'))
        }
      }catch{
        if(token===generation&&b.ghosts?.[k]===id){b.missing[k]=true;b.stamp=-Infinity}
      }
    }))
    if(token!==generation)return
    pending=null
    if(panel.open&&b===detail)draw()
    else autoPace() // The world title may have changed during the download.
  }
  echo.onclick=()=>{
    if(same(active)||pending===active){setVisible(false);return}
    if(!active)return
    if(!active.ghosts?.[saved.leaderFocus])saved.leaderFocus='both'
    if(!active.lines)delete active.lines
    active.missing={}
    setVisible(true)
  }
  watch.onclick=async()=>{
    const b=detail,metric=key,id=b?.ghosts?.[key],ride=game(),board=b?.id
    if(pending||watchRequest||!id||!panel.open||scope.value!=='all')return
    // One selection owns playback, including a replacement title after
    // a stale film. An unrelated refresh may not change that selection.
    const request=watchRequest={board:b}
    const current=()=>watchRequest===request&&panel.open&&game()===ride&&
      detail===b&&scope.value==='all'&&key===metric&&b.id===board
    let attempted=id
    draw()
    try{
      const tape=await watchLeaderWithRefresh({id},{
        current,
        download:async({id})=>{
          attempted=id
          if(b.ghosts?.[metric]!==id)return
          return leaders.read(b,metric)
        },
        refresh:async()=>{
          if(b.ghosts?.[metric]===attempted){
            b.stamp=-Infinity
            await fetchBoard(b)
          }
          return {id:b.ghosts?.[metric]}
        }
      })
      if(current()&&tape&&b.ghosts?.[metric]===tape.id)watchLeader(tape)
    }catch{
      if(current()&&b.ghosts?.[metric]===attempted){
        b.stamp=-Infinity
        b.missing??={}
        b.missing[metric]=true
      }
    }finally{
      if(watchRequest===request){watchRequest=null;if(panel.open&&detail)draw()}
    }
  }
  const practiceFilm=b=>rivalFilm(b,key,scope.value)
  function personalFilm(b){
    if(!b||scope.value!=='local'||b.archive||b.previous)return null
    const name=identity(nickname()),prior=b.localFilm
    if(!prior||prior.local!==b.local||prior.name!==name||prior.key!==key){
      const row=b.local[key].find(row=>identity(row.name)===name)
      b.localFilm={local:b.local,name,key,tape:readLocalPassGhost(b,row,key)}
    }
    return b.localFilm.tape
  }
  function watchLocal(film){
    // A selected local clip is already complete; a slow world fetch must not block it.
    // Closing this session invalidates any outstanding network selection.
    if(!panel.open||!film)return
    session.close()
    watchLeader(film)
  }
  watchPractice.onclick=()=>watchLocal(practiceFilm(detail))
  watchPersonal.onclick=()=>watchLocal(personalFilm(detail))
  async function watchRival(row,rank){
    const b=detail,metric=key,selection=scope.value,ride=game()
    if(!panel.open||watchRequest||!b)return
    const request=watchRequest={board:b}
    draw()
    try{
      const data=await readRankedReflexFilm(b,row,metric)
      if(watchRequest!==request||!panel.open||game()!==ride||detail!==b||key!==metric||scope.value!==selection)return
      const rows=(selection==='all'?b.world:b.filtered)?.[metric]
      const current=rankedReflexResult(b,rows?.[rank-1],metric)
      if(current&&rankedReflexId(current)===data.id){
        b.rivalMissing?.delete(row)
        watchLocal({...data,rank})
      }
    }catch{
      if(watchRequest===request)(b.rivalMissing??=new WeakSet()).add(row)
    }finally{
      if(watchRequest===request){watchRequest=null;if(panel.open&&detail)draw()}
    }
  }
  challenge.onclick=()=>{
    const b=detail
    if(!b?.ghosts?.[key])return
    const official=b.world?.[key]?.[0]?.official===true
    const retry=b.missing?.[key]
    if(retry)delete b.missing[key]
    if(official&&b.explicitAI!==key){
      b.explicitAI=key
      if(!enabled(key))toggle(key)
    }else if(!retry)toggle(key)
    draw()
    if(enabled(key)&&b===active)session.close()
  }
  const pace=(g,includeReferences=true)=>g===owner?leaders.pace(g,run,includeReferences,active?.explicitAI):undefined
  // Each half samples at its own elapsed time. Share the downloaded clips
  // with P1, even if P2 enters the pass first or takes the opposite route.
  function secondSeat(g,nick){
    const live=g.localPass
    if(!live)return
    live.capture??=new PassRecorder()
    live.finish=(result,bytes)=>{
      g.localResult=result
      finish(result,bytes,g,nick)
    }
    const pack=new PassGhosts()
    pack.clips=leaders.clips
    let current,previousKey,previousSeq=-1,previousIds,previousRows,preference,request=0
    function load(b,token){
      pack.prune(b)
      for(const k of categories)if(!enabled(k))pack[k]=null
      if(saved.showLeader===false)return
      fillPersonal(b,pack,nick)
      fillPractice(b,pack,()=>request===token&&saved.showLeader!==false)
      if(b.localOnly||b.loading||b.offline)return
      for(const k of categories){
        if(!enabled(k)||!b.ghosts?.[k]||pack.has(b,k))continue
        const id=b.ghosts[k]
        pack.read(b,k).then(data=>{
          if(request!==token||b.ghosts?.[k]!==id||!enabled(k))return
          pack[k]=data
          pack.practice(b.lines,enabled('time'),enabled('drift'))
        }).catch(()=>{}) // A missing recording leaves the practice line in place.
      }
    }
    return ()=>{
      if(!live.active||live.index<0)return
      const k=(live.index+(g.city?33:1))*live.direction
      if(k!==previousKey){
        current=book(live.index,g,live.direction)
        if(autoWorld(current))fetchBoard(current)
        pack.clear()
        request++
        previousKey=k
        previousSeq=-1
      }
      const pref=saved.showLeader===false?'off':saved.leaderFocus||'both'
      const seq=current.loading?0:current.seq
      if(previousSeq!==seq||previousIds!==current.ghosts||previousRows!==current.local||preference!==pref){
        previousSeq=seq
        previousIds=current.ghosts
        previousRows=current.local
        preference=pref
        load(current,++request)
      }
      if(pref!=='off')return pack.pace(g,live)
    }
  }
  let nickRaw,nickText
  function nickname(){
    // The vacant online form has a fresh random placeholder on each boot.
    // It is not the identity of an unnamed local driver.
    const value=saved.nick
    if(value!==nickRaw||nickText===undefined){nickRaw=value;nickText=passNickname(value)}
    return nickText
  }
  function book(index,g,direction,archive=false,previous=false){
    const city=!!g.city
    previous=previous&&hasPreviousPassLayout(index)
    archive=archive&&isSharedPass(index)
    const table=archive?legacyPass(direction):passTable(direction,city)
    const division=passDivision(g),forecast=passForecast(g)
    const suffix=previous?null:globalPassSuffix(table,index)
    const localOnly=suffix===null,id=localOnly?null:[table,forecast,division,suffix].join('/')
    const common=passStorageKey(table,'all',division,index,previous)
    if(cache.has(common)){
      const b=cache.get(common)
      // The upload route still identifies the recording's own conditions.
      b.id=id
      b.forecast=forecast
      return b
    }
    const local=readLocalPassBoard(table,division,index,previous)
    const b={id,common,index,direction,city,localOnly,archive,previous,division,forecast,local,world:null,seq:0,stamp:-Infinity}
    if(cache.size>=8)cache.delete(cache.keys().next().value)
    cache.set(common,b)
    return b
  }
  function refresh(index,direction=1){
    for(const b of cache.values()){
      if(b.index!==index||b.direction!==direction)continue
      b.stamp=-Infinity
      if(b!==detail&&(b!==active||chip.hidden||run?.index<0))continue
      if(b.loading)b.changed=true
      else fetchBoard(b)
    }
  }
  async function fetchBoard(b,entry=null,reload=false,pilot=null,tape=null){
    if(b.localOnly)return
    if(!entry&&(b.loading||performance.now()-b.stamp<(reload?1800:35000)))return
    const seq=++b.seq
    b.loading=true
    b.offline=false
    b.stamp=performance.now()
    try{
      if(!navigator.onLine)throw Error('Offline')
      const data=await boardRequest(b.id,entry,tape,ids=>{
        if(seq!==b.seq)return
        adopt(b,ids)
        if(panel.open&&b===detail)draw()
        announce?.(pilot,b.index,b.direction)
      },!b.archive)
      if(!Array.isArray(data?.rows?.time)||!Array.isArray(data?.rows?.drift))throw Error('Invalid board')
      if(seq===b.seq){
        const official=(row,key,division)=>rankedReflexResult(b,row,key,division)
        b.filtered=readTable(data.rows,b.division,official)
        b.world=Array.isArray(data.overall?.time)&&Array.isArray(data.overall?.drift)?
          readTable(data.overall,'all',official):null
        adopt(b,data.ghosts)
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
        if(b===active)autoPace()
        if(panel.open&&b===detail)draw()
        if(b.changed){
          b.changed=false
          b.stamp=-Infinity
          if((b===detail||b===active&&!chip.hidden&&run?.index>=0)&&navigator.onLine)fetchBoard(b)
        }
      }
    }
  }
  function finish(r,tape,g=game(),name=nickname()){
    if(!r.valid||isSoloNitroPractice(g))return
    const b=book(r.index,g,r.direction)
    const entry=validFinish({...r,name:passNickname(name)},b.division)
    if(!entry)return
    if(foxfire(b)){
      const previous=b.local.time.find(row=>identity(row.name)===identity(name))
      if(previous)r.timeMargin=r.time-previous.time
    }
    const next=recordFinish(b.local,entry,32)
    r.pb=next!==b.local
    if(next!==b.local){
      b.local=next
      try{
        localStorage.setItem(b.common,JSON.stringify(next))
        if(tape)saveLocalPassGhost(b,entry,tape,categories.filter(k=>next[k].includes(entry)))
      }catch{b.storageFailed=true}
      if(b===active)autoPace()
    }
    if(shareRuns(b))fetchBoard(b,entry,false,game().match,tape)
    else if(autoWorld(b))fetchBoard(b,null,true)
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
    const b=detail,online=!usesLocalPassRows(scope.value),all=scope.value==='all'||scope.value==='archive'
    const table=all?b.world:online?b.filtered:b.local
    const rows=table?.[key]??[]
    text(get('descentTitle'),passes[b.index][0])
    const source=b.previous?'Previous layout':b.localOnly?(b.city?'City pass · Local records':'Solo · Local records'):b.archive?'Legacy · Mixed starts':b.city?'City pass':'Downhill'
    text(get('descentRules'),source+' · '+(all?'All handling':b.division==='adrenaline'?'Adrenaline':b.city?'Standard':'Sport + Pro'))
    for(const el of panel.querySelectorAll('[data-dir]'))el.setAttribute('aria-pressed',String(+el.dataset.dir===b.direction))
    for(const el of panel.querySelectorAll('[data-sort]'))el.setAttribute('aria-pressed',String(el.dataset.sort===key))
    const val=table=>best(table,key)?scores(key,best(table,key)):'—'
    const own=identity(nickname())
    const isOwn=row=>row.official!==true&&identity(row.name)===own
    const mine=online?rows.find(isOwn)?.[key]:personal(b)[key]
    text(splits[0],mine?scores(key,mine):'—')
    text(splits[1].parentNode.firstChild,online?'World best ':'Local best ')
    text(splits[1],online&&b.loading&&!b.world?'…':val(online?b.world:b.local))
    const sample=online?null:practiceFilm(b),personalReplay=personalFilm(b)
    setHidden(reference,!sample)
    if(sample){
      text(rivalCarInfo,sample.leader.car+' · '+sample.leader.handling)
      text(rivalBest,(key==='time'?'Time ':'Drift ')+scores(key,sample.leader[key]))
    }
    const last=rivalResults.get(game())
    const present=last&&!b.archive&&!b.previous&&last.index===b.index&&last.direction===b.direction&&
      last.city===b.city&&(scope.value!=='class'||b.division==='standard')
    setHidden(liveResult,!present)
    if(present)text(liveResult,'This ride · AI finish · '+last.car+' · '+scores('time',last.time)+' · '+scores('drift',last.drift))
    setHidden(localFilm,!personalReplay)
    setHidden(watchPersonal,!personalReplay)
    if(!online&&!b.archive&&!b.previous&&b.lines===undefined&&!b.referenceCheck){
      const read=b.reading??practiceLines(b.index,b.direction,b.city).catch(()=>null).then(lines=>{b.lines=lines})
      b.referenceCheck=read
      b.reading??=read
      read.then(()=>{
        if(b.reading===read)b.reading=null
        b.referenceCheck=null
        if(panel.open&&b===detail)draw()
      })
    }
    const film=!b.archive&&all&&rows.length&&b.ghosts?.[key]
    get('rankFilm').hidden=!film
    if(film){
      text(watch,pending===b||watchRequest?.board===b?'Loading…':'▶ Watch #1')
      const ai=rows[0].official===true,pacing=enabled(key)&&(!ai||b.explicitAI===key)
      text(challenge,b.missing?.[key]?'Retry ghost':ai&&!pacing?'Race AI ghost':(pacing?'Hide ':'Show ')+key+' ghost')
      watch.disabled=challenge.disabled=!!(pending||watchRequest)
      challenge.setAttribute('aria-pressed',String(pacing))
    }
    list.replaceChildren()
    for(let i=0;i<rows.length;i++){
      const row=rows[i],item=document.createElement('li')
      item.innerHTML='<i></i><div><b></b><small></small></div><strong></strong>'
      item.classList.toggle('mine',isOwn(row))
      item.classList.toggle('rivalRank',row.official===true)
      const [rank,person,metric]=item.children
      text(rank,String(i+1).padStart(2,'0'))
      text(person.firstChild,row.name)
      if(row.official===true){
        const badge=document.createElement('span')
        badge.className='aiBadge'
        text(badge,'AI')
        person.firstChild.after(badge)
      }
      text(person.lastChild,row.car+' · '+row.handling)
      if(row.official===true&&(!all||i>0)){
        const button=document.createElement('button')
        button.className='watchRankedRival'
        button.type='button'
        button.disabled=!!watchRequest
        text(button,b.rivalMissing?.has(row)?'Retry ReflexCore':'Watch ReflexCore')
        button.onclick=()=>watchRival(row,i+1)
        person.lastChild.before(button)
      }
      text(metric,scores(key,row[key]))
      list.append(item)
    }
    if(!rows.length){
      const empty=document.createElement('li')
      empty.className='blank'
      text(empty,online&&b.loading?'Checking records…':online&&b.offline?'World board offline':key==='time'?'Finish a full run to set a time':'Finish with a clean slide to set a score')
      list.append(empty)
    }
    const rank=rows.findIndex(isOwn)
    const position=rank>=0?'You · #'+(rank+1)+' / '+rows.length+'   ·   ':''
    text(note,b.previous?'Read-only · Not comparable to the rebuilt road':b.archive?position+'Previous rules · Both starting modes':b.missing?.[key]?'Recording unavailable · Retry later':all&&rows.length&&!film?
      position+'#1 has no recording yet':b.failed?'Upload failed · Check Local':b.storageFailed?'Device storage unavailable':online?
      (b.offline?'World board unavailable · Your results stay in Local':position+'Global · Community scores unverified'):position+
      'Best runs on this device')
  }
  function rivalFinish(g,run,pose){
    const row=liveRivalResult(run,pose,!!g.city)
    if(!row)return
    rivalResults.set(g,row)
    if(panel.open&&g===game()&&detail)draw()
  }
  function open(index=run?.index){
    const route=mountainRoute(index)
    if(!route||game().city&&route.pose===null||!session.begin())return
    park()
    detail=book(index,game(),index===run?.index?run.direction:1)
    list.scrollTop=0
    const revised=hasPreviousPassLayout(index)
    scope.disabled=detail.localOnly&&!revised
    for(const option of scope.options){
      const disabled=option.value==='layout'?!revised:
        option.value==='archive'||option.value==='saved'?!isSharedPass(index):detail.localOnly&&option.value!=='local'
      option.hidden=option.disabled=disabled
    }
    scope.value=initialPassScope({localOnly:detail.localOnly,connected:navigator.onLine,global:saved.quickMode==='global'})
    key=initialPassMetric(key,scope.value,detail.local)
    if(!usesLocalPassRows(scope.value))fetchBoard(detail,null,true)
    draw()
    panel.showModal()
  }
  function fold(value){
    folded=value
    chip.classList.toggle('folded',value)
    chip.setAttribute('aria-expanded',String(!value))
    chip.setAttribute('aria-label',value?'Show running timer and points':'Hide timer and points, keep scoring')
    lastDeci=-1
  }
  fold(false)
  chip.onclick=()=>fold(!folded)
  ranks.onclick=()=>open()
  for(const el of panel.querySelectorAll('[data-dir]'))el.onclick=()=>{
    if(+el.dataset.dir===detail.direction)return
    watchRequest=null
    detail=book(detail.index,game(),+el.dataset.dir,detail.archive,detail.previous)
    if(!usesLocalPassRows(scope.value))fetchBoard(detail,null,true)
    draw()
    list.scrollTop=0
  }
  get('leaveDescent').onclick=()=>session.close()
  const session=dialogSession(panel,reopening=>{
    park()
    detail=null
    watchRequest=null
    generation++
    pending=null
    if(!reopening)autoPace()
  })
  scope.onchange=()=>{
    watchRequest=null
    detail=book(detail.index,game(),detail.direction,['archive','saved'].includes(scope.value),scope.value==='layout')
    if(!usesLocalPassRows(scope.value))fetchBoard(detail)
    draw()
    list.scrollTop=0
  }
  for(const el of panel.querySelectorAll('[data-sort]'))el.onclick=()=>{
    if(key!==el.dataset.sort)watchRequest=null
    key=el.dataset.sort
    draw()
    list.scrollTop=0
  }
  function attach(g){
    if(owner===g)return
    owner=g
    watchRequest=null
    generation++
    pending=null
    active=null
    leaders.clear()
    prior=null
    run=!isSoloNitroPractice(g)&&passEnabled(g)?new PassRun(finish):null
    // The chooser is global, but a game/seat owns its actual road. A portal,
    // replay or another driver's selection must never retag this run.
    if(run)run.bind(g,g.city?passIndexFromPose(g.player.ridge):g.course.index??passIndex)
  }
  function tick(g){
    if(owner!==g)attach(g)
    if(!run)return
    const index=g.city?passIndexFromPose(g.player.ridge):run.index
    if(!run.capture&&mountainRoute(index))run.capture=new PassRecorder()
    run.tick(g)
  }
  function hide(){
    if(!chip.hidden){
      chip.hidden=ranks.hidden=echo.hidden=retry.hidden=true
      root.classList.remove('passDash')
    }
  }
  function render(g){
    if(owner!==g)attach(g)
    if(!run||g.lookBack)return hide()
    const result=run.displayUntil>g.time?run.result:null
    if(!run.active&&!result)return hide()
    const handoff=run.index<0,index=handoff?result?.index:run.index
    if(index===undefined||index<0)return hide()
    const direction=handoff?result.direction:run.direction
    const wasHidden=chip.hidden
    if(wasHidden){
      chip.hidden=false
      root.classList.add('passDash')
      lastDeci=-1
    }
    // A detached finish is read-only: don't offer restart/ghosts or
    // initiate a fetch simply because the car has re-entered town.
    const forecast=handoff?result.forecast??'clear':passForecast(g)
    const division=passDivision(handoff?result:g)
    if(!active||active.city!==!!g.city||active.index!==index||active.direction!==direction||active.forecast!==forecast||active.division!==division){
      if(pending&&pending===active&&!panel.open){generation++;pending=null}
      const boardGame=handoff?{city:true,weather:{mode:forecast},handling:result.handling}:g
      active=book(index,boardGame,direction)
      text(worldBest.firstChild,autoWorld(active)?'World ':'Local ')
      leaders.prune(active)
      chip.dataset.direction=direction===1?'down':'up'
      showStage=foxfire(active)
      stage.hidden=!showStage
      chip.classList.toggle('foxfire',showStage)
      lastDeci=-1
      if(!handoff){if(autoWorld(active))fetchBoard(active);autoPace()}
    }else if(wasHidden&&!handoff)autoPace()
    const receipt=handoff?index:-1
    // These controls belong to the dashboard's visible board or finish
    // receipt, not the current frame. hide() masks them until we reopen.
    if(wasHidden||controlsBoard!==active||controlsReceipt!==receipt){
      controlsBoard=active
      controlsReceipt=receipt
      setHidden(ranks,handoff)
      setHidden(retry,handoff)
      setHidden(echo,handoff)
      const title=handoff?passes[index][0]:''
      if(chip.title!==title)chip.title=title
    }
    const selected=!!same(active)
    const time=leaders.selected('time'),drift=leaders.selected('drift')
    const hasTime=!!time,hasDrift=!!drift,personalGhost=!!(time?.personal||drift?.personal)
    const pendingHere=pending===active
    const empty=!selected&&!active.ghosts?.time&&!active.ghosts?.drift
    // Time/drift availability and download status change much less often
    // than frames. Avoid touching the DOM while the same badge is shown.
    const state=+selected|(+hasTime<<1)|(+hasDrift<<2)|(+pendingHere<<3)|(+empty<<4)|(+personalGhost<<5)
    if(state!==ghostState){
      const dual=hasTime&&hasDrift
      const label=selected?personalGhost?'Hide personal best ghost':dual?'Hide time and drift ghosts':'Hide ghost':
        pendingHere?'Cancel ghost download':active.localOnly?'Show local ghosts':'Show ghosts'
      if(label!==ghostLabel){
        ghostLabel=label
        echo.title=label
        echo.setAttribute('aria-label',label)
        echo.setAttribute('aria-pressed',String(selected))
      }
      if(ghostState<0||(ghostState&16)!==(state&16))echo.classList.toggle('empty',empty)
      text(status,dual?'Time\nDrift':hasTime?'Time':hasDrift?'Drift':pendingHere?'…':'Off')
      ghostState=state
    }
    if(folded)return
    const elapsed=result?result.time:run.elapsed
    const deci=Math.floor(elapsed/100)
    const mode=result?(result.valid?result.pb?'NEW PB':'FINISH':'PRACTICE'):!run.valid&&!run.waiting?'PRACTICE':''
    const start=run.waiting&&run.previous<0
    const fraction=Math.min(1,Math.max(0,run.previous/tougeLength))
    const kind=showStage&&result?(result.valid?3:4):result?2:start?1:0
    const value=kind===0?Math.ceil(100*(1-fraction)):kind===1?Math.ceil(-run.previous):
      kind===2?mode:kind===3?result.timeMargin:0
    if(showStage){
      const cue=result?(result.valid?(result.timeMargin<0?'Time PB':'Finish'):'Practice'):run.waiting?'Ready':run.valid?'Timed':'Practice'
      if(cue!==stageState){stageState=cue;text(stageLabel,cue);stage.dataset.state=cue}
    }
    // Render the same value at the same cadence; build its string only
    // when the displayed metre, percent, direction or result changes.
    if(kind!==labelKind||value!==labelValue||direction!==labelDirection){
      labelKind=kind
      labelValue=value
      labelDirection=direction
      text(headline,kind===3?timeMargin(value):kind===4?'Not ranked':(labelDirection===1?'↓ ':'↑ ')+
        (kind===0?value+'% LEFT':kind===1?value+' m START':value))
    }
    const practice=mode==='PRACTICE'&&!result
    if(practice!==lastPractice){lastPractice=practice;chip.classList.toggle('practice',practice)}
    if(deci!==lastDeci||mode!==prior){
      text(digits,passTime(elapsed,result?3:1))
      const fill=result?1:fraction
      if(fill!==progressValue){progressValue=fill;progress.style.transform='scaleX('+fill+')'}
      lastDeci=deci
      prior=mode
    }
    const current=result?result.drift:run.score
    if(lastScore!==current){text(points,count(current)+' pts');lastScore=current}
    const finished=!!result
    if(finished!==lastFinish){lastFinish=finished;chip.classList.toggle('finish',finished)}
    const mine=personal(active),top=autoWorld(active)?active.world:active.local
    const world=active.loading&&!top?'…':best(top,'drift')
    if(mine.drift!==lastPersonal){
      text(personalPoints,count(mine.drift))
      lastPersonal=mine.drift
    }
    if(world!==lastWorld){
      text(worldPoints,world==='…'?world:count(world))
      lastWorld=world
    }
    const lap=mine.time,global=best(top,'time')
    if(lap!==lastTime){
      text(personalTime,passTime(lap))
      lastTime=lap
    }
    if(global!==worldTime){
      text(worldClock,passTime(global))
      worldTime=global
    }
  }
  return {open,render,tick,hide,refresh,pace,warm,secondSeat,rivalFinish,get leader(){return (leaders.time??leaders.drift)?.leader.name},get leaders(){return {time:leaders.time?.leader.name,drift:leaders.drift?.leader.name,refTime:!!leaders.timeRef,refDrift:!!leaders.driftRef}},get run(){return run},get folded(){return folded},get visible(){return panel.open},close:session.close}
}
