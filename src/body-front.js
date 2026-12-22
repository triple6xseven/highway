// One front homologation piece per garage model, in the append-only showroom
// order. The first tooling shapes the casting; the insert changes its actual
// construction (radiator throat, gravel guard, slats, support ties, etc.).
// width, projection and rise are authored in centimetres, not seeded noise.
const cuts=[
  ['Sparrow Venturi','tunnel','ties',94,11,14],       // Veloce
  ['Shuto Louver','box','slats',92,9,15],            // Kaido
  ['Drag Shovel','plow','posts',96,12,16],           // Riot
  ['Orbit Airbridge','tunnel','slats',90,8,16],      // Orbit
  ['Crescent Splitter','foil','blisters',95,15,12],  // Vesper
  ['Riviera Bumper','bumper','posts',94,10,14],      // Aurelia
  ['Twin Inlets','tunnel','ports',97,10,14],         // Ione
  ['Twin Cowl Dams','pods','ties',94,12,14],         // Solstice
  ['Alpine Ski','skid','tow',91,10,19],              // Mistral
  ['Grand Tour Valance','box','blade',94,8,13],      // Nocturne
  ['Delta Channels','beak','ties',96,13,16],         // Xiphos
  ['Silk Dam','tour','slats',93,8,13],               // Sable
  ['Pass Brake Scoops','pods','ports',92,11,16],     // Koi
  ['Baja Push Bar','guard','posts',95,13,22],        // Caldera
  ['Estuary Valance','tour','ports',94,9,16],        // Alcyon
  ['Cassette Slot','box','teeth',96,8,12],           // Cassette
  ['Longtail Flumes','tunnel','blade',96,14,13],     // Seraph
  ['Seabird Whiskers','pods','blisters',91,10,14],  // Vela
  ['Snowshoe Guard','guard','tow',94,10,22],         // Kestrel
  ['Hammerhead Chin','plow','slats',95,15,15],       // Carmine
  ['Summit Split Rail','beak','teeth',98,14,18],    // Parallax
  ['Coachline Bumper','bumper','blade',90,8,13],     // Mist
  ['Club Tow Blade','foil','tow',94,12,15],          // Tsubaki
  ['Ridge Bash Plate','skid','teeth',95,13,24],      // Dune
  ['Night Mail Scoop','tour','blade',96,11,12],      // Nacre
  ['Faceted Prism','beak','blisters',94,13,12],      // Prism
  ['Choir Tunnels','tunnel','teeth',91,14,18],      // Requiem
  ['Speedway Air Dam','plow','ties',97,10,19],       // Sundial
  ['Festival Canards','pods','blade',96,14,17],     // Bingo
  ['Fanged Chin','beak','ports',97,14,18],           // Nightclaw
  ['Nerf Hoops','nerf','posts',60,11,17],           // Emberjack (open wheels)
  ['Touring Brake Ducts','duct','slats',91,11,15],   // ZXC mobile
  ['Meter Maid Guard','taxi','tow',95,10,17]         // RAMANCHIK; not the Mist
]
export const frontNames=cuts.map(row=>row[0])

// A six-face strut or a rail; generate it directly in the body batch.
function strut(p,a,b,side,thickness,width,top){
  const [dx,dy,dz]=b.map((v,i)=>v-a[i]),len=Math.hypot(dx,dy,dz)
  const flat=Math.hypot(dx,dz)
  const u=flat?[dz/flat*width/2,0,-dx/flat*width/2]:[width/2,0,0]
  const v=flat?[-dx*dy/(flat*len)*thickness/2,flat/len*thickness/2,-dz*dy/(flat*len)*thickness/2]:[0,0,thickness/2]
  const ring=o=>[[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>o.map((n,k)=>n+i*u[k]+j*v[k]))
  const l=ring(a),r=ring(b)
  p.sweep([l,r],[side,top,side,side])
  p.quad(side,...l.slice(0,4));p.quad(side,...r.slice(0,4))
}

// A closed rim joined to one collapsed inner rail: Panels emits a fan
// without the zero-area triangles of a degenerate quad.
function cap(p,rim,mat){
  const n=rim.length-1,centre=[0,0,0]
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)centre[k]+=rim[i][k]/n
  p.sweep(rim.map(v=>[v,centre]),[mat])
}

export function signatureFront(p,variant,{front,nose},{body,edge,stripe,shade,carbon,black,silver}){
  const [,tool,insert,width,projection,rise]=cuts[variant],rod=tool==='nerf'
  const w=Math.min(front+.005,1.08)*width*.01,high=rise*.01,z=-nose-projection*.01
  const returning=variant===31?.24:.15
  // These bodies carry low factory optics inside the apron, rather than
  // only at the hood line. Tuck the upper flange below the original lenses.
  const lowOptic=variant===16?.47:variant===26?.42:variant===29?.59:1
  for(const s of [-1,1]){
    const pt=(x,y,d)=>[s*x*w,y>.115?.115+(y-.115)*lowOptic:y,z+d]
    const bar=(a,b,mat,t=.025,breadth=.035,top=mat)=>strut(p,pt(...a),pt(...b),mat,t,breadth,top)
    // Each half wraps back into the painted outer apron. The centre portions
    // of the separate pod, tunnel, and rod pieces deliberately stay open.
    const rib=(xs,mat,lip,under,back)=>{
      const rows=xs.map(([x,d,y,deep,h])=>[
        pt(x,y+h+.021,d+deep),pt(x,y+h,d+.02),pt(x,y+.016,d),
        pt(x,y,d+.015),pt(x,y,d+deep),pt(x,y+h+.021,d+deep)
      ])
      p.sweep(rows,[mat,lip,under,back,black])
      for(const row of [rows[0],rows.at(-1)])if(Math.abs(row[0][0])>.0001)cap(p,row,mat)
    }
    const apron=(stations,mat=body,lip=edge)=>rib(stations,mat,lip,carbon,black)
    // A flanged, return-sided intake. The mouth is open to a recessed dark
    // backplate, not a grille decal. Its floor always joins the lower lip.
    const mouth=(cx,cy,d,rx,ry)=>{
      const ring=(scale,offset)=>[[-.83,-1],[.80,-1],[1,-.55],[.90,.73],[.64,1],[-.67,1],[-1,.66],[-1,-.45],[-.83,-1]]
        .map(([x,y])=>pt(cx+x*rx*scale,cy+y*ry*scale,d+offset+x*.012))
      const mount=ring(1,.17),rim=ring(1,0),throat=ring(.80,.008),back=ring(.69,.055)
      const n=rim.length-1
      for(let j=0;j<n;j++){
        const k=j+1
        p.quad(body,mount[j],rim[j],rim[k],mount[k])
        p.quad(j>2&&j<7?edge:shade,rim[j],throat[j],throat[k],rim[k])
        p.quad(carbon,throat[j],back[j],back[k],throat[k])
      }
      cap(p,back,black)
    }
    const h=.105+high
    switch(tool){
      case 'tunnel':
        apron([[.09,.088,.120,.29,.035],[.28,.011,.106,.29,.035],[.54,0,.104,.30,.043],[.77,.048,.118,.24,.055],[.99,.23,.157,.14,.061]],carbon,edge)
        mouth(.49,h-.004,.030,.26,.070)
        break
      case 'box': case 'tour':
        apron([[0,.067,.117,.26,.048],[.34,.039,.110,.28,.036],[.69,.035,.114,.28,.053],[.89,.089,.129,.25,.085],[.98,.20,.154,.16,.069]],tool==='tour'?body:carbon,edge)
        mouth(tool==='tour'?.37:.43,h-.006,.048,tool==='tour'?.29:.35,tool==='tour'?.053:.071)
        break
      case 'beak':
        apron([[0,0,.116,.34,.075],[.13,.023,.12,.33,.06],[.36,.109,.126,.26,.022],[.63,.092,.13,.26,.033],[.90,.041,.14,.21,.091],[1,.186,.185,.16,.066]])
        break
      case 'pods': case 'duct':
        apron([[.30,.105,.151,.30,.033],[.44,.05,.116,.31,.05],[.69,.015,.11,.29,.054],[.90,.092,.133,.28,.066],[1,.20+.34*returning,.162,.13,.045]],body,carbon)
        mouth(.67,h,.060,.205,.068)
        if(tool==='duct')apron([[0,.033,.122,.31,.033],[.24,.043,.12,.29,.026],[.435,.064,.125,.26,.026]],carbon,stripe)
        break
      case 'plow':
        apron([[0,.045,.099,.32,high],[.46,.025,.098,.32,high],[.74,0,.101,.31,high-.014],[.93,.077,.135,.29,high-.034],[1,.228,.158,.15,.062]],body,shade)
        break
      case 'foil':
        apron([[0,.072,.118,.28,.033],[.35,.043,.107,.32,.022],[.71,0,.111,.31,.026],[.94,.04,.135,.25,.051],[1,.212,.170,.15,.048]],carbon,stripe)
        break
      case 'skid':
        apron([[0,.012,.162,.33,.085],[.25,.025,.140,.34,.083],[.64,.075,.137,.36,.069],[.83,.147,.162,.23,.065],[.92,.22,.186,.15,.083]],shade,silver)
        for(let i=0;i<3;i++)bar([.11+.18*i,.166,.020+.017*i],[.14+.20*i,.122,.215],silver,.019,.045)
        break
      case 'bumper': case 'guard': case 'taxi': case 'nerf':{
        const y=rod?.357:tool==='guard'?.401:.305,mat=tool==='guard'||tool==='taxi'?shade:silver
        const crooked=tool==='taxi'&&s>0?-.029:0
        // Two separate nerf loops on the hot rod leave its exposed front axle visible.
        const lower=rod?.23:tool==='taxi'?.10:0
        apron([[lower,rod?.13:.057,.173+crooked,.27,.058],[.55,.024,.166+crooked,.30,.067],[.85,.074,.18,.23,.058],[.96,.21,.212,.14,.043]],mat,tool==='taxi'?carbon:stripe)
        const a=[rod?.29:.28,y-.118,.177],b=[rod?.41:.36,y+.021,.052],c=[.80,y+.027+crooked,.071],d=[.92,y-.073,.198]
        const tube=rod?.049:tool==='guard'?.071:.048
        bar(a,b,mat,tube,tube,silver);bar(b,c,mat,tube,tube,silver);bar(c,d,mat,tube,tube,silver)
        if(rod)bar([.3,.19,.09],[.35,.365,.261],shade,.065,.09)
        else bar([.69,.20,.078],[.66,.301,.252],carbon,.065,.063)
        break
      }
    }
    const offset=variant===31?.09:0
    switch(insert){
      case 'ties':
        // The prototype's low driving lamps sit beside its central keel.
        bar([variant===10?.31:.66,.136,.04],[variant===10?.20:.52,.332,.235+offset],silver,.022,.028)
        bar([.80,.15,.10],[.86,.305,.278+offset],shade,.027,.038)
        break
      case 'slats':
        for(const y of [-.024,.016])bar([tool==='duct'?.54:.25,h+y,.076],[tool==='duct'?.81:.58,h+y,.094],shade,.014,.028,silver)
        break
      case 'blade':
        apron([[.67,.147,.213,.16,.022],[.79,.084,.226,.16,.018],[.93,.105,.245,.14,.016],[.99,.21,.261,.09,.019]],carbon,stripe)
        break
      case 'blisters':
        apron([[.62,.147,.191,.19,.02],[.73,.066,.206,.23,.04],[.89,.097,.219,.21,.06],[.965,.185,.233,.15,.023]],body,edge)
        break
      case 'ports':
        if(tool==='beak')mouth(.60,h+.005,.095,.154,.044)
        else bar([tool==='pods'?.69:.52,h-.058,.075],[tool==='pods'?.67:.49,h+.051,.076],shade,.023,.028)
        break
      case 'posts':
        bar([rod?.43:.47,.163,.061],[rod?.49:.54,rod?.36:.338,.078],carbon,.063,rod?.045:.084,shade)
        break
      case 'teeth':
        for(let i=0;i<2;i++)bar([.25+i*.26,.134,.076],[.28+i*.27,h+.028,.123],shade,.033,.031,silver)
        break
      case 'tow':
        // Bolted U-shaped eyes (on the battered taxi only one is fitted).
        if(tool!=='taxi'||s>0){
          const a=[.49,.222,.14],b=[.49,.199,.027],c=[.61,.192,.023],d=[.61,.222,.14]
          for(const [l,r] of [[a,b],[b,c],[c,d]])bar(l,r,stripe,.025,.026)
        }
        break
    }
  }
}
