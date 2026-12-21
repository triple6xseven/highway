import {block,elevation,roofLane} from './atlas.js'
import {glasslineBypass,glasslineNorthBypass} from './glassline-roads.js'
import {basilicaGalleryBypass} from './basilica-roads.js'
import {southLoopSigns} from './south-loop-signs.js'

// The Glassline tower is a stunt, not a through street: the grade-level
// atrium blocks x=480. The north/south approaches can both bypass it via
// x=360 using the signed junctions. Keep signs on the verge ahead of the tall
// masts; boards behind them are unreadable on a low chase camera.
export const skyglassSigns=[
  {x:498,z:178,heading:-1,turn:-1,crossing:120,note:'STUNT'},
  {x:458,z:-176,heading:1,turn:1,crossing:-120,note:'NO THRU'}
]

// Both east/west approaches turn south at the next intersection. The
// opposite verge has the cleanest view from the travel lane on these two
// blocks: the standard right verge has a line of tall lamps.
export const skyglassCrossingSigns=glasslineBypass.junctions.map(junction=>{
  const heading=Math.sign(Math.sin(junction.heading))
  return {x:junction.x-heading*18,z:junction.z-heading*18,heading,turn:junction.turn,
    axis:'x',note:'NO THRU',crossing:junction.x}
})
// Across both Roof Runner approaches the ordinary road heads north.
export const glasslineNorthSigns=glasslineNorthBypass.junctions.map(junction=>{
  const heading=Math.sign(Math.sin(junction.heading))
  const distance=junction.z-glasslineNorthBypass.bypassZ
  // Use the outer, unobstructed verges. Keeping the two upper panels in
  // their own tiles also leaves the original Skyglass sign's tile alone.
  const verge=distance===240?19:-19
  return {x:junction.x-heading*18,z:junction.z+verge,road:junction.z,heading,turn:junction.turn,
    axis:'x',note:'NORTH '+distance+'M',crossing:junction.x,north:true}
})
// The rear of Roof Runner is a solid wall, not the northbound launch.
// On the reverse approach the last through street feeds the east avenue.
// Mount ahead of the tower frontage so it cannot hide the arrowhead.
const rearApproach={x:roofLane+18,z:glasslineNorthBypass.bypassZ-48,heading:1,turn:-1,note:'NO THRU',north:true}
const signs=[rearApproach,...skyglassSigns,...skyglassCrossingSigns,...glasslineNorthSigns,...basilicaGalleryBypass.signs,...southLoopSigns]

// Road-sign lettering is stitched into the opaque city tile. Block, sans
// strokes read wider than a decorative font and need no extra atlas/draw.
const glyph={
  A:[[0,0,.5,1],[.5,1,1,0],[.23,.43,.77,.43]],
  B:[[0,0,0,1],[0,1,.76,1],[.76,1,.98,.79],[.98,.79,.78,.54],[.78,.54,0,.54],
    [.78,.54,1,.26],[1,.26,.76,0],[.76,0,0,0]],
  C:[[1,1,.21,1],[.21,1,0,.79],[0,.79,0,.21],[0,.21,.21,0],[.21,0,1,0]],
  E:[[1,1,0,1],[0,1,0,0],[0,.52,.78,.52],[0,0,1,0]],
  H:[[0,0,0,1],[0,.52,1,.52],[1,0,1,1]],
  I:[[0,1,1,1],[.5,1,.5,0],[0,0,1,0]],
  L:[[0,1,0,0],[0,0,1,0]],
  M:[[0,0,0,1],[0,1,.5,.49],[.5,.49,1,1],[1,1,1,0]],
  N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],
  O:[[0,.18,0,.82],[0,.82,.18,1],[.18,1,.82,1],[.82,1,1,.82],[1,.82,1,.18],[1,.18,.82,0],[.82,0,.18,0],[.18,0,0,.18]],
  P:[[0,0,0,1],[0,1,.77,1],[.77,1,1,.79],[1,.79,.77,.53],[.77,.53,0,.53]],
  R:[[0,0,0,1],[0,1,.77,1],[.77,1,1,.79],[1,.79,.77,.52],[.77,.52,0,.52],[.49,.52,1,0]],
  S:[[.95,1,.21,1],[.21,1,0,.83],[0,.83,.11,.61],[.11,.61,.88,.42],[.88,.42,1,.22],[1,.22,.79,0],[.79,0,.02,0]],
  T:[[0,1,1,1],[.5,1,.5,0]],
  U:[[0,1,0,.2],[0,.2,.21,0],[.21,0,.79,0],[.79,0,1,.2],[1,.2,1,1]],
  Y:[[0,1,.5,.53],[1,1,.5,.53],[.5,.53,.5,0]],
  1:[[.16,.71,.55,1],[.55,1,.55,0],[.17,0,.92,0]],
  2:[[.04,.8,.24,1],[.24,1,.78,1],[.78,1,.97,.78],[.97,.78,.04,0],[.04,0,.97,0]],
  4:[[.80,0,.80,1],[.80,1,.04,.32],[.04,.32,.99,.32]]
}
glyph[0]=glyph.O
const amber=0xffbc69,ice=0x8ff8ee,cream=0xfff0d9,steel=0x5a4a60,black=0x19142a
const width=11.6,height=3.48
function sign(m,{x,z,heading,turn,title='BYPASS',note,axis,north,accent,face=black}){
  const y=elevation(x,z),front=-heading,across=axis==='x',trim=accent??(north?ice:amber)
  const box=(h,w,t,d,color,mode)=>m.box(x,y+h,z,across?d:w,t,across?w:d,color,mode)
  // The post is thicker than the panel. Stop below the lettering on either axis.
  box(-.05,.26,2.45,.39,steel)
  box(-.05,.54,.27,.68,0x42344d,4)
  box(2.3,width,height,.22,steel)
  // In an east-facing car, right is south. Rotate dimensions, panel and
  // arrow together; the opposite approach still points to the same road.
  const point=(u,h,depth=.121)=>across?[x+front*depth,y+h,z+heading*u]:[x+front*u,y+h,z+front*depth]
  const quad=(p,q,r,s,color)=>m.quad(point(...p),point(...q),point(...r),point(...s),color,2)
  const rect=(l,b,r,t,color)=>quad([l,b],[r,b],[r,t],[l,t],color)
  rect(-5.65,2.45,5.65,5.63,face)
  const stroke=(x,y,X,Y,r,color)=>{
    const dx=X-x,dy=Y-y,k=r/Math.hypot(dx,dy)
    const a=dx*k,b=dy*k
    // Extend neighbouring strokes under each other so there are no gaps.
    const p=(u,v)=>[u,v,.128]
    quad(p(x-a-b,y-b+a),p(X+a-b,Y+b+a),p(X+a+b,Y+b-a),p(x-a+b,y-b-a),color)
  }
  function letters(word,center,y,w,h,space,r,color){
    const steps=word.length*(w+space)-space
    for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){
      const x=center-steps*.5+i*(w+space)
      stroke(x+a*w,y+b*h,x+c*w,y+d*h,r,color)
    }
  }
  const compact=title.length>6
  letters(title,-1.42*turn,4.03,compact?.77:1.02,1.28,compact?.21:.33,.118,cream)
  letters(note,0,2.76,.81,.81,.30,.095,trim)
  rect(-5.36,3.68,5.36,3.78,trim)
  // The head is on the physical route side, including on the opposed
  // approach. Use a straight navigation arrow, not a racing-zone icon.
  const arrow=(u,v)=>[turn*(4.08+u),4.63+v,.128]
  quad(arrow(-1.07,-.19),arrow(.13,-.19),arrow(.13,.19),arrow(-1.07,.19),cream)
  quad(arrow(.02,-.64),arrow(.94,0),arrow(.02,.64),arrow(.02,.64),cream)
}
export function paintSkyglassWayfinding(m,tile){
  for(const s of signs)if(Math.abs(tile.x-s.x)<block*.5&&Math.abs(tile.z-s.z)<block*.5)sign(m,s)
}
