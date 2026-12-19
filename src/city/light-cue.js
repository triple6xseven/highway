import {distance} from './atlas.js'
import {challengeRange,maxCharge,fieldSize} from './light-heat.js'

const metres=n=>Math.ceil(n)+' m'
const time=n=>Math.max(0,Math.ceil(n))+' s'
const gap=(p,o)=>distance(p.x,p.z,o.x,o.z)
const out={duel:'Lost the sprint',storm:'Storm discharge',left:'Left the course',finish:'Final sprint',timeout:'Out of time'}

// Called at the text refresh rate. Direction and name tags track the
// rendered pose every frame. A horn starts a knockout immediately, while
// a free-drive invite still waits for the other driver to opt in.
export function lightCue(g,nav){
  const a=g.arena,h=a.field,c=a.mine,p=g.player
  const total=h?.cars.length??0
  const field=h?.solo?c.pickups+' / 3':h?h.alive+' / '+total:time(a.grid)
  const unit=h?.solo?'Charges':h?'Left':a.bots?fieldSize+' cars':'No AI'
  const result=a.result
  if(result){
    const win=result.place===1&&!result.out
    return {kind:win?'victory':'out',field:h?.solo?field:'#'+result.place,unit:h?.solo?unit:'Finish',
      stage:h?.solo?'Storm Run':'Last Light',
      title:win?h?.solo?'Storm cleared':'Last Light · Won':out[result.out]||'Eliminated',
      info:(h?.solo?c.pickups+' charges':result.wins+(result.wins===1?' duel won':' duels won'))+' · '+result.time.toFixed(1)+' s'}
  }
  if(!h||!c){
    const n=[1,2,4,8].filter(v=>a.mask&v).length
    return {kind:'grid',field,unit,stage:a.offered?'Race invite':'Starting soon',
      title:a.offered?'Join Last Light':n+' on grid',
      info:a.bots||n>1?'Last driver standing wins':a.offered?'Last driver wins':'Solo becomes Storm Run'}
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
      title:h.solo?'Reach the gate':'First across wins',info:'Finish · '+metres(gap(p,h.finish))}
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
      info:(opening?'Finish first':split)+' · ⚑ '+metres(target)}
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
    title:missed?'Move within '+challengeRange+' m':a.time<8?'Last driver wins':dest,
    info:missed||a.time<8?'Honk nearby to duel':c.rank===5?'Max power · Stay inside':'Green cells boost power'}
}
