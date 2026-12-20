import {half,size} from './grid.js'
import {cityPockets,localPocket,pocketEntry} from './pockets.js'

// The colored contours follow the terrain blend, not roads. Separate
// street arrows mark real arrival poses; badges are map callouts, so the
// small layout can leave the district buttons' centers free.
const art={
  windglass:{short:'Windglass',badge:[918,-994],compact:[452,-986],
    icon:'M3 19h18M5 19l2-8 3-2-2 10m3 0 2-13 3-2-2 15m3 0 2-8 3 2-2 6M3 7l4-1m11 1 4-1'},
  copper:{short:'Copper',badge:[914,145],compact:[920,354],
    icon:'M12 21v-9m-8 4h16M8 19h8M3 11l4-5 5 2 3-4 6 6-5 4-6-2-5 2z'},
  moonchalk:{short:'Moonchalk',badge:[647,877],compact:[438,823],
    icon:'M3 19h18M5 16h14l2 3M7 13h7l4 3M10 13l1-4M13 3a5 5 0 0 0 6 6 5 5 0 0 1-6-6z'}
}
const pct=n=>100*(n+half)/size+'%'
const pos=(x,z)=>[x+half,z+half]
const n=v=>Number(v.toFixed(2))
const hex=v=>'#'+v.toString(16).padStart(6,'0')
// The outer rim is the authored blend radius. For the inner (named) district
// sample the SAME predicate as the driving HUD, once while building the map.
// Weight is radial in normalized ellipse space, so one axis determines both.
function contours(p){
  let inside=0,outside=1
  for(let i=0;i<18;i++){
    const r=(inside+outside)/2
    if(localPocket(p.x+p.rx*r,p.z)===p)inside=r
    else outside=r
  }
  const [x,z]=pos(p.x,p.z)
  const shape=(kind,r)=>`<ellipse class="${kind}" cx="${x}" cy="${z}" rx="${n(p.rx*r)}" ry="${n(p.rz*r)}"/>`
  return shape('vistaRegionFill',1)+shape('vistaContour',(inside+outside)/2)
}
export function vistaEntryTransform(p,seat=0){
  const {x,z,azimuth}=pocketEntry(p,seat)
  return `translate(${x+half} ${z+half}) rotate(${n(azimuth*180/Math.PI)})`
}
function leader(from,p){
  const [x,z]=pos(...from),[tx,tz]=pos(p.x-p.rx*.64,p.z)
  return `M${x} ${z}L${tx} ${tz}`
}
export function vistaMapMarkup(){
  const fields=[],buttons=[]
  for(const p of cityPockets){
    const {badge,compact,icon,short}=art[p.id],ink=hex(p.palette[2])
    fields.push(`<g class="vistaRegion" data-vista-field="${p.id}" style="--vista:${ink}">
      ${contours(p)}
      <path class="vistaLeader vistaLeaderWide" d="${leader(badge,p)}"/>
      <path class="vistaLeader vistaLeaderCompact" d="${leader(compact,p)}"/>
      <g class="vistaArrival" data-vista-entry="${p.id}" transform="${vistaEntryTransform(p)}">
        <circle r="49"/><path d="M0 -34L23 24 0 13 -23 24Z"/>
      </g>
    </g>`)
    buttons.push(`<button type="button" class="vistaPin" data-vista-pin="${p.id}" aria-pressed="false"
      aria-label="${p.title}" title="${p.title}" style="--vista:${ink};--pin-x:${pct(badge[0])};--pin-z:${pct(badge[1])};--small-x:${pct(compact[0])};--small-z:${pct(compact[1])}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>
      <span aria-hidden="true">${short}</span>
    </button>`)
  }
  return `<svg id="mapVistaFields" viewBox="0 0 ${size} ${size}" aria-hidden="true" hidden>${fields.join('')}</svg>
    <div id="mapVistaPins" role="group" aria-label="Scenic areas" hidden>${buttons.join('')}</div>`
}
