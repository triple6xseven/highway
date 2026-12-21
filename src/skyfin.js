// A wide-bodied street tuner built in the same indexed paint/trim draw as the fleet.
// All dimensions are metres in the shared wheel frame; the nose points toward -Z.
import { DataUtils } from 'three'
import { skyfinFinish } from './skyfin-finish.js'

// z, maximum half-width, bonnet/deck centre height, fender crown height.
// The deep side scallop sits between prominent, roughly tyre-centred haunches.
const hull=[
  [-2.145,.908,.746,.748],[-2.08,.973,.769,.784],[-1.88,1.04,.802,.824],
  [-1.62,1.086,.850,.882],[-1.38,1.100,.877,.914],[-1.10,1.052,.896,.893],
  [-.90,1.006,.913,.906],[-.45,.980,.914,.899],[.05,.976,.917,.904],
  [.45,.987,.923,.924],[.90,1.032,.938,.961],[1.13,1.076,.956,1.004],
  [1.38,1.121,.960,1.033],[1.61,1.117,.945,1.019],[1.85,1.079,.911,.956],
  [2.068,1.015,.850,.888],[2.149,.932,.795,.809]
]
function sample(z){
  let i=1
  while(i<hull.length-1&&hull[i][0]<z)i++
  const a=hull[i-1],b=hull[i],t=(z-a[0])/(b[0]-a[0])
  return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t)
}
// Flat, slightly tucked sides below the shoulder. Graphics share the exact
// cross-section rather than sitting on a box around the car.
const doorX=(w,y)=>w-.025+.050*(y-.52)
const sideX=(z,y)=>doorX(sample(z)[0],y)
const pi=Math.PI
const axle=1.38, radius=.397, archSlices=16
const paintSide=[-1,1]

// These are the ACTUAL top rails used for the bonnet; the factory graphic
// follows the panels rather than hovering above a guessed plane.
function hoodY(z,x){
  const [w,h,f]=sample(z),u=Math.abs(x)
  const rails=[[0,h],[w*.43,h+.008],[w*.69,h+.011],[w*.82,f+.009],[w-.074,f],[w-.019,f-.030],[w,f-.069]]
  let i=1;while(i<rails.length-1&&rails[i][0]<u)i++
  const [a,b]=[rails[i-1],rails[i]],t=Math.max(0,Math.min(1,(u-a[0])/(b[0]-a[0])))
  return a[1]+(b[1]-a[1])*t
}

// The body is a single continuous smooth sweep. Set the rear pigment only
// after normal generation so the transition has no crease or duplicate skin.
function lacquer(p,start,pigment,minZ=-Infinity){
  const {finishes,positions}=p.data,half=DataUtils.toHalfFloat,unhalf=DataUtils.fromHalfFloat
  const tag=half(6)
  for(let i=start;i<p.count;i++){
    const k=4*i
    if(positions[3*i+2]<=minZ||!(finishes[k+3]&0x8000))continue
    const shade=unhalf(finishes[k]);for(let c=0;c<3;c++)finishes[k+c]=half(pigment[c]*shade)
    finishes[k+3]=tag
  }
}
function shell(p,parts,s,stations,iris){
  const {paint,carbon,black}=parts
  const rows=stations.map(z=>{
    const [w,h,f]=sample(z),pt=(x,y)=>[s*x,y,z]
    const d=Math.abs(Math.abs(z)-axle)
    const cut=d<=radius+1e-8?.342+Math.sqrt(Math.max(0,radius*radius-d*d)):.184
    const base=Math.max(cut+.040,f-.156)
    return [pt(0,h),pt(w*.43,h+.008),pt(w*.69,h+.011),
      pt(w*.82,f+.009),pt(w-.074,f),pt(w-.019,f-.030),
      pt(w,f-.069),pt(doorX(w,base),base),pt(doorX(w,cut),cut),
      pt(doorX(w,cut)-.055,cut-.016),pt(.697,cut-.015)]
  })
  // Only the lower skirt follows every tyre sample. Longitudinal wheel cuts
  // lie exactly on the linear upper sheet; duplicating those strips would
  // spend hundreds of triangles without changing the visible panel shape.
  const crown=rows.filter((_,i)=>hull.some(h=>Math.abs(h[0]-stations[i])<.0001))
  p.sweep(crown.map(r=>r.slice(0,7)),[paint(1.02),paint(1.04),paint(.95),paint(1.09),paint(1.02),paint(.91)])
  p.sweep(rows.map(r=>r.slice(6)),[paint(.85),paint(.92),carbon,black])
  for(const z of [-axle,axle]){
    const hoop=Array.from({length:archSlices+1},(_,i)=>{
      const a=i*pi/archSlices
      return [[.388,-.042],[.398,.004],[.413,.022],[.436,.008]].map(([r,d])=>{
        const at=z+r*Math.cos(a),y=.342+r*Math.sin(a)
        return [s*(sideX(at,y)+d),y,at]
      })
    })
    p.sweep(hoop,[carbon,paint(1.15),paint(.80)])
    // Recessed tub closes the sightline through the far wheel arch at full
    // steering lock. Its crown sits just inside the outer fender surface.
    const tub=[[-.408,.48],[-.318,.65],[-.168,.723],[0,.746],[.168,.723],[.318,.65],[.408,.48]]
      .map(([d,y])=>[[s*.696,.139,z+d],[s*.696,y,z+d]])
    p.sweep(tub,[black])
  }
  // The returning rocker lip is integral to the door sill, not a floating neon bar.
  const skirt=[[-.997,.188],[-.914,.275],[-.65,.257],[.22,.227],[.67,.258],[.964,.351],[.991,.221]]
    .map(([z,y])=>{
      const w=sample(z)[0],pt=(x,h)=>[s*x,h,z]
      return [pt(w-.043,y+.014),pt(w+.007,y-.009),pt(w+.044,.151),
        pt(w+.042,.134),pt(w+.014,.119),pt(w-.116,.125)]
    })
  p.sweep(skirt,[paint(.97),paint(.87),iris,carbon,black])
  // Quarter panels stay clean for the broad ribbon graphics.
  const pull=(z,y,d)=>[s*(sideX(z,y)+d),y,z]
  p.quad(carbon,pull(.342,.749,.018),pull(.515,.754,.018),pull(.544,.784,.018),pull(.366,.778,.018))
  return rows
}

// A second, swept-up shoe returns around the back of each wheel. It is
// attached to the quarter, with all inside surfaces outside the tyre envelope.
function rearShoe(p,s,mint,shadow){
  const shape=[[1.79,1.052,1.085,.37,.132],[1.885,1.024,1.139,.47,.108],
    [2.019,.972,1.204,.420,.087],[2.143,.915,1.249,.310,.079],
    [2.257,.889,1.281,.161,.084],[2.290,.899,1.273,.106,.091]]
  const rows=shape.map(([z,inner,edge,h,y])=>[[s*inner,h,z],[s*(inner+.02),h+.009,z],
    [s*(edge-.085),y+.052,z],[s*edge,y,z],[s*(edge-.013),y-.013,z],[s*(inner-.06),y-.007,z]])
  p.sweep(rows,[mint,mint,mint,shadow,shadow])
  const end=rows.at(-1);p.sweep([end.slice(0,3),[end[5],end[4],end[3]]],[shadow,shadow])
}
function cockpit(p,parts,s,leaf,shadedLeaf){
  const {glass,carbon,aeroMirror}=parts
  // A rounded, one-volume canopy, with the waist wide and the curved screen
  // set behind a high bonnet. A plain green sun band occupies only the top
  // of the windscreen; the clear area has no whites, pupils or facial marks.
  const stations=[[-1.018,.906,.74,.773],[-.844,1.053,.733,.801],[-.559,1.295,.690,.831],
    [-.461,1.372,.67,.835],[-.353,1.420,.66,.839],[-.185,1.474,.654,.842],
    [.087,1.500,.65,.841],[.344,1.494,.65,.840],[.549,1.458,.655,.837],
    [.712,1.397,.675,.830],[.926,1.278,.697,.822],[1.124,1.135,.725,.810],
    [1.365,.954,.759,.790]]
  const rows=stations.map(([z,h,w,b])=>{
    const y=sample(z)[1],pt=(x,q)=>[s*x,q,z]
    return [pt(0,h),pt(w*.72,h-.016),pt(w-.038,h-.044),pt(w,h-.065),
      pt(w+.024,h-.089),pt(b-.024,y+.040),pt(b,y+.021),pt(b+.026,y+.002)]
  })
  for(const [a,b,roof,side] of [[0,2,glass,leaf],[2,4,leaf,leaf],[4,5,leaf,glass],[5,8,leaf,glass],
    [8,9,leaf,glass],[9,12,glass,shadedLeaf]]){
    p.sweep(rows.slice(a,b+1),[roof,roof,leaf,shadedLeaf,side,carbon,leaf])
  }
  const side=(z,y,x)=>[s*x,y,z]
  p.quad(carbon,side(.34,.945,.819),side(.39,.946,.819),side(.317,1.412,.684),side(.278,1.415,.684))
  p.quad(glass,side(.742,.977,.806),side(1.165,.969,.792),side(.929,1.184,.728),side(.741,1.293,.712))
  const mirror=p.count
  aeroMirror(p,s,.96,-.660)
  lacquer(p,mirror,leaf)
}

// The nose is an actual sectioned bumper. Its broad cheeks roll back into
// the fenders, and the scooped lower aperture curls upward at both ends.
function frontBumper(p,parts,s,skin,green){
  const {paint,carbon,black,steel,silver,trim,lens}=parts
  const outer=Math.abs(skin[6][0]);const depth=x=>2.145+.094*(1-(x/outer)**4)
  const face=(x,y,d)=>[s*x,y,-(depth(x)+d)]
  const xs=[0,.18,.34,.48,.56,.594,.681,.77,.847,outer]
  const band=xs.map(x=>{
    const t=Math.min(1,x/.594),wave=t*t,low=.230+.172*wave,
      gap=.136*(1-wave)**.77, h=.746+.009*(x/outer)**2
    const f=(y,d)=>face(x,y,d)
    return [f(h,0),f(.685,.018),f(.571,.052),f(.505-.018*(1-wave),.026),
      f(low+gap+.033,.077-.027*wave),f(low+gap,.073-.027*wave),f(low+gap*.80,.022-.018*wave),
      f(low+gap*.25,.016),f(low,.091-.037*wave),f(low-.043,.110-.049*wave),
      f(.122+.048*wave,.034),f(.078+.059*wave,.003),f(.077+.059*wave,-.135)]
  })
  p.sweep(band,[paint(1.06),paint(1.03),paint(.98),paint(.91),paint(1.12),
    paint(.68),black,carbon,paint(1.17),paint(.99),paint(.82),carbon])
  const last=band.at(-1),cols=[band[0][0],band[2][0],band[4][0],band[7][0],band[8][0],last[0],
    last[1],last[3],last[9],last[10],last[12]]
  p.sweep([skin,cols],[paint(1.04),paint(1.04),paint(1.02),paint(1.01),paint(.99),paint(.96),paint(.87),paint(.86),carbon,black])
  const strip=(coords,materials)=>p.sweep(coords.map(([x,ys])=>ys.map(([y,d])=>face(x,y,d))),materials)
  // Paired upper cooling slots are separate from the wide bumper aperture.
  strip([[.025,[[.581,.050],[.566,.050]]],[.046,[[.592,.051],[.566,.051]]],
    [.303,[[.596,.049],[.571,.051]]],[.329,[[.592,.049],[.577,.05]]]], [carbon])
  // Faceted smoked reflector housings with six independently bevelled lens
  // sockets. Outer lenses wrap the corner rather than sitting on a flat plate.
  const shell=[[.369,.627,.637],[.391,.616,.686],[.463,.614,.744],[.575,.616,.766],
    [.715,.621,.781],[.816,.63,.784],[.870,.644,.759],[.891,.666,.723],[.891,.689,.703]]
  const lampLift=.044
  const poly=shell.map(([x,bot,top])=>[[top,.027],[top-.009,.039],[bot+.009,.043],[bot,.036]].map(([h,d])=>face(x,h+lampLift,d)))
  p.sweep(poly,[paint(.81),trim(0x1b1933,.33),silver])
  const halo=trim(0xa6baed,.39),ice=trim(0xe4f6ff,.27)
  for(const [x,y,r] of [[.432,.651,.019],[.494,.681,.032],[.572,.690,.044],
      [.676,.697,.058],[.779,.705,.041],[.848,.697,.021]]){
    const z=depth(x)+.048
    if(r>.040)lens(p,s*x,y+lampLift,[[r,-z],[r*.83,-(z+.009)],[r*.62,-(z+.011)],[0,-(z+.022)]],[steel,halo,ice],r>.05?12:10)
    else lens(p,s*x,y+lampLift,[[r,-z],[r*.69,-(z+.009)],[0,-(z+.015)]],[steel,ice],9)
  }
  // The pointed shoe curls out on the ground, with a triangular grille
  // cut into the broad front surface (not a detached flat splitter).
  const shoe=[[-2.18,.79,.90,1.139,.495],[-2.12,.825,.936,1.162,.523],
    [-2.01,.895,.986,1.14,.522],[-1.886,.932,1.004,1.102,.473],[-1.805,.962,1.016,1.085,.316]]
    .map(([z,inner,neck,tip,h])=>[[s*inner,h-.047,z],[s*neck,h,z],[s*(neck+.043),h-.118,z],
      [s*(tip-.048),.144,z],[s*tip,.093,z],[s*tip,.075,z],[s*(inner-.018),.085,z]])
  p.sweep(shoe,[paint(1),paint(1.05),paint(.94),paint(.99),paint(1.04),carbon])
  const rim=shoe[0]
  p.sweep([rim,[[s*.786,.449,-2.208],[s*.89,.48,-2.202],[s*.922,.379,-2.210],
    [s*1.065,.144,-2.22],[s*1.14,.093,-2.212],[s*1.14,.075,-2.207],[s*.772,.085,-2.218]]],
    [paint(.95),paint(1),paint(.96),paint(.92),paint(.83),carbon])
  const tri=[[.804,.114],[.914,.401],[1.037,.117]], cx=.916,cy=.210
  const perimeter=[...tri,tri[0]].map(([x,y])=>[[s*x,y,-2.227],[s*(cx+.86*(x-cx)),cy+.86*(y-cy),-2.23]])
  p.sweep(perimeter,[paint(.72)])
  const [a,b,c]=perimeter.map(q=>q[1]);p.quad(black,a,b,c,c)
  for(let j=0;j<3;j++){
    const y=.146+j*.039,w=.069-.014*j
    p.quad(green,[s*(cx-w),y,-2.232],[s*(cx+w),y,-2.232],
      [s*(cx+w-.006),y+.008,-2.232],[s*(cx-w+.006),y+.008,-2.232])
  }
}

function tail(p,parts,s,skin,acid,iris){
  const {paint,black,carbon,steel,red,filament,lens}=parts
  const outer=Math.abs(skin[6][0])
  // Fascias terminate in a rolled corner. Their inset fascia and splitter
  // follow the wrap in plan instead of using boxes as bumper bars.
  const depth=x=>2.149+.077*(1-(x/outer)**5)
  const face=(x,y,offset)=>[s*x,y,depth(x)+offset]
  const endY=.801
  const band=[0,.265,.527,.73,outer*.91,outer].map(x=>{
    const f=(y,d)=>face(x,y,d)
    return [f(endY+.009*x,0),f(endY-.044,.014),f(endY-.15,.003),
      f(.477,-.001),f(.345,-.035),f(.222,-.014),f(.181,.018),f(.152,.028),f(.135,-.141)]
  })
  p.sweep(band,[paint(1.08),paint(.93),paint(.84),paint(.72),paint(.80),paint(1.01),carbon,black])
  // Close the short top strip from the sampled body to the radiused tail.
  const topLast=band.at(-1),cols=[band[0][0],band[1][0],band[2][0],band[3][0],band[4][0],topLast[0],
    topLast[1],topLast[3],topLast[5],topLast[6],topLast[8]]
  p.sweep([skin,cols],[paint(1.04),paint(1.04),paint(.99),paint(.99),paint(.93),paint(.93),paint(.78),paint(.8),carbon,black])
  const strip=(coords,materials)=>p.sweep(coords.map(([x,ys])=>ys.map(([y,d])=>face(x,y,d))),materials)
  strip([[.271,[[.736,.023],[.720,.029],[.655,.028],[.647,.023]]],
    [.425,[[.777,.026],[.761,.030],[.640,.032],[.62,.026]]],
    [.69,[[.785,.028],[.764,.033],[.624,.038],[.608,.028]]],
    [.861,[[.765,.024],[.747,.03],[.652,.031],[.64,.025]]]],
    [paint(.89),carbon,paint(.81)])
  // Twin turbine rings sit at the existing light-bloom sockets.
  for(const [x,r] of [[.592,.058],[.740,.067]]){
    const z=2.267
    lens(p,s*x,.693,[[r,z-.026],[r*.92,z-.004],[r*.8,z],[r*.67,z-.002],
      [r*.49,z-.012],[0,z-.013]],[steel,red,filament,red,black],16)
  }
  strip([[.287,[[.703,.040],[.683,.038]]],[.429,[[.732,.041],[.704,.040]]],
    [.497,[[.731,.041],[.709,.041]]]], [red])
  strip([[.296,[[.435,.012],[.421,.015],[.276,.005],[.259,.012]]],
    [.49,[[.438,.014],[.426,.017],[.265,.008],[.247,.018]]],
    [.814,[[.469,.015],[.455,.018],[.324,.011],[.315,.014]]]],
    [paint(.93),carbon,iris])
  for(const x of [.194,.443])p.box(carbon,s*x,.158,2.095,.019,.098,.301)
  lens(p,s*.69,.211,[[.094,2.155],[.088,2.274],[.082,2.291],[.069,2.292],[.062,2.267],[0,2.264]],
    [steel,iris,acid,steel,black],16)
}

function flightRack(p,parts,s,green,edge,shadow){
  const {carbon}=parts
  const pt=(x,y,z)=>[s*.83*x,y,z]
  // One rounded rectangular continuous bow. The roots flare into the rear
  // quarters and taper inward toward the top, like a bent aero extrusion.
  // The central ridge is not doubled: each half ends exactly on the mirror plane.
  const guide=[ [.867,.923,1.602], [.893,1.066,1.630],[.891,1.292,1.675],
    [.865,1.61,1.755],[.831,1.91,1.844],[.796,2.185,1.941],
    [.755,2.421,2.028],[.712,2.571,2.087],[.660,2.666,2.124],
    [.590,2.718,2.146],[.491,2.748,2.158],[.316,2.762,2.164],[0,2.765,2.166] ]
  const section=[[1,0],[.73,-.84],[0,-1],[-.72,-.83],[-1,0],[-.72,.86],[0,1],[.72,.86],[1,0]]
  const bow=guide.map(([x,y,z],i)=>{
    const a=guide[Math.max(0,i-1)],b=guide[Math.min(guide.length-1,i+1)],
      dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),rx=dy/l,ry=-dx/l,
      r=i<2?.041:.026
    return section.map(([ac,fore])=>pt(x+rx*ac*r,y+ry*ac*r,z+fore*(i<2?.083:.055)))
  })
  p.sweep(bow,[green,edge,edge,green,shadow,shadow,green,green])
  const mount=[[.81,.926,1.498],[.918,.937,1.567],[.918,.958,1.673],[.811,.946,1.712]]
  p.quad(carbon,...mount.map(([x,y,z])=>pt(x,y,z)))
  // Five full-span green blades below the rounded top. Their roots are
  // interpolated on the same bow, so no blade floats or juts through it.
  for(const [y,chord] of [[1.50,.155],[1.761,.152],[2.024,.150],[2.287,.143],[2.544,.134]]){
    const j=guide.findIndex(q=>q[1]>=y),a=guide[j-1],b=guide[j],t=(y-a[1])/(b[1]-a[1]),
      span=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2]);
    const section=[[-.50,0],[-.32,.022],[.28,.018],[.50,-.006],[.13,-.016],[-.37,-.012],[-.50,0]]
    const rows=[0,.60,1].map(u=>section.map(([d,h])=>pt(u*span,y+h+.008*(1-u*u),z+d*chord-.012*(1-u*u))))
    p.sweep(rows,[edge,green,green,shadow,shadow,green])
  }
}

export function skyfin(p,parts){
  const {black,trim,badge,plate}=parts
  const leaf=trim(0xa6e927,6),shade=trim(0x66af23,6),mint=trim(0x58c369,6),rack=trim(0x3ec168,6),
    rackLight=trim(0x71d484,6),rackDark=trim(0x236b49,.28),smoke=trim(0x49346c,.33),heat=trim(0xbdb7a1,.45)
  const cuts=hull.map(v=>v[0])
  for(const center of [-axle,axle]){
    for(let i=0;i<=archSlices;i++)cuts.push(center-radius*Math.cos(i*pi/archSlices))
    cuts.push(center-radius-.014,center+radius+.014)
  }
  // Hull and circular arch share a longitudinal centre station.
  const stations=cuts.sort((a,b)=>a-b).filter((z,i,list)=>!i||z-list[i-1]>.0001)
  for(const s of paintSide){
    const start=p.count,skin=shell(p,parts,s,stations,smoke)
    lacquer(p,start,mint,.10)
    rearShoe(p,s,mint,rackDark)
    cockpit(p,parts,s,leaf,shade)
    frontBumper(p,parts,s,skin[0],shade)
    const rearStart=p.count
    tail(p,parts,s,skin.at(-1),heat,smoke)
    lacquer(p,rearStart,mint)
    p.beginWing()
    flightRack(p,parts,s,rack,rackLight,rackDark)
    p.endWing()
  }
  skyfinFinish(p,parts,sideX,hoodY)
  p.box(black,0,.152,0,1.49,.072,4.14)
  badge(p,.563,2.242)
  plate(p,.365,2.248)
}
