import {ghostFinishSource} from '../ghost-finish-capture.js'
import {isSoloNitroPractice} from '../nitro-practice.js'
import {driverLocation,driverReady,metres,regroup} from './crew.js'
import {climbs,ridgeOf,sameRoad,mapPoint} from './climbs.js'
import {paintAtlas} from './atlas-art.js'
import {glasslineBypass,glasslineNorthBypass,glasslineRoadGaps} from './glassline-roads.js'
import {basilicaGalleryBypass,basilicaGalleryGap} from './basilica-roads.js'
import {cityPockets,localPocket,pocketEntry} from './pockets.js'
import {ScenicStreetGuide,fieldNoteStreetEntry,planScenicStreetRoute,scenicRouteSvg} from './scenic-route.js'
import {createPassStreetApproach} from './pass-street-guide.js'
import {vistaEntryTransform,vistaMapMarkup} from './vista-map.js'
import {exploration} from './exploration.js'
import {fieldSites} from './offroad-discovery.js'
import {SouthLoopGuide,canFollowSouthLoop,southLoopLength,southLoopPath,southLoopStart} from './south-loop-guide.js'
import {orbitGate,orbitEntryBlock} from './orbit-gate.js'
import {cathedralGate} from './cathedral-gate.js'
import {basslineGate} from './bassline-gate.js'
import {streetGates,streetDescent,streetGuide} from './street-descent-gates.js'
import {skies} from '../touge-sky.js'
import {StreetRecorder} from '../leader-recorder.js'
import {downloadLeader,watchLeaderWithRefresh} from '../leader-network.js'
import {globalBoards,globalRecords} from './global-records.js'
import {cityRecordView} from './record-view.js'
import {dailyBook,dailyRide,DailyAttempt} from './daily.js'
import {followCareer} from './career.js'
import {gamesDock,lightHud} from './light-hud.js'
import {districtName,reefOutline,activities,eventById,zones,wrap,angle,distance,hairpin,block,half,size,meetSpots} from './atlas.js'
import {CityChallenges} from './challenges.js'
import {timedStreet,gateReady,gateProgress,dailyBlock,dailyEntry,dailyStatus} from './challenge-entry.js'
import {recordCarTitle} from './record-identity.js'
import {boardIds,boards,carAt,identity,localBook,validCar} from './records.js'
import './map.css'
import './vista-map.css'
import './sprint.css'
import {cityStandaloneDescents,cityDescentBlock} from './descent-entry.js'
import './chart.css'
import {weatherPanel,weatherTab,forecastName} from './weather-panel.js'

const get=id=>document.getElementById(id)
const vistaPreviews=import.meta.glob('./art/vista-*.webp',{eager:true,query:'?url&no-inline',import:'default'})
const seatColors=['#73ffe3','#ff9bcf','#ffdf87']
const setHidden=(el,value)=>{if(el.hidden!==!!value)el.hidden=!!value}
const text=(el,msg)=>{if(el.textContent!==String(msg))el.textContent=msg}
const styles=[
  'M12 18C6 18 2 15 2 9Q11 10 12 18M12 18Q13 10 22 9Q22 18 12 18L12 22M8 11Q9 5 12 2Q15 6 16 11',
  'M4 13A8 8 0 0 1 20 13L4 13M7 13C4 16 10 20 5 22M12 13Q9 16 12 19M17 13Q15 17 20 21',
  'M3 20L3 10H7V20M10 20V4L15 2V20M18 20V8H22V20M1 21H23',
  'M2 8L12 2L22 8ZM6 10V18M12 10V18M18 10V18M3 21H21',
  'M1 12Q12 -2 23 12Q12 26 1 12ZM9 12A3 3 0 1 0 15 12A3 3 0 0 0 9 12',
  'M2 20V4H10V20M14 20V4H22V20M1 14L20 8M15 5L20 8L17 14',
  'M1 19L8 7L13 14L16 4L23 19ZM6 12L9 14L11 12',
  'M4 13A8 8 0 0 1 20 13M1 13H23M4 17H20M8 21H16',
  'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z'
]
const icons=styles.map(d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`)
const group=i=>activities.filter(a=>a.zone===i&&!a.climb)
const passEntries=[...climbs,...streetGates]
const viewpoints=cityPockets.map(p=>({id:p.id,title:p.title,zone:p.zone,x:p.x,z:p.z,help:p.help,pocket:p}))
const point=x=>100*(wrap(x)+half)/size+'%'
function roads(){
  const lines=[],gapsByStreet=[...glasslineRoadGaps,basilicaGalleryGap]
  function streetPath(axis,at){
    let start=-half
    const gaps=gapsByStreet.filter(g=>g.axis===axis&&g.road===at).sort((a,b)=>a.start-b.start)
    for(const gap of gaps){
      if(gap.start>start)segment(start,gap.start)
      start=Math.max(start,gap.end)
    }
    if(start<half)segment(start,half)
    function segment(a,b){
      const cross=at+half
      lines.push(axis==='x'?`M${a+half} ${cross}H${b+half}`:`M${cross} ${a+half}V${b+half}`)
    }
  }
  for(let i=0;i<size/block;i++){
    const a=block*i
    streetPath('x',a-half)
    if(a===half-480){
      lines.push(`M${a} 0`)
      for(let z=0;z<=size;z+=6)lines.push(`L${a+hairpin(z-half)} ${z}`)
    }else streetPath('z',a-half)
  }
  const reef=reefOutline().map(([x,z])=>(x+half)+','+(z+half)).join(' ')
  const trails=[[-240,'#7bfade'],[-120,'#ffc868'],[0,'#62faff'],[120,'#ff5199'],[240,'#a8acff']].map(([x,color])=>
    `<path stroke="${color}" stroke-width="8" opacity=".42" d="M${half+x} 790V0M${half+x} ${size}v-310"/>`).join('')
  return `<svg id="mapStreets" viewBox="0 0 ${size} ${size}" aria-hidden="true"><g stroke="#62faff91" fill="#31dfff26"><polygon points="${reef}"/><polygon points="${reef}" transform="translate(0 ${size})"/></g><path id="mapStreetGrid" d="${lines.join('')}"/>${trails}</svg>`
}
function bypassLayer(id,points){
  const d=points.map(([x,z],i)=>`${i?'L':'M'}${half+x} ${half+z}`).join('')
  return `<svg id="${id}" hidden viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <path d="${d}"/><path d="${d}"/></svg>`
}
const markup=`
  <div class="heading">
    <h2>Chertogi Goroda</h2>
    <small id="mapScale">2.16 KM</small>
    <button id="cityHangar" type="button" aria-label="City hangar"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 20 9-17 9 17-9-5zm9-17v12M2 14l3-6m17 6-3-6"/></svg>Hangar</button>
    <button id="leaveMap" class="round" aria-label="Close map"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="mapActions">
    <button id="driverView" hidden aria-pressed="false">Drivers</button>
    <button id="mapView" aria-pressed="true">Explore</button>
    <button id="passView" aria-pressed="false">Passes</button>
    <button id="pinView" aria-pressed="false">Pins</button>
    <button id="bookView" aria-pressed="false">Records</button>
    ${weatherTab}
  </div>
  <div id="mapBody">
    <div id="districtGrid">
      ${roads()}
      ${zones.map(z=>`<button data-zone="${z.id}" style="--ink:${z.color}">${icons[z.id]}<span>${z.name}</span><b></b></button>`).join('')}
      ${vistaMapMarkup()}
      ${bypassLayer('glasslineMapRoute',glasslineBypass.points)}
      ${bypassLayer('glasslineNorthRoute',glasslineNorthBypass.points)}
      ${bypassLayer('basilicaMapRoute',basilicaGalleryBypass.points)}
      ${bypassLayer('scenicStreetRoute',[])}
      ${bypassLayer('southLoopRoute',southLoopPath)}
      <div id="mapChallenges"></div>
      <div id="passPins" hidden></div>
      <i id="mapMe"></i><i id="mapTarget"></i><i id="raceFinish" hidden aria-label="Finish flag">⚑</i>
      ${[1,2,3].map(i=>'<button class="mapPeer" type="button" hidden><em>'+i+'</em><strong></strong></button>').join('')}
    </div>
    <div id="driverAside" hidden>
      <div class="crewTitle"><b>Convoy</b><button type="button" id="gatherCrew">Bring all</button></div>
      <div id="driverList"></div>
      <small id="crewNotice" role="status"></small>
    </div>
    <div id="passAside" hidden>
      <div class="passHeading"><strong></strong><span>2.53 km</span>
        <button id="soloDescentScope" type="button" aria-pressed="false">Solo Downhill</button></div>
      <div id="passList"></div>
      <div id="soloDescentList" hidden></div>
      <div class="passOptions"><button id="passGuide" class="primary" type="button"></button>
        <button id="passOrbitTeleport" type="button" title="Teleport to the selected descent landmark" hidden>Teleport</button>
        <button id="passSummit" type="button" hidden>Summit ↓</button>
        <button id="passStandings" type="button" hidden>Records</button></div>
      <small id="orbitEntryHint" role="status" hidden></small>
    </div>
    <div id="weatherAside" hidden></div>
    <div id="mapAside">
      <div id="gamesDock"><button id="dailyRide" class="primary"><b>Daily sprint</b><small></small></button>${gamesDock}</div>
      <button id="southLoopGuide" type="button" hidden><b>Start South Loop at Dawn Radar</b>
        <small>${(southLoopLength/1000).toFixed(2)} km loop · Free drive</small></button>
      <small id="districtName"></small>
      <div id="mapSites"></div>
      <div id="mapVistaEntry" hidden><img id="mapVistaPreview" width="320" height="128" loading="lazy" decoding="async" hidden alt=""><span></span></div>
      <p id="siteTip"></p>
      <p id="glasslineMapNote" hidden>
        <span><b>South bypass</b> Follow gold to cross by Skyglass.</span>
        <span class="north"><b>North bypass</b> Follow cyan north of the two Roof Runner blocks. The stunt ramps are separate.</span>
      </p>
      <p id="basilicaMapNote" hidden><b>Court crossing</b> The gallery is closed from the side. Follow violet one block south to cross between the flank streets.</p>
      <div class="challengeOptions"><p id="mapHint"></p><button id="allowEvents" role="switch" aria-checked="true" aria-label="City challenges on this device">Challenges<i></i></button></div>
      <div class="mapActions" id="routeActions">
        <button id="markSpot">Guide me</button>
        <button id="travelSpot" class="primary">Go now</button>
      </div>
      <button id="spotRecords" type="button" hidden>Challenge records</button>
    </div>
  </div>
  <section id="cityBook" hidden>
    <div class="group" id="bookTabs">${boardIds.map(k=>`<button data-kind="${k}">${k==='radar'?'Radar':k==='drift'?'Drift':k==='jump'?'Jump':k==='flow'?'Flow':k==='pulse'?'Pulse':'Slalom'}</button>`).join('')}</div>
    <div class="bookTitle"><b></b><small></small></div>
    <div class="group" id="bookFilters" role="group" aria-label="Standings filter">
      <button id="bookScope" data-scope="all">Global</button>
      <button data-scope="class">My class</button>
      <button data-scope="local">Local</button>
    </div>
    <button id="bookWatch" hidden></button>
    <ol id="bookRows"></ol>
    <p id="personalFlight"></p>
    <p id="bookNote"></p>
  </section>`
const cards=`
  <div id="cityRadar" hidden aria-hidden="true"><i></i><i></i><i></i><i class="radarGoal"></i></div>
  <div id="streetDuel" hidden>
    <i>↑</i><div><b></b><small></small></div>
    <button type="button" aria-label="Accept duel">Race</button><button type="button" aria-label="Decline">×</button>
  </div>
  <div id="spotHint" hidden><i>↑</i><div><b></b><span></span></div></div>
  <div id="cityResult" hidden role="status"><b></b><ol></ol></div>
  <div id="cityCrew" hidden></div>`
function leaderboard(list,book,kind,who,compact){
  const rank=book.rank(kind),local=identity(who)
  const target=rank.findIndex(row=>identity(row.name)===local)
  const items=[]
  for(let i=0;i<rank.length;i++){
    if(compact&&i>=(target>=3?2:3)&&i!==target)continue
    const data=rank[i]
    const row=document.createElement('li')
    if(i===target)row.className='isMe'
    const pos=document.createElement('em'),name=document.createElement('span'),score=document.createElement('b')
    pos.textContent=String(i+1).padStart(2,'0')
    name.textContent=data.name
    if(validCar(data.car)){
      const car=document.createElement('small')
      car.className='recordCar'
      car.textContent=recordCarTitle(data.car)
      name.append(car)
    }
    score.textContent=globalBoards[kind].format(data.value)
    row.append(pos,name)
    if(!compact&&data.handling!==undefined){
      const mode=document.createElement('small')
      mode.className='recordHandling'
      mode.textContent=({sport:'Sport',pro:'Pro',downhill:'Downhill',adrenaline:'Adrenaline'})[data.handling]??(data.division==='adrenaline'?'Adrenaline':'Standard')
      row.append(mode)
    }
    row.append(score)
    items.push(row)
  }
  if(!items.length){
    const row=document.createElement('li')
    row.textContent='Finish a run to set the first mark.'
    items.push(row)
  }
  list.replaceChildren(...items)
}
function move(el,x,z,a){
  el.style.left=point(x)
  el.style.top=point(z)
  if(a!==undefined)el.style.transform=`translate(-50%,-50%) rotate(${a}rad)`
}
function position(a){
  return [a.targetX??a.x,a.targetZ??a.z]
}
function alignArrow(el,p,x,z){
  const bearing=angle(Math.atan2(wrap(x-p.x),-wrap(z-p.z))-p.azimuth)
  el.style.transform=`rotate(${bearing}rad)`
}

export function installCityMap({saved,save,game,park,travel,startPass,startOrbitalDescent=()=>false,startStandaloneDescent=()=>false,standaloneBlock=route=>cityDescentBlock(game(),route.name),teleportOrbit=()=>false,teleportCathedral=()=>false,teleportBassline=()=>false,orbitBlock=()=>orbitEntryBlock(game()),radio,notify,standings,watchLeader}){
  const panel=document.createElement('dialog')
  panel.className='panel'
  panel.id='cityMap'
  panel.setAttribute('aria-label','City map and records')
  panel.innerHTML=markup
  document.body.append(panel)
  get('hud').insertAdjacentHTML('beforeend',cards)
  const light=lightHud({panel,game,radio,notify,close,open,saved,save})
  const result=get('cityResult'),hint=get('spotHint'),crew=get('cityCrew')
  const bypassLayer=get('glasslineMapRoute'),northLayer=get('glasslineNorthRoute'),bypassNote=get('glasslineMapNote')
  const courtRoute=get('basilicaMapRoute'),courtNote=get('basilicaMapNote')
  const scenicLayer=get('scenicStreetRoute'),scenicLines=scenicLayer.querySelectorAll('path')
  const loopRoute=get('southLoopRoute'),loopButton=get('southLoopGuide')
  const vistaFields=get('mapVistaFields'),vistaPins=get('mapVistaPins'),vistaDetail=get('mapVistaEntry'),vistaPreview=get('mapVistaPreview')
  const vistaLayers=viewpoints.map(view=>({
    view,pin:vistaPins.querySelector('[data-vista-pin="'+view.id+'"]'),
    field:vistaFields.querySelector('[data-vista-field="'+view.id+'"]'),
    entry:vistaFields.querySelector('[data-vista-entry="'+view.id+'"]')
  }))
  for(const {view,pin} of vistaLayers)pin.onclick=()=>select(view)
  function showVista(view){
    for(const {view:area,pin,field,entry} of vistaLayers){
      const on=view===area
      pin.setAttribute('aria-pressed',String(on))
      field.classList.toggle('isSelected',on)
      if(on)entry.setAttribute('transform',vistaEntryTransform(area.pocket,game()?.match?.seat))
    }
    const p=view.pocket
    const src=p?vistaPreviews['./art/vista-'+p.id+'.webp']:null
    vistaPreview.hidden=!src
    if(!p){
      vistaPreview.removeAttribute('src')
      return
    }
    const {azimuth}=pocketEntry(p,game()?.match?.seat)
    text(vistaDetail.lastElementChild,Math.cos(azimuth)<0?'↓ Southbound street entry':'↑ Northbound street entry')
    vistaDetail.style.setProperty('--vista','#'+p.palette[2].toString(16).padStart(6,'0'))
    if(src&&vistaPreview.getAttribute('src')!==src){
      vistaPreview.alt=p.title+' seen from the road'
      vistaPreview.src=src
    }
  }
  function showBypass(zone){
    const explore=!driversOnly&&!passPage&&!pins&&weatherAside.hidden&&get('cityBook').hidden
    const streetGuide=explore&&!selected?.pocket
    const glass=streetGuide&&zone===5,court=streetGuide&&zone===8
    vistaFields.toggleAttribute('hidden',!explore)
    setHidden(vistaPins,!explore)
    setHidden(vistaDetail,!explore||!selected?.pocket)
    setHidden(flag,explore&&!!selected?.pocket)
    bypassLayer.toggleAttribute('hidden',!glass)
    northLayer.toggleAttribute('hidden',!glass)
    setHidden(bypassNote,!glass)
    courtRoute.toggleAttribute('hidden',!court)
    setHidden(courtNote,!court)
    scenicLayer.toggleAttribute('hidden',!(explore&&scenic||passPage&&passStreet?.leg))
    const g=game(),available=canFollowSouthLoop(g)&&!isSoloNitroPractice(g)
    setHidden(loopButton,!explore||!available&&!tour)
    loopRoute.toggleAttribute('hidden',!explore||!tour)
    text(loopButton.firstElementChild,tour?'Stop South Loop guide':'Start South Loop at Dawn Radar')
  }

  const duel=get('streetDuel'),duelFlag=get('raceFinish')
  const [arrow,label,accept,pass]=duel.children
  accept.onclick=()=>game()?.match?.battle?.answer(game(),true)
  pass.onclick=()=>game()?.match?.battle?.answer(game(),false)
  let call=''
  function showDuel(g){
    const battle=g.match?.battle,d=battle?.current,p=g.player
    if(!d){
      call=''
      if(!duel.hidden)duel.hidden=true
      if(!duelFlag.hidden)duelFlag.hidden=true
      return false
    }
    const {phase,x,z}=d
    const remaining=Math.max(0,d.until-g.time-(g.trafficOffset||0))
    const key=d.key+'-'+phase
    if(call!==key){
      call=key
      duel.dataset.phase=phase
      duel.hidden=false
      arrow.hidden=duelFlag.hidden=phase!=='run'
      accept.hidden=pass.hidden=!battle.incoming
      if(phase==='run'){
        move(duelFlag,x,z)
        radio.chord([62,69,76],.047,.07)
      }else if(phase==='invite'&&battle.incoming)radio.chord([69,81],.043,.08)
      else if(phase==='won')radio.chord(d.winner===g.match.seat?[69,74,81,86]:[68,62],.06,.07)
    }
    const nick=battle.opponent
    let title,info
    if(phase==='invite'){
      title=battle.incoming?'Duel invite · '+nick:'Challenged '+nick
      info=(battle.incoming?'Tap Race or honk':'Awaiting reply')+' · '+Math.ceil(remaining)+' s'
    }else if(phase==='run'){
      alignArrow(arrow,p,x,z)
      title='Beat '+nick+' to the gate'
      info=metres(distance(p.x,p.z,x,z))+' · '+districtName(x,z)+' · '+Math.ceil(remaining)+' s'
    }else if(phase==='won'){
      title=d.winner===g.match.seat?'You won':nick+' won'
      info='Street duel  ·  '+d.elapsed.toFixed(2)+' s'
    }else{title='Duel closed';info='Free roam'}
    text(label.firstElementChild,title)
    text(label.lastElementChild,info)
    return true
  }
  const peers=Array.from(panel.querySelectorAll('.mapPeer'))
  const onlineTab=get('driverView'),list=get('driverList'),notice=get('crewNotice')
  let driversOnly=false,pins=false,passPage=false,selection=0
  let guide='',scenic=null,tour=null,chosen=null,arrival=-1,passCount=-1
  let passStreet=null,soloPage=false,soloChosen=cityStandaloneDescents[0]
  const clearGuide=()=>{guide='';scenic=tour=passStreet=null}
  const drawPassStreet=()=>{
    const line=scenicRouteSvg(passStreet.leg.points)
    for(const path of scenicLines)path.setAttribute('d',line)
  }
  const passList=get('passList'),passPins=get('passPins'),directions=get('passGuide')
  const colour=g=>'#'+g.ink.toString(16).padStart(6,'0')
  const summit=get('passSummit'),teleport=get('passOrbitTeleport'),passRecords=get('passStandings'),orbitHint=get('orbitEntryHint')
  const soloList=get('soloDescentList'),soloScope=get('soloDescentScope')
  soloScope.hidden=!soloChosen
  const soloRows=new Map()
  function updateStandalonePass(){
    const reason=standaloneBlock(soloChosen)
    for(const node of [directions,teleport,passRecords])setHidden(node,true)
    setHidden(summit,false)
    if(summit.disabled!==!!reason)summit.disabled=!!reason
    text(summit,'Start descent')
    summit.title=reason||'Drive '+soloChosen.name+' in Solo'
    setHidden(orbitHint,false)
    text(orbitHint,reason||'2.4 km · Solo practice · City parking saved')
  }
  function chooseStandalone(route){
    soloChosen=route
    for(const [entry,row] of soloRows)row.setAttribute('aria-pressed',String(entry===route))
    const headline=get('passAside').querySelector('strong')
    text(headline,route.name)
    text(headline.nextElementSibling,'Standalone')
    updateStandalonePass()
  }
  for(const route of cityStandaloneDescents){
    const row=document.createElement('button')
    row.type='button'
    row.dataset.pass=route.id
    row.textContent=route.name
    row.onclick=()=>chooseStandalone(route)
    soloRows.set(route,row)
    soloList.append(row)
  }
  function selectSoloPage(show){
    soloPage=show
    soloScope.setAttribute('aria-pressed',String(show))
    text(soloScope,show?'City Passes':'Solo Downhill')
    passList.hidden=show
    soloList.hidden=!show
    passPins.hidden=show||!passPage
    if(show)chooseStandalone(soloChosen)
    else if(chosen){chooseGate(chosen);if(panel.open)revealChosenPass()}
  }
  soloScope.onclick=()=>{if(panel.open&&passPage&&soloChosen)selectSoloPage(!soloPage)}
  function gateBlock(g){
    if(g===orbitGate)return orbitBlock()
    if(streetDescent(g)){
      const route=cityStandaloneDescents.find(route=>route.index===g.index)
      return route?standaloneBlock(route):'Route unavailable on this build'
    }
    return ''
  }
  function streetAction(action){
    const reason=gateBlock(chosen)
    if(reason){notify(reason);return false}
    return action()!==false
  }
  summit.onclick=()=>{
    if(!panel.open||!passPage||summit.hidden||summit.disabled)return
    if(soloPage){
      if(!soloChosen||standaloneBlock(soloChosen)||!startStandaloneDescent(soloChosen.index))return
    }else if(!chosen)return
    else if(streetDescent(chosen)){
      const start=chosen===orbitGate?startOrbitalDescent:()=>startStandaloneDescent(chosen.index)
      if(!streetAction(start))return
    }else if(!exploration.passes.has(chosen.id)||!startPass(chosen,1))return
    clearGuide()
    close()
  }
  teleport.onclick=()=>{
    if(!panel.open||!passPage||soloPage||!streetDescent(chosen)||teleport.disabled)return
    const action=chosen===orbitGate?teleportOrbit:chosen===cathedralGate?teleportCathedral:chosen===basslineGate?teleportBassline:null
    if(!action||!streetAction(action))return
    clearGuide()
    close()
  }
  passRecords.onclick=()=>{
    if(!soloPage&&chosen&&!streetDescent(chosen)&&exploration.passes.has(chosen.id))standings.open(chosen.index)
  }
  function updatePassAction(g,known){
    const orbit=streetDescent(g),city=game(),p=city.player
    const reason=orbit?gateBlock(g):''
    summit.hidden=!known&&!orbit
    summit.disabled=orbit?!!reason:!!(city.arena?.active||city.match?.battle?.current||p.prototype)
    teleport.hidden=!orbit
    teleport.disabled=!!reason
    if(orbit)teleport.title='Teleport · '+g.location
    text(summit,orbit?'Start descent':'Summit ↓')
    summit.title=orbit?reason||'Drive '+g.name+' in Solo':known?'Travel to the top of '+g.name:''
    passRecords.hidden=!known||orbit
    const note=reason||(orbit?(known?'2.4 km · Solo practice':'2.4 km · Solo practice · No discovery required'):'')
    setHidden(orbitHint,!note)
    text(orbitHint,note)
  }
  function chooseGate(g){
    chosen=g
    const orbit=streetDescent(g)
    const here=!orbit&&game().player.ridge===g.pose
    const known=exploration.passes.has(g.id)
    const headline=get('passAside').querySelector('strong')
    text(headline,orbit?g.location:
      known?districtName(g.x,g.z-g.dir*15)+' · '+skies[g.index][3]:g.clue)
    passCount=exploration.passes.size
    text(headline.nextElementSibling,passCount+' / '+exploration.routes)
    for(const [i,entry] of passEntries.entries()){
      const selected=entry===g,unlocked=exploration.passes.has(entry.id)
      passPins.children[i].hidden=!unlocked&&!streetDescent(entry)
      passPins.children[i].classList.toggle('locked',!unlocked&&!streetDescent(entry))
      passList.children[i].classList.toggle('locked',!unlocked&&!streetDescent(entry))
      text(passList.children[i].lastElementChild,unlocked||streetDescent(entry)?entry.name:'Hidden pass')
      passPins.children[i].setAttribute('aria-pressed',String(selected))
      passList.children[i].setAttribute('aria-pressed',String(selected))
      passList.children[i].classList.toggle('cleared',!streetDescent(entry)&&book.found.has(entry.id))
    }
    directions.hidden=false
    directions.disabled=!known&&!orbit
    updatePassAction(g,known)
    text(directions,guide===g.id?'Clear guide':!known&&!orbit?'Find the entrance by car':here?'Resume':'Guide')
    directions.title=orbit?(g===orbitGate?'Mark the blue ring on the west road in Helios Plaza':g.guideTitle??'Mark the golden eclipse monument on the east avenue'):!known?'Explore the streets to reveal this pass':
      'Follow public streets to the marked pass turnoff'
  }
  // Keep the selected route visible without moving focus or scrolling the map.
  function revealChosenPass(){
    const row=passList.querySelector('[aria-pressed=true]')
    if(!row)return
    const list=passList.getBoundingClientRect(),target=row.getBoundingClientRect()
    if(target.top<list.top)passList.scrollTop+=Math.floor(target.top-list.top)
    else if(target.bottom>list.bottom)passList.scrollTop+=Math.ceil(target.bottom-list.bottom)
  }
  for(const g of passEntries){
    const row=document.createElement('button'),pin=document.createElement('button')
    const n=g.number
    row.dataset.pass=g.id
    row.innerHTML='<b>'+n+'</b><span></span>'
    pin.innerHTML='<b>'+n+'</b>'
    pin.setAttribute('aria-label',g.name)
    pin.title=g.name
    row.style.setProperty('--pass',colour(g))
    pin.style.setProperty('--pass',colour(g))
    // Separate the two neighbouring Lyra ramps without moving their dots.
    const shift=g.index===6?-1:g.index===0?1:0
    pin.style.setProperty('--lift',shift*16+'px')
    move(pin,g.x,g.z)
    row.onclick=()=>chooseGate(g)
    pin.onclick=()=>{chooseGate(g);revealChosenPass()}
    passList.append(row)
    passPins.append(pin)
  }
  directions.onclick=()=>{
    if(soloPage||!chosen||!streetDescent(chosen)&&!exploration.passes.has(chosen.id))return
    const g=game(),p=g.player
    if(guide===chosen.id||!streetDescent(chosen)&&p.ridge===chosen.pose){clearGuide();close();return}
    const next=streetDescent(chosen)?null:createPassStreetApproach(g,chosen)
    if(!streetDescent(chosen)&&!next){
      setHidden(orbitHint,false)
      text(orbitHint,'No street route here · Join a regular avenue at ground level.')
      return
    }
    clearGuide()
    guide=chosen.id
    passStreet=next
    if(passStreet?.leg)drawPassStreet()
    active.goal=''
    active.timer=0
    close()
    if(p.ridge)notify('Descend first · The guide starts at the city exit')
  }
  function moveTo(seat,bring){
    text(notice,regroup(game(),seat,bring))
  }
  get('gatherCrew').onclick=()=>moveTo(-1,true)
  const tiles=peers.map((pin,i)=>{
    const row=document.createElement('div')
    row.className='mapDriver'
    row.innerHTML='<button class="locateDriver"><em></em><span><b></b><small></small></span></button><button class="joinDriver">Join</button><button class="callDriver">Bring</button>'
    const [locate,join,call]=row.children
    list.append(row)
    const find=()=>{
      selection=i
      if(!driversOnly)page(false,true)
      peers.forEach((v,j)=>v.classList.toggle('picked',i===j))
      for(const [j,child] of Array.from(list.children).entries())child.classList.toggle('picked',i===j)
    }
    pin.onclick=locate.onclick=find
    join.onclick=()=>moveTo(+row.dataset.seat,false)
    call.onclick=()=>moveTo(+row.dataset.seat,true)
    return {row,locate,join,call,name:row.querySelector('b'),sub:row.querySelector('small'),number:row.querySelector('em')}
  })
  function drawDrivers(g,now){
    const m=g.match
    const drivers=g.localRiders??m?.drivers
    onlineTab.hidden=!drivers?.length
    if(onlineTab.hidden&&driversOnly)page(false)
    const gather=g.match?.mayGather
    get('gatherCrew').hidden=!gather||m.drivers.length<2
    for(let i=0;i<peers.length;i++){
      const pin=peers[i],t=tiles[i],d=drivers?.[i]
      t.row.hidden=!d
      const available=driverReady(d,now)
      pin.hidden=!available
      if(!d)continue
      const nick=d.friend.nick
      const color=seatColors[i]
      t.row.dataset.seat=d.remoteSeat
      t.join.disabled=!available
      t.call.hidden=d===g.sideDriver?false:!gather||d===g.secondGuest
      t.call.disabled=!available||!!d.away
      t.row.style.setProperty('--seat',color)
      pin.style.setProperty('--seat',color)
      pin.setAttribute('aria-label','Locate '+nick)
      t.join.setAttribute('aria-label','Teleport to '+nick)
      t.call.setAttribute('aria-label','Bring '+nick+' here')
      text(t.number,i+1)
      text(t.name,nick)
      text(pin.lastChild,nick)
      if(!available){text(t.sub,'Connecting…');continue}
      const at=mapPoint(d.remote),{x,z}=at
      text(t.sub,driverLocation(d,at))
      pin.style.left='clamp(18px,'+point(x)+',calc(100% - 18px))'
      pin.style.top='clamp(18px,'+point(z)+',calc(100% - 18px))'
      pin.classList.toggle('flip',x>0)
      pin.classList.toggle('picked',selection===i)
      t.row.classList.toggle('picked',selection===i)
    }
  }
  const buttons=Array.from(panel.querySelectorAll('[data-zone]'))
  get('bookTabs').insertAdjacentHTML('beforeend','<button data-kind="daily" hidden>Daily</button>')
  const bookTabs=Array.from(get('bookTabs').children)
  const bookFilters=[...get('bookFilters').children]
  let global=false, classOnly=false, recordSpot=null
  const recordView=cityRecordView(game,()=>panel.open&&!get('cityBook').hidden)
  const watch=get('bookWatch')
  function resetWatch(){
    watch.hidden=watch.disabled=true
    watch.onclick=null
  }
  function leaveRecords(){
    recordView.invalidate()
    resetWatch()
  }
  function submit(kind,value,day,spot){
    if(saved.quickMode!=='global'||game()?.handling==='noobies'||isSoloNitroPractice(game()))return
    const name=Array.from(active.nick.trim()).slice(0,14).join('')
    if(!name)return
    const run=game()
    const score={name,value,handling:run.handling,car:carAt(run.player.variant)}
    const attempt=active.result,attemptBook=book
    const tape=run.recorder?.finish(run,kind,value)
    function uploaded(){
      if(game()!==run||book!==attemptBook)return
      recordView.forget()
      if(panel.open&&global&&tab===kind&&!get('cityBook').hidden)showBook(tab)
    }
    const writes=[globalRecords(kind,book,day,score,null,tape,uploaded).then(({overall})=>{
      if(!overall||game()!==run||book!==attemptBook)return
      recordView.forget()
      // Only replace the temporary result of this exact challenge. A late
      // response must never revive an old popup or replace another run.
      if(attempt?.kind===kind&&attempt===active.result&&attempt.local&&run.time<active.resultUntil){
        attempt.overall=overall
        lastResult=null
      }
      if(panel.open&&global&&tab===kind&&!recordSpot&&!get('cityBook').hidden)showBook(tab)
    })]
    if(eventById[spot]?.card===kind)writes.push(globalRecords(kind,book,day,score,spot,tape,uploaded))
    Promise.all(writes).catch(()=>{
      if(game()===run&&book===attemptBook)notify('Some global records could not be uploaded · Local result saved')
    })
  }
  const bookTitle=panel.querySelector('.bookTitle')
  const self=get('mapMe'),flag=get('mapTarget')
  const radar=get('cityRadar'),radarMarks=[...radar.children].map(node=>({node,behind:false,shown:!node.hidden}))
  const symbols={radar:'◉',jump:'↑',drift:'◇',pulse:'ϟ',slalom:'⋈',flow:'≈'}
  function spotBoard(a){
    if(!a?.card&&a?.id!=='rush')return
    global=true
    classOnly=false
    recordSpot=a.card?a.id:null
    tab=a.card||'flow'
    page(true)
  }
  const challengePins=new Map()
  for(const a of activities){
    if(a.climb)continue
    const marker=document.createElement('button')
    marker.type='button'
    marker.className='challengePin'
    marker.style.setProperty('--pin',zones[a.zone].color)
    marker.textContent=symbols[a.card]??(a.id==='rush'?symbols.flow:a.biome?'✦':'·')
    marker.title=a.title
    marker.setAttribute('aria-label',a.title)
    marker.setAttribute('aria-pressed','false')
    challengePins.set(a.id,marker)
    // Keep the tap target inside the chart at the world seam.
    move(marker,Math.max(-half+68,Math.min(half-68,a.x)),Math.max(-half+68,Math.min(half-68,a.z)))
    marker.onclick=()=>select(a)
    get('mapChallenges').append(marker)
  }
  get('spotRecords').onclick=()=>spotBoard(selected)
  let nearbyGoal
  function nearestChallenge(p){
    let best=Infinity
    for(const a of activities){
      if(!a.card)continue
      const d=wrap(a.targetX-p.x)**2+wrap(a.targetZ-p.z)**2
      if(d<best){best=d;nearbyGoal=a}
    }
    return nearbyGoal
  }
  function plot(mark,p,x,z,labels){
    const {node}=mark
    const dx=wrap(x-p.x),dz=wrap(z-p.z)
    // Signed zero distinguishes directly ahead/behind at the exact goal.
    if(!Object.is(mark.dx,dx)||!Object.is(mark.dz,dz)||mark.azimuth!==p.azimuth){
      mark.dx=dx
      mark.dz=dz
      mark.azimuth=p.azimuth
      const bearing=angle(Math.atan2(dx,-dz)-p.azimuth)
      // Project lateral bearing continuously, including across directly behind.
      // Each marker follows the live width without measuring the HUD layout.
      const x100=Math.round(4200*Math.sin(bearing))
      if(mark.bearing!==x100){
        mark.bearing=x100
        node.style.transform='translateX('+x100/100+'%)'
      }
      const behind=Math.abs(bearing)>Math.PI/2
      if(mark.behind!==behind){
        mark.behind=behind
        node.classList.toggle('behind',behind)
      }
    }
    const hidden=!mark.shown
    // Heading and visibility may change without changing the displayed range.
    if((labels||hidden)&&(mark.labelX!==dx||mark.labelZ!==dz)){
      mark.labelX=dx
      mark.labelZ=dz
      const label=metres(Math.hypot(dx,dz))
      if(mark.label!==label){
        mark.label=label
        node.textContent=label
      }
    }
    if(hidden){mark.shown=true;node.hidden=false}
  }
  function hideMark(mark){
    if(mark.shown){mark.shown=false;mark.node.hidden=true}
  }
  const items=peers.map((_,i)=>{
    const row=document.createElement('div')
    radarMarks[i].node.style.color=seatColors[i]
    row.style.setProperty('--seat',seatColors[i])
    row.innerHTML='<i>↑</i><span></span><b></b>'
    crew.append(row)
    return row
  })
  const weatherAside=get('weatherAside'),weatherView=get('weatherView')
  const mixWeather=weatherPanel(weatherAside,game)
  let storage
  try{storage=localStorage}catch{}
  const storageFail=()=>notify('City records unavailable · Device storage')
  let book=localBook(storage,storageFail)
  exploration.load(storage,book.found)
  let daily=dailyBook(storage)
  const dailyButton=get('dailyRide')
  const showDaily=()=>{
    const route=dailyRide(), best=daily.best(route.day)
    const g=game(),blocked=dailyBlock(g,active?.enabled,isSoloNitroPractice(g))
    text(dailyButton.firstElementChild,'Daily · '+route.title)
    text(dailyButton.lastElementChild,blocked||dailyEntry(route,g?.daily,best))
    dailyButton.disabled=!!blocked
  }
  let active,selected,tab='radar',stamp=-1,revision=-1,lastResult=null,lastCrew=-1
  // Keep the expensive illustration warm across normal map open/close in
  // one foreground ride. A discarded City or an actually parked page does
  // not need its native canvas stores. A fresh open paints identical art.
  function parkArt(){
    if(panel.open)return
    const chart=get('districtGrid').querySelector('.nightAtlas')
    if(chart){chart.width=chart.height=0;chart.remove()}
    light.parkArt()
  }
  const clear=()=>{
    if(!game()?.city)parkArt()
    light.clear()
    leaveRecords()
    call='';duel.hidden=duelFlag.hidden=result.hidden=hint.hidden=crew.hidden=radar.hidden=true
    stamp=lastCrew=revision=-1
    lastResult=null
  }
  function assignBook(g){
    const mode=g.weather?.mode??'clear'
    const hot=g.handling==='adrenaline'
    const noobies=g.handling==='noobies'
    if(book.adrenaline!==hot||book.noobies!==noobies){
      if(book.noobies!==noobies)daily=dailyBook(storage,noobies)
      const prior=book
      book=localBook(storage,storageFail,mode,hot,noobies)
      for(const id of prior.found)book.found.add(id)
    }else book.mode=mode
  }
  function attach(g){
    const practice=isSoloNitroPractice(g)
    if(!practice)followCareer(g,saved,save)
    g.exploration??=exploration.follow(g)
    clearGuide()
    arrival=-1
    if(!saved.nick){saved.nick=get('nick').value;save()}
    assignBook(g)
    g.onClimate=(_,joining)=>{
      if(g!==game())return
      assignBook(g)
      const goal=active.goal
      active.book=book
      active.reset(g)
      active.goal=goal
      active.timer=0
      clear()
      if(panel.open){
        if(!weatherAside.hidden)mixWeather(g)
        if(!get('cityBook').hidden)showBook(tab)
      }
      if(!joining&&!panel.open)notify('Weather · '+forecastName(g),1750)
    }
    active=new CityChallenges(book,saved.nick,!practice&&saved.cityChallenges!==false,(...args)=>radio.chord(...args))
    recordView.forget()
    recording(g)
    active.submitGlobal=submit
    active.seq=g.events?.seq||0
    g.events=active
    clear()
  }
  function recording(g=game()){
    if(g?.city)g.recorder=saved.quickMode==='global'&&!g.arena?.active&&g.handling!=='noobies'&&!isSoloNitroPractice(g)?new StreetRecorder(ghostFinishSource(saved)):null
  }
  function canGuideField(g){
    return g?.city&&!isSoloNitroPractice(g)&&!g.player.prototype&&!g.arena?.active&&
      !g.match?.battle?.current&&!['ready','running'].includes(g.daily?.status)
  }
  function select(a){
    challengePins.get(selected?.id)?.setAttribute('aria-pressed','false')
    challengePins.get(a.id)?.setAttribute('aria-pressed','true')
    selected=a
    showBypass(a.zone)
    showVista(a)
    get('spotRecords').hidden=!a.card&&a.id!=='rush'
    showDaily()
    const district=zones[a.zone]
    panel.style.setProperty('--ink',district.color)
    for(const button of buttons){
      const id=+button.dataset.zone
      button.setAttribute('aria-pressed',String(id===a.zone))
      const wins=group(id).filter(s=>book.found.has(s.id))
      button.lastElementChild.textContent=wins.length?'✦':''
    }
    text(get('districtName'),district.name+' · R '+game().hunt.remaining(a.zone)+' left')
    const field=fieldSites.filter(v=>v.zone===a.zone)
    const sites=[...field,...group(a.zone),...viewpoints.filter(v=>v.zone===a.zone)]
    const list=get('mapSites'),rows=list.children
    // Selecting another stop in this district only changes its label and
    // pressed state. Keep the node, keyboard focus and compact scroll position.
    if(rows.length!==sites.length||sites.some((site,i)=>rows[i].dataset.spot!==site.id)){
      list.replaceChildren(...sites.map(site=>{
        const b=document.createElement('button')
        b.type='button'
        b.dataset.spot=site.id
        if(site.pocket)b.dataset.scenic=''
        if(site.fieldNote)b.dataset.fieldNote=''
        b.onclick=()=>select(site)
        return b
      }))
    }
    for(let i=0;i<sites.length;i++){
      const site=sites[i],b=rows[i]
      const found=site.fieldNote?exploration.notes.found.has(site.id):book.found.has(site.id)
      text(b,(found?'✓ ':site.pocket?'◈ ':site.fieldNote?'◆ ':'')+site.title)
      const pressed=String(a===site)
      if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed)
    }
    const g=game(),practice=isSoloNitroPractice(g),roadside=a.fieldNote&&fieldNoteStreetEntry(a)
    const fieldGuide=!!roadside&&canGuideField(g)
    const found=exploration.notes.found
    const fieldTip=found.has(a.id)?a.note:
      practice?'Field notes are saved in regular City free drive.':a.approach+' Stay inside the gold corners below 20 km/h for a moment.'
    text(get('siteTip'),a.fieldNote?fieldTip:a.pocket?a.help:practice?'Nitro test drive · Challenges and records are off for this session.':active.enabled?a.help:'Free drive · Turn Challenges on below to score.')
    text(get('mapHint'),a.fieldNote?
      (found.has(a.id)?'Discovered · ':'Drive to discover · ')+found.size+' / '+fieldSites.length+' field notes':
      book.found.size+' / '+activities.length+' stops cleared')
    text(get('travelSpot'),meetSpots.some(meet=>meet.id===a.id)?'Join meet':a.card&&active.enabled?'Go to start':'Go now')
    text(get('markSpot'),a.pocket||roadside?(scenic?.view===a?'Clear route':roadside?'Show roadside route':'Show street route'):
      active.goal===a.id?'Clear guide':'Guide me')
    get('routeActions').hidden=!!a.fieldNote&&!fieldGuide
    get('markSpot').hidden=a.fieldNote?!fieldGuide:(a.pocket?!!g.player.prototype:!active.enabled)
    get('travelSpot').hidden=!!a.fieldNote
    get('allowEvents').disabled=practice
    get('allowEvents').setAttribute('aria-checked',String(active.enabled))
    move(flag,...position(a))
    if(a.card)tab=a.card
  }
  function showBook(kind){
    if(!global&&kind==='daily')kind='radar'
    tab=kind
    resetWatch()
    const scope=global?(classOnly?'class':'all'):'local'
    for(const filter of bookFilters)filter.setAttribute('aria-pressed',String(filter.dataset.scope===scope))
    get('bookRows').scrollTop=0
    bookTabs.at(-1).hidden=!global
    text(get('bookNote'),global?'Public best per nickname · Community scores are unverified.':'Latest result per nickname on this device, including shared LAN results.')
    if(global){
      revision=book.revision
      for(const b of bookTabs)b.setAttribute('aria-pressed',String(b.dataset.kind===kind))
      const route=dailyRide()
      text(bookTitle.firstElementChild,kind==='daily'?route.title:eventById[recordSpot]?.title??globalBoards[kind].title)
      text(bookTitle.lastElementChild,'Global · Loading…')
      text(get('personalFlight'),'')
      get('bookRows').replaceChildren()
      const board=book,spot=recordSpot
      const read=recordView.select([kind,spot,route.day,board.mode,board.adrenaline].join('/'))
      const load=()=>globalRecords(kind,board,route.day,null,spot)
      const title=data=>data?.ghosts?.value&&data.overall?.[0]?
        {board:data.id,id:data.ghosts.value,driver:data.overall[0]}:null
      const draw=(data,watching=false)=>{
        const rows=classOnly?data.rows:data.overall
        watch.hidden=true
        watch.onclick=null
        if(!rows){text(bookTitle.lastElementChild,'Global records unavailable');get('bookRows').replaceChildren();return}
        text(bookTitle.lastElementChild,classOnly?(book.adrenaline?'Adrenaline':'Sport + Pro'):'Global · Top 50')
        const clip=title(data)
        const watchable=()=>!game().arena?.active&&!game().match?.battle?.running
        if(!classOnly&&clip&&watchable()){
          watch.hidden=false
          watch.disabled=watching
          text(watch,watching?'Loading drive…':'Watch #1 · '+clip.driver.name)
          watch.onclick=()=>read.watch(current=>watchLeaderWithRefresh(clip,{
            current:()=>current()&&watchable(),
            download:tape=>downloadLeader(tape.board,'value',tape.id,tape.driver),
            refresh:async()=>title(await read.refresh(load,fresh=>draw(fresh,true)))
          }),{
            start(){watch.disabled=true;text(watch,'Loading drive…')},
            play:watchLeader,
            failed(){text(watch,'Recording unavailable · Retry')},
            settled(){watch.disabled=false;if(!watchable())watch.hidden=true}
          })
        }
        const who=identity(active.nick),position=rows.findIndex(row=>identity(row.name)===who)
        const note=position<0?'Best per nickname':'You · #'+(position+1)+' / '+rows.length
        text(get('bookNote'),note+' · Unverified community scores')
        leaderboard(get('bookRows'),{rank:()=>rows.map(row=>({...row,handling:row.handling??null}))},kind,active.nick,false)
      }
      read.read(load,draw,
        ()=>text(bookTitle.lastElementChild,'Global records unavailable'))
      return
    }
    recordView.invalidate()
    revision=book.revision
    for(const b of bookTabs)b.setAttribute('aria-pressed',String(b.dataset.kind===tab))
    leaderboard(get('bookRows'),book,tab,active.nick,false)
    text(bookTitle.firstElementChild,boards[tab].title+(book.noobies?' · Noobies':book.adrenaline?' · Adrenaline':' · Sport + Pro'))
    text(bookTitle.lastElementChild,['slalom','pulse'].includes(tab)?'Fastest first':'Highest first')
    text(get('personalFlight'),book.flight?'Your longest flight · '+boards.jump.format(book.flight):'')
  }
  function page(records,drivers=false,showPins=false,passes=false,weather=false){
    if(!records)leaveRecords()
    weatherAside.hidden=!weather
    weatherView.setAttribute('aria-pressed',String(weather))
    if(weather)mixWeather(game())
    passPage=passes
    // The district tiles are unlabeled visual overlays on the pass chart.
    for(const button of buttons)button.inert=passes
    panel.classList.toggle('passMode',passes)
    get('passAside').hidden=passPins.hidden=!passes
    get('passView').setAttribute('aria-pressed',String(passes))
    if(passes){
      const p=game().player
      const known=passEntries.filter(g=>exploration.passes.has(g.id))
      const nearest=known.length?known.reduce((best,g)=>distance(g.x,g.z,p.x,p.z)<distance(best.x,best.z,p.x,p.z)?g:best):climbs[0]
      chosen=ridgeOf(p)??(streetGuide(guide)??eventById[guide]?.climb)??nearest
      selectSoloPage(false)
      if(known.some(g=>!streetDescent(g))&&!streetDescent(chosen))standings.warm(true,()=>panel.open&&passPage&&!soloPage&&!streetDescent(chosen))
    }
    driversOnly=drivers
    pins=showPins
    panel.classList.toggle('driversOnly',drivers)
    panel.classList.toggle('pinMode',pins)
    get('mapChallenges').hidden=!pins
    get('driverAside').hidden=!drivers
    get('mapAside').hidden=drivers||passes||weather
    get('pinView').setAttribute('aria-pressed',String(pins))
    onlineTab.setAttribute('aria-pressed',String(drivers))
    get('bookView').setAttribute('aria-pressed',String(records))
    get('mapView').setAttribute('aria-pressed',String(!records&&!drivers&&!pins&&!passes&&!weather))
    get('mapBody').hidden=records
    get('cityBook').hidden=!records
    // Pins is the challenge page; never leave its Go now aimed at a vista.
    if(pins&&(selected?.pocket||selected?.fieldNote))select(group(selected.zone)[0])
    else showBypass(selected?.zone)
    if(records)showBook(tab)
    stamp=-1
    panel.scrollTop=0
    if(passes&&panel.open)revealChosenPass()
  }
  function open(){
    const g=game()
    if(!g.city||panel.open||!active)return
    exploration.notes.mergeStored()
    paintAtlas(get('districtGrid'))
    park()
    const nearby=group(g.district)
    const vista=!g.player.ridge&&!g.player.prototype&&localPocket(g.player.x,g.player.z)
    const focus=eventById[active.goal]??viewpoints.find(v=>v.pocket===vista)??eventById[g.lastStop]
    select(scenic?.view??(focus?.zone===g.district&&!focus.climb?focus:nearby[0]))
    if(active.result)tab=active.result.kind
    selection=0
    text(notice,'')
    const crew=!!(g.localRiders??g.match?.drivers)?.length
    page(false,crew&&!g.arena?.active,false,!crew&&!!(g.player.ridge||guide)&&!g.arena?.active)
    global=saved.quickMode==='global'
    classOnly=false
    recordSpot=null
    panel.showModal()
    if(passPage)revealChosenPass()
    stamp=-1
    update(g)
  }
  function close(){
    if(panel.open){leaveRecords();panel.close();park();stamp=-1}
  }
  for(const button of buttons)button.onclick=()=>{
    if(driversOnly||passPage||!weatherAside.hidden)page(false)
    select(group(+button.dataset.zone)[0])
  }
  weatherView.onclick=()=>page(false,false,false,false,true)
  onlineTab.onclick=()=>page(false,true)
  get('passView').onclick=()=>page(false,false,false,true)
  get('pinView').onclick=()=>page(false,false,true)
  for(const b of bookTabs)b.onclick=()=>{recordSpot=null;showBook(b.dataset.kind)}
  get('cityStop').onclick=open
  get('leaveMap').onclick=close
  loopButton.onclick=()=>{
    const g=game()
    if(tour){tour=null;showBypass(selected?.zone);return}
    if(!canFollowSouthLoop(g)||isSoloNitroPractice(g)||g.player.airborne)return
    clearGuide()
    close()
    // Only the explicit Start action uses normal map travel. Merely opening
    // City or Explore leaves the player and their saved parking alone.
    const before=g.warps
    travel('dawn',southLoopStart)
    if(g!==game()||g.warps===before)return
    active.goal=''
    active.timer=0
    tour=new SouthLoopGuide(g)
  }
  get('markSpot').onclick=()=>{
    if(!selected)return
    if(selected.pocket||selected.fieldNote){
      if(scenic?.view===selected){clearGuide();close();return}
      const g=game()
      if(selected.fieldNote&&!canGuideField(g))return
      const entry=selected.fieldNote?fieldNoteStreetEntry(selected):pocketEntry(selected.pocket,g.match?.seat)
      const route=entry&&planScenicStreetRoute(g.player,entry)
      if(!route){
        text(get('siteTip'),selected.fieldNote?
          'No roadside route from here · Join a regular avenue. '+selected.approach:
          'No street route from here · Join a regular avenue or use Go now.')
        return
      }
      // Independent from challenge targets, records, travel and parking.
      clearGuide()
      scenic=new ScenicStreetGuide(selected,route,g.warps)
      const line=scenicRouteSvg(route)
      for(const path of scenicLines)path.setAttribute('d',line)
      active.goal=''
      active.timer=0
      close()
      return
    }
    clearGuide()
    if(active.goal===selected.id){active.goal='';active.timer=0}
    else active.target(selected.id)
    close()
  }
  get('travelSpot').onclick=()=>{
    if(selected.fieldNote)return
    clearGuide()
    close()
    const vista=selected.pocket
    if(!vista){travel(selected.id);return}
    travel(vista.anchor,{...pocketEntry(vista,game()?.match?.seat),vista:vista.id})
  }
  dailyButton.onclick=()=>{
    if(dailyBlock(game(),active?.enabled,isSoloNitroPractice(game())))return
    const route=dailyRide()
    close()
    clearGuide()
    travel(route.spot)
    const city=game()
    if(city?.city)city.daily=new DailyAttempt(route,city,daily,(ms,day)=>submit('daily',ms,day))
  }
  get('mapView').onclick=()=>page(false)
  get('bookView').onclick=()=>{recordSpot=null;page(true)}
  for(const filter of bookFilters)filter.onclick=()=>{
    if(filter.getAttribute('aria-pressed')==='true')return
    global=filter.dataset.scope!=='local'
    classOnly=filter.dataset.scope==='class'
    showBook(tab)
  }
  get('allowEvents').onclick=()=>{
    if(isSoloNitroPractice(game()))return
    const enabled=!active.enabled
    saved.cityChallenges=enabled
    save()
    if(!enabled)game()?.daily?.fail(game().time,'Challenges off')
    active.toggle(game(),enabled)
    clear()
    select(selected)
  }
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return
    const box=panel.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
  })
  function update(g){
    if(!active)return
    const p=g.player
    const refresh=g.time<stamp||g.time-stamp>=.074
    const group=g.localRiders??g.match?.drivers
    const now=performance.now()
    if(g.returnAt>=0&&arrival!==g.returnAt){
      arrival=g.returnAt
      radio.chord([86,81,76,67,55],.066,.062)
    }
    if(passStreet&&refresh&&!panel.open){
      const outcome=passStreet.update(g)
      if(outcome==='plotted')drawPassStreet()
      else if(outcome!=='following'&&outcome!=='queued'){
        if(outcome==='arrived')notify(passStreet.arrival,4400)
        else if(outcome==='off-route')notify('Left the pass route · Open Passes to replot')
        else if(outcome==='unavailable')notify('No street route here · Join an avenue and reopen Passes')
        guide='';passStreet=null
      }
    }
    if(scenic&&refresh&&!panel.open){
      const field=scenic.view.fieldNote
      const outcome=field&&!canGuideField(g)?'cancelled':scenic.update(p,g.warps)
      if(outcome==='arrived')notify(field?'Roadside approach · '+scenic.view.approach:'Arrived · '+scenic.view.title,field?4200:undefined)
      else if(outcome==='off-route')notify('Left the street route · Open Map to replot')
      if(outcome!=='following')scenic=null
    }
    if(tour&&refresh){
      const outcome=tour.update(g)
      if(outcome!=='following'){
        tour=null
        if(outcome==='done')notify('South Loop complete · Explore the city',1800)
        if(panel.open)showBypass(selected?.zone)
      }
    }
    const nextTurn=tour?.focus
    // A ridge or test vehicle never uses the street challenge arrow.
    const passLeg=passStreet?.leg
    const focus=p.ridge||p.prototype?null:nextTurn??scenic??passLeg??(streetGuide(guide)??active.focus())
    const lightOn=light.update(g,refresh)
    if(lightOn||saved.hideCityRadar||g.lookBack){
      if(!radar.hidden)radar.hidden=true
    }else{
      const goal=g.match?.battle?.goal||!p.ridge&&!p.prototype&&((g.daily?.status==='running'||g.daily?.status==='ready')?g.daily.target:focus||
        active.enabled&&(refresh||!nearbyGoal?nearestChallenge(p):nearbyGoal))
      let visible=!!goal
      for(let i=0;i<3;i++){
        const d=group?.[i],mark=radarMarks[i]
        if(d?.previous&&now-d.lastReceived<=1700&&Number.isFinite(d.gap)&&(sameRoad(p,d.remote)||!p.ridge)){
          const target=p.ridge||!d.remote.ridge?d.remote:mapPoint(d.remote)
          plot(mark,p,target.x,target.z,refresh)
          visible=true
        }else hideMark(mark)
      }
      if(goal)plot(radarMarks[3],p,goal.targetX??goal.x,goal.targetZ??goal.z,refresh)
      else hideMark(radarMarks[3])
      // Only the child markers are ours; the layout editor can still
      // temporarily change the outer card's actual hidden state.
      const hideRadar=!visible
      if(radar.hidden!==hideRadar)radar.hidden=hideRadar
    }
    if(!refresh)return
    stamp=g.time
    const field=g.exploration?.field.take()
    if(field)notify('Field note found · '+field.title,2300)
    const discovery=g.exploration?.take()
    if(discovery){
      notify(discovery.gate.name+' · Pass found  '+discovery.count+'/'+exploration.routes)
      radio.chord([55,62,69,79],.06,.091)
    }
    if(panel.open){
      if(passPage&&soloPage)updateStandalonePass()
      else if(passPage&&chosen&&passCount!==exploration.passes.size)chooseGate(chosen)
      else if(passPage&&streetDescent(chosen))updatePassAction(chosen,exploration.passes.has(chosen.id))
      drawDrivers(g,now)
      const spot=mapPoint(p)
      move(self,spot.x,spot.z,p.azimuth)
      if(!global&&!get('cityBook').hidden&&revision!==book.revision)showBook(tab)
    }
    if(!lightOn&&(group||lastCrew!==0)){
      let visible=0
      for(let i=0;i<items.length;i++){
        const d=group?.[i],row=items[i]
        const hide=!d?.previous||now-d.lastReceived>1700||!Number.isFinite(d.gap)
        if(row.hidden!==hide)row.hidden=hide
        if(row.hidden)continue
        visible++
        const together=sameRoad(p,d.remote)
        setHidden(row.firstElementChild,!together&&p.ridge)
        const at=together?d.remote:mapPoint(d.remote)
        alignArrow(row.firstElementChild,p,at.x,at.z)
        text(row.children[1],d.friend.nick)
        text(row.lastChild,d.away?'Paused':!together?(d.remote.ridge?'Pass '+ridgeOf(d.remote).number:'City'):metres(d.gap))
      }
      lastCrew=visible
      if(crew.hidden!==!visible)crew.hidden=!visible
    }
    if(showDuel(g)||lightOn||p.ridge||p.prototype||!active.enabled&&!guide&&!scenic&&!tour){
      setHidden(hint,true)
      setHidden(result,true)
      return
    }
    const sprint=g.daily
    const dailyInfo=sprint&&(!streetGuide(guide)||sprint.status==='running')&&
      (sprint.target&&sprint.status!=='failed'||g.time-sprint.finishedAt<4)
    const a=focus
    const info=active.timer>g.time
    setHidden(hint,g.lookBack||!info&&!a&&!dailyInfo)
    if(!hint.hidden&&!dailyInfo){
      let message='',label=''
      const arrow=hint.firstElementChild
      setHidden(arrow,!a)
      if(a){
        let x=a.targetX??a.x,z=a.targetZ??a.z
        if(a.id==='deck'&&p.x>374&&p.x<468&&p.z>=136&&p.z<=222){
          if(p.altitude>13.7){x=420;z=180}
          else if(p.altitude>6.6&&p.x>445){x=454;z=208}
          else if(p.altitude>6.6&&p.z<161){x=454;z=154}
          else if(p.x<395){x=386;z=154}
        }
        alignArrow(arrow,p,x,z)
        label=(a===nextTurn?'South Loop':a===scenic?scenic.view.title:a===passLeg?passLeg.view.number+' · '+passLeg.view.name:streetDescent(a)?a.number+' · '+a.name:a.climb?a.climb.number+' · '+a.title:eventById[active.goal].title)+
          ' · '+metres(distance(p.x,p.z,x,z))
      }
      const id=a?.event??(active.pulse?'pulse':active.slalom?'slalom':null)
      if(streetDescent(a))message=exploration.passes.has(a.id)?
        'Map → Passes → Start descent':a===orbitGate?'Stay on the west road and drive past the blue ring.':a.approach
      else if(a&&a===nextTurn)message=tour.message
      else if(a&&a===scenic)message=scenic.instruction
      else if(a&&a===passLeg)message=passLeg.instruction
      else if(timedStreet(id)&&active[id])message=gateProgress(eventById[id],active[id],g.time-active[id+'At'])
      else if(info)message=active.status
      else if(timedStreet(id))message=gateReady

      text(hint.lastChild.firstChild,label||message)
      text(hint.lastChild.lastChild,label?message:'')
    }
    if(!hint.hidden&&dailyInfo){
      const arrow=hint.firstElementChild,target=sprint.target
      setHidden(arrow,!target||sprint.status==='failed')
      if(!arrow.hidden)alignArrow(arrow,p,target.x,target.z)
      text(hint.lastChild.firstChild,'Daily · '+sprint.route.title)
      text(hint.lastChild.lastChild,dailyStatus(sprint))
    }
    setHidden(result,g.time>=active.resultUntil||!active.result||
      !!saved.hideCityDrift&&['drift','flow'].includes(active.result.kind))
    if(!result.hidden&&(lastResult!==active.result||revision!==book.revision)){
      lastResult=active.result
      revision=book.revision
      const {kind,best,overall}=active.result
      text(result.firstElementChild,overall?.length?boards[kind].title+' · Global':best?'Personal best · Flight':boards[kind].title+' · Local')
      leaderboard(result.lastElementChild,overall?.length?{rank:()=>overall}:book,kind,active.nick,true)
      tab=kind
    }
  }
  return {attach,open,close,update,clear,parkArt,recording,get visible(){return panel.open},get book(){return book},
    get summitPreview(){return panel.open&&passPage&&!soloPage&&!streetDescent(chosen)&&!summit.hidden&&!summit.disabled?chosen:null}}
}
