import {distance} from './atlas.js'
import {challengeRange,maxCharge} from './light-heat.js'
import {isSoloNitroPractice} from '../nitro-practice.js'

const metres=n=>Math.ceil(n)+' m'
const time=n=>Math.max(0,Math.ceil(n))+' s'
const gap=(p,o)=>distance(p.x,p.z,o.x,o.z)
const out={duel:'Lost the duel',storm:'Storm drained your charge',left:'Left the course',finish:'Another driver won',timeout:'Time ran out'}

// Describe the action offered by the map. A guest sending Join is not
// admitted until the host confirms their seat; never call that a start.
export const lightWaiting=g=>!!g.match&&!g.match.finished&&g.arena.requested(g,g.match)

export function lightEntry(g,bots){
  const a=g.arena,p=g.player
  if(a.active)return {label:a.result?'Return to free drive':'Retire from round',detail:'Last Light'}
  const blocked=isSoloNitroPractice(g)?'Off in test drives':
    p.ridge?'Return to city streets':p.prototype?'Use a garage car':
    g.match?.battle?.current?'Finish the street duel':g.match?.localAway?'Return to the city':
    a.phase&&!a.offered?'Round already started':null
  if(blocked)return {label:'Last Light',detail:blocked,disabled:true}
  if(lightWaiting(g))return {label:'Join requested',detail:'Waiting for host',disabled:true}
  if(a.offered)return {label:'Join Last Light',detail:'Grid closes in '+time(a.grid)}
  const m=g.match&&!g.match.finished?g.match:null
  if(m&&!m.host)return {label:'Request to join',detail:'Last Light'}
  const solo=!bots&&!(m?.drivers.some(d=>d.previous&&!d.away))
  return {label:solo?'Start Storm Run':'Start Last Light',detail:g.daily?.status==='running'?'Ends daily sprint':
    bots?'Honk to duel':solo?'3 cells, then the gate':'No AI drivers'}
}

function lightGrid(g){
  const a=g.arena
  if(lightWaiting(g))return {kind:'grid',field:time(a.joinRequest.until-g.time),unit:'To retry',stage:'Last Light · Join',
    title:'Waiting for host',info:'Keep driving for now'}
  if(a.offered){
    const entry=lightEntry(g,a.bots)
    return {kind:'grid',field:time(a.grid),unit:'To join',stage:'Last Light · Invite',
      title:entry.disabled?'Cannot join yet':'Join the grid?',info:entry.disabled?entry.detail:'Keep driving to skip'}
  }
  const mask=a.mask,n=(mask&1)+(mask>>1&1)+(mask>>2&1)+(mask>>3&1)
  return {kind:'grid',field:time(a.grid),unit:'To start',stage:'Last Light · Grid',
    title:n+(n===1?' driver ready':' drivers ready'),info:!a.bots&&n===1?'Alone: solo Storm Run':'Starts automatically'}
}

// Called at the text refresh rate. Direction and name tags track the
// rendered pose every frame. A horn starts a knockout immediately, while
// a free-drive invite still waits for the other driver to opt in.
export function lightCue(g,nav){
  const a=g.arena,h=a.field,c=a.mine,p=g.player
  const total=h?.cars.length??0
  if(!h||!c)return lightGrid(g)
  const field=h.solo?c.pickups+' / 3':h.alive+' / '+total
  const unit=h.solo?'Cells':'Left'
  const result=a.result
  if(result){
    const win=result.place===1&&!result.out
    return {kind:win?'victory':'out',field:h.solo?field:'#'+result.place,unit:h.solo?unit:'Finish',
      stage:'Free drive in '+time(result.until-g.time),
      title:win?h.solo?'Storm cleared':'Last Light · Won':out[result.out]||'Eliminated',
      info:(h.solo?c.pickups+(c.pickups===1?' cell':' cells'):result.wins+(result.wins===1?' duel won':' duels won'))+' · '+result.time.toFixed(1)+' s'}
  }
  const cue={field,unit,charge:c.charge/maxCharge,remaining:h.solo?Math.min(3,c.pickups):h.alive,total:h.solo?3:total}
  const zone=gap(p,h.ring)-h.ring.radius
  const pair=c.pair
  if(!h.finish&&nav===h.ring&&zone>=-8){
    const danger=zone>0
    return {...cue,kind:danger?'danger':'edge',stage:pair?'Duel · '+time(a.remaining):'Shrinking ring',
      title:danger?'Get inside · '+metres(zone):'Turn back inside',
      info:danger?'Storm drains you in '+time(c.charge/(1+Math.min(.72,zone/320))):'Stay out of the storm'}
  }
  if(h.finish){
    return {...cue,kind:'final',stage:(h.solo?'Storm Run':'Final sprint')+' · '+time(a.remaining),
      title:h.solo?'Reach the gold gate':'Race to the gold gate',info:'Finish · '+metres(gap(p,h.finish))}
  }
  if(pair){
    const incoming=pair.b===c
    const rival=incoming?pair.a:pair.b
    const name=a.name(g,rival.id)
    const target=gap(p,pair.target),lead=Math.round(gap(rival,pair.target)-target)
    const opening=a.remaining>36
    const split=Math.abs(lead)<3?'Side by side':Math.abs(lead)+' m '+(lead>0?'ahead':'behind')
    return {...cue,kind:'sprint',incoming,opponent:rival.id,
      stage:(opening?incoming?'Incoming duel':'Duel started':'Knockout')+' · '+time(a.remaining),
      title:opening?'Race '+name:'Beat '+name,
      info:(opening?'Gold gate':split)+' · ⚑ '+metres(target)}
  }
  const dest=nav===h.ring||!nav?'Stay inside the ring':'Charge · '+metres(gap(p,nav))
  if(h.solo)return {...cue,kind:'charge',stage:'Storm Run · '+time(90-a.time),title:'Grab 3 green cells',info:dest}
  if(c.ready>a.time&&c.wins>0){
    return {...cue,kind:'survived',stage:'Duel won · LV '+c.rank,title:'You stay in',info:dest}
  }
  const near=a.nearby()
  if(near){
    return {...cue,kind:'challenge',stage:'Knockout · '+metres(gap(p,near)),
      title:'Honk to race '+a.name(g,near.id),info:'First to the gate stays in'}
  }
  const missed=a.time<(a.miss||0)
  return {...cue,kind:'charge',stage:'Last Light · LV '+c.rank,
    title:missed?'Find a free rival':a.time<8?'Honk to start a duel':dest,
    info:missed||a.time<8?'Free rival within '+challengeRange+' m':c.rank===5?'Max power · Stay inside':'Green cells boost power'}
}
