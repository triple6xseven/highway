// Fabricated rear aero, specified at the painted mounting rails. Dimensions in
// centimetres, in stable garage order. These kits are visual, not aero physics.
// name / section / half span / mount x,z / deck y / rise / chord / tip sweep.
// A positive sweep puts the outer tip further aft than its mounting station.
const specs=[
  ['Mantarray',       'swan',  95,49,194, 81,26,28,-12], // Veloce
  ['Shuto Loop',      'loop',  89,75,194, 91,21,24, -9], // Kaido
  ['Pit Wall',        'blade', 97,60,200, 90,19,21, -6], // Riot
  ['Orbit Visor',     'loop',  78,66,156,134, 9,32, -5], // Orbit: roof-mounted
  ['Twin Coves',      'split', 93,57,195, 81,16,30, 11], // Vesper
  ['Coachline',       'lip',   83,50,203, 78,11,24,-14], // Aurelia
  ['Bridgework',      'loop',  94,78,196, 79,17,27,-16], // Ione
  ['Isobar Fins',     'split', 88,52,189, 72,13,28, 16], // Solstice
  ['Col Visor',       'loop',  82,67,140,140,12,29,  7], // Mistral: roof-mounted
  ['Boat Tail',       'lip',   90,54,198, 76,12,28,-19], // Nocturne
  ['Forked Wake',     'split',101,59,194, 78,26,28, 11], // Xiphos
  ['Glass Line',      'lip',   80,47,197, 84, 9,20,-11], // Sable
  ['Stage Brace',     'blade', 86,55,194, 84,16,22,  7], // Koi
  ['Bedrail Hoop',    'rack',  85,70,212,112,14,24, -8], // Caldera: tailgate
  ['Overhang',        'loop',  81,70,145,129,10,26,  9], // Alcyon: roof-mounted
  ['Rewind Wedge',    'lip',   91,53,198, 83,15,28, -3], // Cassette
  ['Le Mans Bow',     'swan', 100,55,194, 88,30,29, -7], // Seraph
  ['Breakwater',      'split', 79,48,193, 76,12,25, 16], // Vela
  ['Snow Shelf',      'blade', 92,57,193, 95,18,26,  9], // Kestrel
  ['Press Brake',     'lip',   88,51,196, 71,13,25,-10], // Carmine
  ['Ridgeline',       'swan', 104,63,193, 82,37,35,-20], // Parallax
  ['Touring Crown',   'loop',  89,75,198, 88,13,19,-13], // Mist
  ['Clubsport',       'split', 90,55,196, 79,19,24,  4], // Tsubaki
  ['Tailgate Sled',   'rack',  88,72,211,116,16,29,  9], // Dune
  ['Slipstream Cap',  'loop',  81,67,177, 92, 9,24, 12], // Nacre
  ['Facet Tail',      'split', 85,54,200, 80,16,26,-13], // Prism
  ['Flying Buttress', 'swan',  99,61,195, 84,31,32, 18], // Requiem
  ['Superspeedway',   'blade',101,65,194, 90,26,29,-11], // Sundial
  ['Step Ladder',     'loop',  99,81,192, 93,32,25, -6], // Bingo: lowered open alternative
  ['Notch Ducktail',  'lip',   97,57,196, 98,16,28,-12], // Nightclaw
  ['Salt Flats',      'blade', 76,42,188, 81,15,21,  6], // Emberjack (narrow chopped body)
  ['Tourenbogen',     'swan',  93,52,198, 94,24,25, -7], // ZXC mobile
  ['Depot Rail',      'rack',  74,55,190, 91,11,25,  5]  // RAMANCHIK: boot rack, not a race wing
]
export const wingNames=Object.freeze(specs.map(row=>row[0]))

// Append to the existing body Panels before it is uploaded. All sections are
// closed, solid profiles; there are no transparent cards or new draw objects.
export function signatureWing(p,id,_dimensions,{body,edge,stripe,shade,carbon,black,silver}){
  const [,kind,w,m,d,y,h,c,b]=specs[id]
  const xw=w/100,mx=m/100,z=d/100,deck=y/100,lift=h/100,chord=c/100,sweep=b/100
  for(const s of [-1,1]){
    const pt=(x,Y,Z)=>[s*x,deck+Y,z+Z]
    // The paint shader uses world normals. Reverse the mirrored stations so
    // both shoulders catch the same sky, not a dark inversion on the left.
    function skin(rows,finishes){p.sweep(s<0?rows.slice().reverse():rows,finishes)}
    function shoe(x){
      p.box(black,s*x,deck-.012,z,.088,.052,.118)
      p.box(stripe,s*x,deck+.014,z,.067,.012,.097)
    }
    function post(path,coats){
      const rows=path.map(([x,Y,Z,width,depth])=>[
        pt(x-width,Y,Z-depth),pt(x-width,Y,Z+depth),
        pt(x+width,Y,Z+depth),pt(x+width,Y,Z-depth),pt(x-width,Y,Z-depth)])
      skin(rows,coats)
      p.quad(coats[1],...rows.at(-1).slice(0,4))
    }
    if(kind==='rack'){
      // Folded carriers: a double-edged rear hoop and rounded cross stays.
      // No front sheet over the bed or centre cargo space.
      const rail=(x,Y,Z,r)=>[pt(x,Y-r*.60,Z-r),pt(x,Y+r*.60,Z-r),
        pt(x,Y+r,Z),pt(x,Y+r*.60,Z+r),pt(x,Y-r*.60,Z+r),pt(x,Y-r,Z),pt(x,Y-r*.60,Z-r)]
      shoe(mx)
      const bars=id===23?3:2
      for(let j=0;j<bars;j++){
        const t=j/(bars-1),offset=(t-.5)*chord
        const rows=[0,.74,1].map(u=>rail(u*xw,lift+(.014+(id===32?.014:0)*t)*u*u+t*.021,
          offset+sweep*u*u,.015+t*.004))
        skin(rows,[carbon,silver,silver,stripe,shade,black])
        const e=rows.at(-1)
        p.quad(black,e[0],e[1],e[2],e[5]);p.quad(black,e[5],e[2],e[3],e[4])
      }
      post([[mx,-.009,0,.033,.049],[mx, lift*.53,0,.022,.035],
        [xw-.018,lift+.018+sweep*.03,sweep,.025,chord*.59]],[shade,carbon,body,silver])
      continue
    }
    const split=kind==='split',lip=kind==='lip',blade=kind==='blade',loop=kind==='loop',swan=kind==='swan'
    const gap=split?.11+Math.abs(sweep)*.45:0
    const ay=u=>lip?lift*(1-.48*u*u):blade?lift*(1-.21*u**4):
      loop?lift+.036*(1-u*u):swan?lift+.075*u**3:lift+.064*(1-u)**2+.028*u**3
    const az=u=>sweep*u*u+(lip?.082:blade?.059:loop?.125:.087)
    // Each formed section has a crown, trailing fold and shaded underside,
    // tapering in both axes rather than scaling a rectangular slab.
    const stations=lip?[0,.23,.70,.90,1]:split?[0,.21,.56,.81,1]:[0,.36,.72,.90,1]
    const rows=stations.map(t=>{
      const x=gap+(xw-gap)*t,u=x/xw,Y=ay(u),Z=az(u)
      const depth=chord*(1-(split?.36:.29)*u**3-(split?.29*(1-t)**3:0))
      if(lip||blade){
        const bottom=lip?-.045:-.025,notch=id===29&&u<.24?.040*(1-u/.24):0
        return [pt(x,bottom,Z-depth*.66),pt(x,Y*.54-notch,Z-depth*.26),pt(x,Y-notch,Z+depth*.32),
          pt(x,Y-notch+.005,Z+depth*.40),pt(x,Y*.65-notch,Z+depth*.34),pt(x,bottom,Z+depth*.03),pt(x,bottom,Z-depth*.66)]
      }
      return [pt(x,Y-.018,Z-depth*.46),pt(x,Y+.019,Z-depth*.47),pt(x,Y+.041,Z+depth*.07),
        pt(x,Y+.054,Z+depth*.50),pt(x,Y+.030,Z+depth*.51),pt(x,Y-.014,Z+depth*.22),pt(x,Y-.018,Z-depth*.46)]
    })
    skin(rows,lip||blade?[body,edge,stripe,carbon,shade,black]:[stripe,body,edge,carbon,shade,black])
    for(const f of split?[rows[0],rows.at(-1)]:[rows.at(-1)]){
      p.quad(carbon,f[0],f[1],f[2],f[5]);p.quad(shade,f[5],f[2],f[3],f[4])
    }
    if(lip)continue // Full-width buried root, no stilts.
    shoe(mx)
    const u=mx/xw,Y=ay(u),Z=az(u)
    if(blade){
      // A folded triangular stay behind a stamped spoiler, with a bright
      // hem on the loaded edge. Short squared centre on the oval racer.
      post([[mx,.003,-chord*.36,.026,.057],[mx,lift*.38,-chord*.19,.020,.055],
        [mx,lift*.81,Z+chord*.19,.013,.028]],[carbon,silver,shade,black])
      if(id===27||id===2)post([[.28,-.015,-.050,.021,.061],[.28,lift*.72,.074,.012,.024]],[shade,black,silver,carbon])
    }else if(loop){
      // Outboard, swept buttresses carry a continuous hollow bridge: the
      // daylight opening runs all the way through below the foil.
      post([[mx,-.019,0,.042,.068],[mx+.027,lift*.37,.015,.039,.066],
        [xw*.91,lift*.72,Z-.003,.039,.078],[xw-.026,ay(.98)+.016,az(.98),.029,.085]],[shade,body,edge,carbon])
      if(id===28){ // The ladder tuner keeps an open second rung, well below its stock tower.
        p.box(silver,s*mx*.51,deck+lift*.47,z+.036,mx*1.02,.024,.054)
      }
    }else if(swan){
      // Gooseneck bends back *over* the foil and picks up its upper skin.
      post([[mx,-.011,0,.034,.054],[mx,lift*.32,-.035,.024,.044],
        [mx-.041,lift*.88,Z-chord*.62,.018,.040],[mx-.05,Y+.087,Z-chord*.30,.019,.036],
        [mx-.05,Y+.033,Z+.017,.023,.040]],[black,shade,silver,carbon])
    }else{
      // Open-centre twin planes, each supported by its own canted pedestal.
      post([[mx,-.012,0,.037,.058],[mx-.047,lift*.51,.013,.024,.043],
        [mx-.081,Y+.009,Z+.005,.040,.071]],[carbon,stripe,body,shade])
    }
  }
}
