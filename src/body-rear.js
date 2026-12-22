// Rear coachwork options, in permanent garage order. Width (half-span, % of
// the measured sill), sweep (cm), and pitch (mm) are silhouette controls,
// not seeded decoration. The names describe the actual fitted hardware.
const designs=[
  ['Strada tunnels','tunnel',96,8,22,3],       // Veloce
  ['Touge comb','vane',93,11,18,3],           // Kaido
  ['Split over-riders','chrome',96,14,20,2],   // Riot
  ['Snowshoe skid','skid',93,10,37,2],         // Orbit
  ['Aperture twin','tunnel',91,13,39,2],      // Vesper
  ['Riviera guards','chrome',92,17,14,1],     // Aurelia
  ['Knife-edge tray','vane',99,15,28,2],      // Ione
  ['Twin-cowl scoop','tunnel',89,17,30,1],    // Solstice
  ['Glacier ribs','skid',88,13,23,3],         // Mistral
  ['Coachblade','tour',94,18,19,1],           // Nocturne
  ['Split-keel exit','vane',100,16,39,3],     // Xiphos
  ['Beltline valance','tour',91,10,28,2],     // Sable
  ['Summit plate','skid',85,7,30,2],         // Koi
  ['Mesa steps','step',96,5,21,3],           // Caldera
  ['Estate blade','tour',97,12,16,2],        // Alcyon
  ['Hi-fi louvres','tour',94,6,36,3],        // Cassette
  ['Longtail venturi','tunnel',98,17,40,3],   // Seraph
  ['Harbour irons','chrome',87,19,22,1],     // Vela
  ['Icebreaker','skid',98,15,34,4],          // Kestrel
  ['Bullet guards','chrome',94,11,32,2],     // Carmine
  ['Spine vanes','vane',96,9,36,4],          // Parallax
  ['Embassy welt','tour',96,14,24,1],        // Mist
  ['Paddock fins','vane',89,8,17,2],         // Tsubaki
  ['Dune tailboard','step',100,15,38,4],     // Dune
  ['Sleeper sill','tour',89,16,32,3],        // Nacre
  ['Folded prism','vane',92,14,30,3],        // Prism
  ['Choir tunnels','tunnel',94,10,36,4],     // Requiem
  ['Oval strakes','vane',100,7,25,4],        // Sundial
  ['Ladder tray','tunnel',92,5,32,2],        // Bingo
  ['Thunder irons','chrome',99,10,26,2],     // Nightclaw
  ['Nerf irons','rod',82,11,28,1],           // Emberjack (narrow exposed frame)
  ['Touring undertray','dtm',93,7,16,3],     // ZXC: no holes in the back bumper
  ['Depot rub rail','depot',96,9,28,3]       // RAMANCHIK, not the Mist plan
]
export const rearNames=designs.map(d=>d[0])

// Stamped cross-car moulding. Each section is in local x/y/rearward z
// with real depth to the shine line, the underside, and both attachments.
function cap(p,row,skin){
  const mid=row[0].map((v,j)=>(v+row[4][j])*.5)
  p.quad(skin,row[0],row[1],row[2],mid)
  p.quad(skin,mid,row[2],row[3],row[4])
}
function mould(p,rows,skin,band,under){
  p.sweep(rows,[skin,band,under,under,skin])
  for(const row of [rows[0],rows.at(-1)])cap(p,row,skin)
}
export function appendCoachRear(p,variant,{rear,tail},{body,edge,stripe,shade,carbon,black,silver}){
  const [,kind,width,sweep,rise,count]=designs[variant]
  const span=(kind==='rod'?.73:Math.min(rear,1.04))*width*.01
  const lip=tail+.047,k=sweep*.01,h=rise*.001
  for(const s of [-1,1]){
    // A six-point rolled section bends in plan with the corners. The thin
    // bridge passing underneath the factory tips tops out at y=.113 m.
    const roll=(stations,skin,band,under)=>mould(p,stations.map(([x,y,z,thick,depth])=>{
      const pt=(dy,dz)=>[s*x,y+dy,lip+z+dz]
      return [pt(thick,-depth),pt(thick,-.012),pt(thick*.62,0),
        pt(-thick,-.011),pt(-thick,-depth),pt(thick,-depth)]
    }),skin,band,under)
    const web=(x,z,lean,height,reach,skin)=>{
      // Faceted fin with a genuine folded trailing edge and two sidewalls.
      const pt=(u,v,w)=>[s*(x+u),v,lip+z+w]
      const rows=[-.012,.012].map(u=>[pt(u,.093,-reach),pt(u,.085,-.055),
        pt(u+lean,.116,.017),pt(u+lean,.116+height,.006),pt(u,.151,-reach),pt(u,.093,-reach)])
      p.sweep(rows,[black,skin,stripe,skin,carbon])
      for(const row of rows)cap(p,row,skin)
    }
    const pan=(half,y,z,depth,skin)=>{
      roll([[0,y,z,.014,depth],[half*.60,y+.011,z-.002,.014,depth],
        [half,y+h,z-.045,.016,depth*.72]],skin,silver,shade)
    }
    if(kind==='tunnel'||kind==='vane'||kind==='dtm'){
      const square=kind==='dtm',open=kind==='tunnel'
      // The road-side opening is actually hollow. Only its ceiling, edge
      // fences and chine are stamped; no black texture depicts a vent.
      const throat=(open?.39:square?.35:.31)*span
      roll([[0,.157+h,-.007,.019,.24],[throat*.5,.181+h,0,.020,.25],
        [throat,.156,-.012,.018,.25],[.425*span,.103,-.042,.010,.20],
        [.76*span,.103,-.095,.010,.18],[span,.137,-k-.057,.016,.12]],
        square?shade:open?body:carbon,square?carbon:stripe,black)
      for(let j=0;j<count;j++){
        const f=(j+.52)/count,x=f*throat
        web(x,square?-.052:open?-.02*f:-.067*f,square?0:open?.01:.035*f,
          .045+h*(1-f),.23+(1-f)*k,square?shade:carbon)
      }
      if(!square&&span>.85)web(span-.036,-k-.023,-.028,.105+h,.19,edge)
      if(square){ // square corner return outside the lamp rather than faux outlets
        roll([[.85*span,.164,-k-.04,.019,.12],[span,.181,-k-.092,.015,.11]],
          body,shade,black)
      }
    }else if(kind==='skid'||kind==='step'){
      const step=kind==='step',half=(step?.46:.39)*span
      pan(half,step?.129:.128,-.007,step?.205:.30,step?shade:silver)
      // Rally ridges run up the bent kick-plate; the utility uses raised
      // anti-slip treads across the *top* of its deep tailgate step.
      for(let j=0;j<count;j++){
        const u=(j+.35)/count
        if(step)p.box(stripe,s*half*(.16+.68*u),.154+h*u*u,lip-.075,.026,.024,.125)
        else roll([[half*(.12+.73*u),.139+h*u*u,-.019-.023*u,.013,.235],
          [half*(.12+.73*u)+.014,.141+h*u*u,-.017-.023*u,.014,.235]],shade,stripe,black)
      }
      roll([[half,.117,-.057,.011,.16],[.73*span,.102,-.101,.010,.15],
        [span,.113,-k-.062,.016,.14]],step?carbon:shade,silver,black)
      if(step){
        roll([[.82*span,.338,-.059,.024,.19],[span,.349,-k,.024,.18]],shade,silver,black)
        p.box(black,s*(span-.036),.225,lip-k-.121,.055,.259,.085)
      }
    }else if(kind==='tour'){
      // Long corner rails deliberately leave a break for the number plate.
      roll([[.32,.292+h,-.016,.015,.16],[span*.58,.310+h,-.022,.018,.16],
        [span*.87,.317+h,-k*.51,.016,.15],[span,.284,-k-.07,.014,.15]],
        body,silver,shade)
      for(let j=0;j<count;j++)roll([[0,.106+j*.04,-.005-j*.01,.011,.17],
        [.27,.113+j*.04,-.012-j*.012,.011,.17],
        [.364,.12+j*.026,-.074,.008,.13]],shade,j===0?stripe:carbon,black)
    }else if(kind==='chrome'||kind==='rod'){
      const rod=kind==='rod'
      const inner=rod?.14:.25,outer=rod?span:.90*span
      // Twin bumperettes sweep out to the corners; the nerf iron leaves
      // daylight between separate metal bars on the exposed hot-rod frame.
      roll([[inner,.269,-.013,.028,.16],[inner+.076,.274+h,.012,.033,.162],
        [outer-.084,.311+h,-k*.45,.022,.122],[outer,.301,-k,.017,.106]],
        silver,stripe,shade)
      for(let j=0;j<count;j++){
        const x=j?outer-.047:inner+.058
        roll([[x-.031,.273,-.002-j*k*.33,.064,.125],
          [x+.018,.283+h,.015-j*k*.33,.063,.12],
          [x+.045,.279,-.009-j*k*.33,.049,.12]],rod?body:carbon,rod?silver:shade,black)
      }
    }else{ // Dented fleet bumper. Left rubber buffer, mismatched right repair strap.
      const dent=s>0?-.048:0
      roll([[.20,.269,-.036,.035,.15],[.34,.272,.008,.038,.16],
        [.57,.319,-.014,.022,.163],[.81,.324+dent,-.027+dent,.023,.15],
        [span,.313+dent,-k-.039,.024,.13]],s>0?shade:silver,silver,black)
      const stopX=s>0?.36:.29
      p.box(carbon,s*stopX,.255,lip+.018,.114,.125,.088)
      p.box(s>0?silver:shade,s*stopX,.267,lip+.065,.093,s>0?.027:.061,.013)
    }
  }
}
