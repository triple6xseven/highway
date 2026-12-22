// The visible fittings follow the body, not the torque donor. The last row
// belongs to the taxi, even though its factory sedan and the Mist share parts.
// Mouth/heel position and kick-up (cm), outer projection (cm), and bay count.
// A vent, for instance, has open space between its two rails, not a black decal.
const moulds=[
  ['V12 intake channel',   'duct',    19,11,12,2], // Veloce
  ['Touge kick blade',     'blade',   28,15, 8,2], // Kaido
  ['Hammerhead guards',    'guard',  -15, 8,10,2], // Riot
  ['Touring treadboard',   'step',   -40, 4,12,2], // Orbit
  ['V10 tunnel ribs',      'duct',   -15,14,13,3], // Vesper
  ['Boattail spear',       'spear',  -44,10, 7,1], // Aurelia
  ['Turbine cascade',      'gill',    13,12,11,4], // Ione
  ['Speedster heel vanes', 'gill',    26, 8, 9,2], // Solstice
  ['Alpine stone shoes',   'guard',  -28,13,10,3], // Mistral
  ['Coachline sill',       'spear',  -24, 6, 8,2], // Nocturne
  ['Endurance air bridge', 'duct',    -5,16,10,2], // Xiphos
  ['Pillarless brightwork','spear',  -57, 8, 7,2], // Sable
  ['Ridge slide rail',     'rail',   -33,10, 9,2], // Koi
  ['Bedside stirrups',     'step',   -24, 7,15,2], // Caldera
  ['Estate runner',        'spear',  -32, 4, 9,3], // Alcyon
  ['Foldaway wedge',       'blade',   -8,12, 9,1], // Cassette
  ['Longtail air shelf',   'duct',    31, 8,13,2], // Seraph
  ['Harbour nerf bar',     'rail',   -42, 4, 7,2], // Vela
  ['Snow runner',          'guard',   -6,16,11,3], // Kestrel
  ['Express sill spear',   'spear',  -12,12, 9,1], // Carmine
  ['Ascent turning vanes', 'gill',   -21,15,12,3], // Parallax
  ['Formal threshold',     'spear',  -51, 4, 6,3], // Mist
  ['Club heel blade',      'blade',   16,18, 8,2], // Tsubaki
  ['Desert rock slider',   'rail',   -44, 8,14,3], // Dune
  ['Night train flutes',   'gill',   -36, 7, 9,3], // Nacre
  ['Prismatic sill',       'blade',   -2,17,11,3], // Prism
  ['Buttress air bridge',  'duct',    25,19,10,3], // Requiem
  ['Speedway jack rail',   'guard',   18, 6,13,2], // Sundial
  ['Ladder box vanes',     'gill',    -6,17,10,3], // Bingo
  ['Widebody heel blade',  'blade',   35,10,13,3], // Nightclaw
  ['Lakeside nerf bar',    'rail',   -27,16,11,2], // Emberjack
  ['Side-exit scuff rail', 'guard',  -36, 8, 9,2], // ZXC mobile
  ['Depot running board',  'step',   -49, 5,13,3]  // RAMANCHIK
]
export const sillNames=Object.freeze(moulds.map(row=>row[0]))

// Only called on an explicit fit. All fragments join the existing opaque
// body batch. Bounds are in body metres between the two wheel openings.
export function coachworkSills(p,variant,{waist},{body,edge,stripe,shade,carbon,black,silver}){
  const [,kind,station,kick,width,count]=moulds[variant],k=kick*.01,w=width*.01,at=station*.01
  for(const s of [-1,1]){
    const rod=variant===30,pipe=variant===31&&s===1,baseY=rod?.27:.102
    // Keep both actual right-side ZXC exhaust tips exposed. Stop the right
    // stone shoe just forward of the pipes instead of putting a fake pipe on it.
    const tip=pipe?.405:.915
    const point=(x,y,z)=>[s*(waist+x),baseY+y,z]
    // Swept trapezoid with solid caps. Top, bevel and outer vertical face
    // get independent finishes, so the highlight turns around the corners.
    function bar(rows,top,bevel,face){
      const cross=rows.map(([z,inner,outer,roof,floor])=>[
        point(inner,roof,z),point(outer-.012,roof,z),point(outer,roof-.008,z),
        point(outer-.003,floor,z),point(inner,floor,z),point(inner,roof,z)])
      if(s>0)cross.reverse()
      p.sweep(cross,[top,bevel,face,carbon,black])
      for(const row of [cross[0],cross.at(-1)]){
        p.quad(face,row[0],row[1],row[3],row[4])
        const mid=row[2].map((v,i)=>(v+row[3][i])*.5)
        p.quad(bevel,row[1],row[2],mid,row[3])
      }
    }
    const root=rod?-.193:-.115
    if(kind==='duct'){
      // Painted top intake bridge over a separate splitter. Three-dimensional
      // throats are delimited by swept, slanted partitions rather than filled in.
      bar([[-.91,root,.022,.067,.024],[-.63,root,w*.75,.058,.012],[at,root,w,.043,0],[.70,root,w,.065,.022],[tip,root,.024,k*.66,.034]],carbon,stripe,shade)
      bar([[at-.12,root,.032,.09,.063],[at+.02,root,w*.89,.13,.099],[.70,root,w*.93,.12+k*.54,.096+k*.54],[tip,root,.02,k+.13,.105]],body,edge,carbon)
      for(let i=0;i<count;i++){
        const z=at+.07+(.66-at)*i/count
        bar([[z,root,w*.88,.09,.037],[z+.1,root,w*.90,.14,.105]],carbon,silver,shade)
      }
    }else if(kind==='rail'){
      // Single bent polygonal tube and individual saddle mounts; daylight
      // is visible between the mounts and through the curved returned ends.
      const radius=rod?.036:.031,ring=[]
      for(let i=0;i<=6;i++){const a=i%6*Math.PI/3;ring.push([Math.cos(a)*radius,Math.sin(a)*radius])}
      // The chopped rod has an exposed header/collector instead of a
      // skirt. Return into its existing short running board at both ends.
      const path=rod?[[-.592,-.085,.05],[-.50,w*.45,.055],[-.32,w,.055],
        [.26,w,.049],[.60,w,.055],[.73,w*.64,.06],[.836,-.085,.05]]
        :[[-.90,root,.096],[-.76,w*.56,.065],[-.57,w,.05],[at,w,.047],[.66,w,.055],[.79,w*.72,.064+k*.28],[tip,root,k+.04]]
      const rails=path.map(([z,x,y])=>ring.map(([a,b])=>point(x+a,y+b,z)))
      p.sweep(s<0?rails:rails.reverse(),[shade,edge,silver,shade,carbon,black])
      for(let i=0;i<count;i++){
        const z=rod?[-.29,.49][i]:at+(i-.5*(count-1))*.42
        bar([[z-.036,root,w,.083,.045],[z+.049,root,w,.077,.034]],carbon,stripe,shade)
      }
    }else if(kind==='step'){
      // Independent, tapered footpads with raised tread bars, not a single
      // extrusion all along the body. Mounts are sunk into the existing sill.
      bar([[-.9,root,.015,.1,.047],[at,root,.047,.085,.043],[.65,root,.057,.091,.044],[tip,root,.019,.106+k*.3,.058]],shade,edge,carbon)
      for(let i=0;i<count;i++){
        const z=-.81+i*1.58/count,span=1.47/count
        bar([[z,root,w*.59,.061,.039],[z+.083,root,w,.07,.022],[z+span-.058,root,w,.068,.024],[z+span,root,w*.72,.074,.035]],carbon,silver,shade)
        for(let j=1;j<=2;j++){
          const a=z+span*j/3
          bar([[a,.008,w-.012,.079,.066],[a+.033,.007,w-.012,.079,.066]],silver,shade,carbon)
        }
      }
    }else if(kind==='guard'){
      // Independently stamped skid shoes plus inset jack-point tabs.
      bar([[-.90,root,.043,.115,.043],[at,root,.055,.092,.032],[tip-.14,root,.066,.094+k*.24,.041],[tip,root,.025,.113+k*.37,.058]],body,edge,shade)
      const length=(tip+.79)/count
      for(let i=0;i<count;i++){
        const z=-.82+i*length
        bar([[z,root,w*.59,.076,.057],[z+.085,root,w,.095,.023],[z+length-.10,root,w,.08,.019],[z+length-.03,root,w*.71,.104,.051]],shade,stripe,carbon)
        const jack=z+length*.43
        bar([[jack,w*.5,w+.008,.058,.007],[jack+.08,w*.5,w+.008,.058,.007]],silver,edge,shade)
      }
    }else if(kind==='gill'){
      // Directional heel vanes rise out of the flat plank. Their exposed
      // forward edges and dark return walls read from both chase directions.
      bar([[-.91,root,.016,.072,.036],[-.69,root,w*.76,.062,.010],[at,root,w,.052,0],[.7,root,w,.079,.018],[tip,root,w*.4,.116,.053]],carbon,stripe,shade)
      const length=(.84-at)/count
      for(let i=0;i<count;i++){
        const z=at+i*length, rise=k*(.48+i*.13)
        bar([[z,root,w*.31,.076,.042],[z+length*.28,root,w*.94,.090+rise*.33,.050],[z+length*.86,root,w*.99,.105+rise,.092+rise],[z+length*.96,root,.026,.13+rise,.10+rise]],body,edge,carbon)
      }
    }else if(kind==='blade'){
      bar([[-.91,root,.018,.088,.054],[-.69,root,w*.72,.065,.017],[at,root,w,.047,.003],[.51,root,w,.079,.024],[.75,root,w*.87,.098+k*.56,.056+k*.55],[tip,root,.025,.102+k,.063+k]],body,edge,shade)
      // Floating runner follows the rising heel; vertical dividers join
      // it to the moulded blade near the rear arch.
      bar([[at-.13,root,w*.82,.039,.023],[at+.05,root,w+.02,.034,.013],[.73,root,w+.011,.063,.029],[.88,root,w*.65,.105,.061]],carbon,stripe,carbon)
      for(let i=0;i<count;i++){
        const z=.5+i*.20/count
        bar([[z,w*.66,w*.95,.079,.034],[z+.048,w*.62,w*.9,.100+k*.21,.045]],shade,silver,carbon)
      }
    }else{
      // Chromed coach spear over a rolled body-colour threshold. The spear
      // begins (and returns) inside the sill, rather than a decal floating on it.
      bar([[-.92,root,.018,.131,.078],[-.65,root,w*.93,.132,.029],[at,root,w,.134,.021],[.63,root,w,.153,.045],[tip,root,.011,.133+k,.077+k*.34]],body,edge,shade)
      for(let i=0;i<count;i++){
        const y=.079+i*.018
        bar([[-.83+i*.12,.008,w*.61,y+.012,y],[at,.028,w+.003,y+.016,y-.006],[.64,.027,w+.003,y+.023,y+.006],[tip-.065,.003,w*.42,y+.038+k*.3,y+.027+k*.3]],silver,stripe,shade)
      }
    }
  }
}
