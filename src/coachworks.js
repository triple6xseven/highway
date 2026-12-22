// Limited-run bodies use the same metre frame, material channels and indexed
// draw as the production fleet. Everything here runs at mesh creation only.
import { skyfin } from './skyfin.js'

const sides=[-1,1]
const pi=Math.PI
const lerp=(a,b,t)=>a+(b-a)*t

// Filets, windshield rakes and the rear quarter line are independent of
// the tyre cut-out. Interpolate between full-width coachbuilder stations.
function interpolate(stations,z) {
  let i=1
  while(i<stations.length-1&&stations[i][0]<z)i++
  const a=stations[i-1],b=stations[i]
  return a.slice(1).map((v,j)=>lerp(v,b[j+1],(z-a[0])/(b[0]-a[0])))
}
const muscleShape=[
  [-2.18,.868,.826],[-2.148,.943,.835],[-2.02,.981,.852],[-1.84,1.032,.874],
  [-1.45,1.076,.897],[-1.09,1.04,.907],[-.79,.993,.915],[-.07,.981,.914],
  [.48,.99,.936],[.8,1.006,.971],[1.09,1.052,.999],[1.4,1.091,1.013],
  [1.71,1.068,1.006],[1.98,1.028,.989],[2.116,.995,.98],[2.18,.921,.953]
]
// z, roof crown, roof half-width, belt half-width.
const touringGlass=[[-.969,.924,.821,.836],[-.326,1.35,.67,.835],
  [-.188,1.405,.66,.843],[.116,1.423,.668,.844],[.57,1.422,.689,.84],[.716,1.391,.694,.831],
  [.88,1.327,.694,.818],[1.604,1.002,.771,.816]]
function greenhouse(p,s,section,shoulder,parts,compact=false){
  const {carbon,silver,glass,paint}=parts
  const rows=section.map(([z,y,w,b])=>{
    const h=interpolate(shoulder,z)[1],pt=(x,v)=>[s*x,v,z]
    return [pt(0,y),pt(.78*w,y-.013),pt(w-.038,y-.035),pt(w,y-.059),
      pt(w+.012,y-.079),pt(b-.018,h+.028),pt(b,h+.011),pt(b+.017,h-.007)]
  })
  for(let i=1;i<rows.length;i++){
    const window=i===1||i===7, mat=window?glass:paint(1.09)
    p.sweep([rows[i-1],rows[i]],[mat,mat,paint(.93),carbon,window?paint(.96):glass,
      compact?carbon:silver,paint(.86)])
  }
  const mid=compact?.36:.43, [y,w,b]=interpolate(section,mid)
  const h=interpolate(shoulder,mid)[1]
  p.quad(carbon,[s*(b-.006),h+.023,mid],[s*(b-.005),h+.023,mid+.048],
    [s*(w+.025),y-.07,mid+.009],[s*(w+.025),y-.07,mid-.033])
  // A raked quarter pillar with an inset glass sail.
  p.quad(paint(.93),rows[5][3],rows[6][3],rows[7][5],rows[6][5])
}

// A pair of sunk heat extractors, not dark decals on a closed bonnet.
// Longitudinal stations also define the flanks, so each well has a solid
// folded hem, inner wall and floor without a second panel underneath.
function clawBonnet(p,s,shell,{paint,black,carbon},pewter){
  const stations=[
    // z, inner and outer shoulder of each extractor, height above fender datum
    [-2.02,.16,.35,0],[-1.88,.159,.437,.048],[-1.74,.146,.489,.111],
    [-1.57,.14,.497,.13],[-1.34,.172,.475,.114],[-1.18,.192,.443,.088],
    [-1.07,.2,.401,.067],[-.91,.222,.34,.033],[-.79,.245,.31,0]
  ]
  const sections=stations.map(([z,a,b,lift])=>{
    const [w,h]=interpolate(shell,z),edge=.62*w,base=x=>h-.014*x/edge
    const pt=(x,v)=>[s*x,base(x)+v,z]
    return [pt(0,lift*.76),pt(a-.038,lift),pt(a,lift*.95),pt(b,lift*.83),
      pt(b+.033,lift*.84),pt(edge,0)]
  })
  p.sweep(sections,[paint(.97),paint(1.09),null,paint(1.12)])
  // Preserve the pressed flank's exact seam on both grids; the outer
  // fender changes direction at different stations than the hood scoop.
  const rail=sections.map(r=>[r[4][2],r[4][0],r[4][1]])
  const stationsZ=[...new Set([...rail.map(r=>r[0]),...shell.map(r=>r[0])
    .filter(z=>z>rail[0][0]&&z<rail.at(-1)[0])])].sort((a,b)=>a-b)
  p.sweep(stationsZ.map(z=>{
    const [x,y]=interpolate(rail,z),[w,h]=interpolate(shell,z)
    return [[x,y,z],[s*.62*w,h-.014,z]]
  }),[paint(.86)])
  for(const rows of [sections.slice(0,3),sections.slice(7)])p.sweep(rows,[null,null,paint(1),null,null])
  const open=sections.slice(2,8)
  const rows=open.map(r=>{
    const [a,b]=[r[2],r[3]],z=a[2]
    return [a,[a[0]+s*.013,a[1]-.018,z],[a[0]+s*.026,a[1]-.073,z],
      [b[0]-s*.027,b[1]-.073,z],[b[0]-s*.013,b[1]-.018,z],b]
  })
  p.sweep(rows,[pewter,carbon,black,carbon,pewter])
  for(const row of [rows[0],rows.at(-1)])p.quad(carbon,row[0],row[5],row[3],row[2])
  // Four canted vanes. Gaps expose the actual floor in the garage and
  // the bevel picks up sky light without extra textures or render passes.
  for(let i=1;i<=4;i++){
    const [a,,,,,b]=rows[i],pt=(end,inset,dy,dz)=>[
      end[0]+s*inset,end[1]+dy,end[2]+dz]
    const vane=(k,t)=>[pt(a,.013+k,t,-.039),pt(b,-.013-k,t,-.039),
      pt(b,-.018-k,t+.023,.011),pt(a,.018+k,t+.023,.011)]
    const face=vane(0,-.045)
    p.quad(carbon,...face)
    p.quad(pewter,face[2],face[3],pt(a,.018,-.024,.023),pt(b,-.018,-.024,.023))
  }
}

function clawTail(p,s,y,{black,red,filament},pewter){
  const loop=[[.14,-.066],[.192,-.094],[.742,-.093],[.869,-.06],[.895,.019],
    [.847,.071],[.229,.09],[.165,.065],[.14,-.003],[.14,-.066]]
  const socket=loop.map(([x,h])=>{
    const z=2.257-.031*Math.max(0,(x-.7)/.2),pt=(kx,ky,d)=>[s*(.515+(x-.515)*kx),y+h*ky,z+d]
    return [pt(1,1,-.027),pt(.99,.97,.002),pt(.95,.83,.008),pt(.91,.70,-.007),[s*.515,y,2.246]]
  })
  p.sweep(socket,[black,pewter,red,black])
  // Three reverse-raked optic knives rise off the smoked carrier. Their
  // bevels and narrow cores are on the *existing* animated brake circuit.
  for(let i=0;i<3;i++){
    const x=.247+.188*i,z=2.26-.003*i
    const pt=(w,h,d)=>[s*(x+w),y+h,z+d]
    const blade=[pt(.018,-.052,-.007),pt(.093,-.046,-.007),pt(.154,.045,-.007),pt(.087,.049,-.007)]
    const crown=[pt(.032,-.041,.006),pt(.085,-.035,.006),pt(.135,.034,.006),pt(.091,.039,.006)]
    p.sweep([...blade,blade[0]].map((v,j)=>[v,crown[j%4]]),[red])
    p.quad(filament,...crown)
  }
}

function nightclaw(p,parts) {
  const {paint,carbon,black,steel,silver,trim,lens,plate,red,filament,lamp,aeroMirror,badge}=parts
  const amber=trim(0xff8935),pewter=trim(0x687382,.34)
  const shell=muscleShape
  const cuts=shell.map(a=>a[0])
  for(const z of [-1.38,1.38]){
    for(let i=0;i<21;i++)cuts.push(z-.39*Math.cos(i*pi/20))
    cuts.push(z-.402,z+.402)
  }
  cuts.sort((a,b)=>a-b)
  for(const s of sides){
    const skin=cuts.map(z=>{
      const [x,y]=interpolate(shell,z),pt=(w,h)=>[s*w,h,z]
      const a=Math.abs(Math.abs(z)-1.38)
      const arch=a<=.39001?.344+Math.sqrt(Math.max(0,.39**2-a*a)):.16
      const high=Math.max(arch+.054,y),line=a<.391?x:x-.039
      return [pt(0,y),pt(x*.62,y-.014),pt(x-.138,high+.008),pt(x-.074,high-.009),
        pt(x-.013,high-.052),pt(x,high-.088),pt(x-.019,Math.max(arch+.027,y-.19)),
        pt(line,arch+.027),pt(line-.012,arch),pt(.718,arch),pt(.716,.15)]
    })
    // Hand the middle rail to the bonnet stamp only between its two seams.
    const start=cuts.indexOf(-2.02),rearDeck=cuts.indexOf(1.4)
    // The omitted interval behind the bonnet is completely inside the cabin.
    for(const rows of [skin.slice(0,start+1),skin.slice(rearDeck)])p.sweep(rows,[paint(1.05)])
    p.sweep(skin,[null,paint(.93),paint(1.1),paint(.96),paint(.89),paint(.73),
      paint(.64),paint(.94),black,carbon])
    for(const z of [-1.38,1.38]){
      // Wrap fender lips around the moving wheels, with room for steering.
      const hoop=Array.from({length:21},(_,i)=>{
        const a=i*pi/20,pt=(r,d)=>{
          const u=z+r*Math.cos(a)
          return [s*(interpolate(shell,u)[0]+d),.344+r*Math.sin(a),u]
        }
        return [pt(.384,-.052),pt(.387,.015),pt(.401,.041),pt(.422,.036),pt(.447,-.013)]
      })
      p.sweep(hoop,[carbon,carbon,paint(1.2),paint(.84)])
    }
    greenhouse(p,s,touringGlass,shell,parts)
    aeroMirror(p,s,1.003,-.606)
    const door=(mat,offset,...points)=>p.quad(mat,...points.map(([z,y])=>{
      const [x]=interpolate(shell,z)
      return [s*(x+offset),y,z]
    }))
    for(const z of [-.79,.615])door(carbon,.009,[z,.22],[z+.008,.22],[z+.069,.877],[z+.06,.877])
    const waist=.771
    p.box(carbon,s*.986,waist,.481,.025,.028,.175)
    // Lower sill crosses the door as one injection-moulded piece, kicking
    // out at its rear shoe. A split silver edge stops short of the arches.
    const sill=[[-.972,.915,.205],[-.838,.968,.228],[-.51,.971,.215],
      [.45,.976,.218],[.815,.994,.271],[.95,.961,.293]].map(([z,x,h])=>
        [[s*(x-.06),h,z],[s*(x+.021),h-.015,z],[s*(x+.048),h-.036,z],[s*(x+.037),.128,z],[s*(x-.072),.128,z]])
    p.sweep(sill,[carbon,pewter,carbon,black])
    for(const cap of [sill[0],sill.at(-1)])p.quad(black,cap[0],cap[1],cap[3],cap[4])
    clawBonnet(p,s,shell,parts,pewter)
    // Rear-facing fender gill: the vent's skin follows the actual front
    // shoulder rather than the old bars buried in it.
    door(carbon,.009,[-.965,.419],[-.788,.416],[-.595,.647],[-.942,.675])
    for(let i=0;i<3;i++){
      const z=-.937+i*.073
      door(pewter,.017,[z,.461+i*.015],[z+.032,.465+i*.015],
        [z+.08,.616+i*.006],[z+.054,.62+i*.006])
    }
    // The upper return of each rear-window shutter now follows the falling
    // glass. It has a real folded edge, not two overlapping boxes at centre.
    for(const z of [.91,1.038,1.166,1.295,1.424]){
      const [h,w]=interpolate(touringGlass,z),span=.97*w
      const blade=[0,.75,1].map(t=>{
        const pt=(v,d)=>[s*span*t,h-.035*t*t+v,z+.027*t*t+d]
        return [pt(.009,-.038),pt(.04,.023),pt(.027,.047),pt(.005,.04)]
      })
      p.sweep(blade,[carbon,pewter,black])
    }
    for(const dir of sides){
      const rear=dir>0
      const [x,h]=interpolate(shell,dir*2.18)
      const top=rear?skin.at(-1):skin[0]
      const rim=[0,.61,.84,.945,.985,1].map(t=>{
        const pt=(y,k)=>[s*x*t,y,dir*(2.18+k*(1-t**12))]
        return [pt(h-.016*t,0),pt(h-.036,.033),pt(h-.216,.04),
          pt(.508,.051),pt(.303,.043),pt(.236,.027),pt(.133,.042),pt(.13,-.154)]
      })
      p.sweep(rim,[paint(1.05),carbon,paint(.68),paint(.79),paint(.98),carbon,black])
      const end=rim.at(-1)
      p.sweep([top,[rim[0][0],rim[1][0],rim[2][0],rim[3][0],end[0],end[1],end[3],end[4],end[5],end[6],end[7]]],
        [paint(1),paint(.95),paint(.92),paint(.83),carbon,paint(.86),paint(.81),paint(.89),black,black])
      const trimBar=(m,z,...pts)=>p.quad(m,...pts.map(([x,y])=>[s*x,y,dir*z]))
      const y=rear?.843:.708
      if(rear){
        clawTail(p,s,y,parts,pewter)
      }else{
        p.box(black,s*.449,y,dir*2.205,.9,.222,.073)
        // The narrow split cooling grille connects the round projector pods.
        const grille=[[0,.252,.051],[.134,.25,.055],[.292,.242,.067],[.355,.23,.04]]
          .map(([x,d,v])=>[[s*x,y+v,-2-d],[s*x,y+v-.014,-2-d-.006],
            [s*x,y-v,-2-d+.012],[s*x,y-v-.009,-2-d+.007]])
        p.sweep(grille,[pewter,carbon,steel])
        for(const v of [-.018,.018])trimBar(steel,2.254,[0,y+v],[.262,y+v-.003],[.255,y+v+.005],[0,y+v+.008])
        for(const d of [.49,.732])lens(p,s*d,y,[[.12,-2.208],[.106,-2.253],[.089,-2.267],[.071,-2.256],[0,-2.255]],
          [steel,lamp,silver,d>.6?lamp:black],22)
        p.box(amber,s*.863,y-.051,-2.254,.038,.045,.02)
      }
      if(!rear){
        p.box(black,s*.306,.341,-2.222,.613,.188,.058)
        for(let i=0;i<4;i++){
          const h=.28+.039*i
          p.sweep([0,.31,.566].map(x=>[[s*x,h-.003,-2.253],[s*x,h+.006,-2.258],[s*x,h+.016,-2.24]]),[pewter,steel])
        }
        p.box(black,s*.746,.328,-2.218,.226,.139,.047)
        p.box(lamp,s*.748,.338,-2.248,.159,.024,.016)
        p.box(carbon,s*.475,.141,-2.158,.951,.06,.298)
      }else{
        trimBar(carbon,2.235,[.36,.305],[.839,.281],[.913,.463],[.433,.443])
        for(let i=0;i<4;i++)p.box(steel,s*(.486+.078*i),.368,2.24,.043,.058,.015)
        p.box(red,s*.79,.462,2.244,.176,.025,.014)
      }
    }
    for(const x of [.133,.316,.48])p.box(carbon,s*x,.149,2.133,.026,.114,.378)
    lens(p,s*.69,.211,[[.105,2.132],[.092,2.286],[.074,2.293],[.064,2.281],[0,2.28]],
      [steel,silver,carbon,black],18)
    p.beginWing()
    const lip=[0,.692,.868,.947].map(t=>{
      const pt=(h,z)=>[s*t,h-.041*t*t,z-.09*t*t]
      return [pt(.962,1.924),pt(1.085,2.172),pt(1.056,2.231),pt(.945,2.152)]
    })
    p.sweep(lip,[carbon,steel,black])
    p.box(red,s*.141,1.026,2.201,.282,.021,.012)
    p.endWing()
  }
  p.box(black,0,.141,0,1.5,.065,4.23)
  badge(p,.676,2.238)
  plate(p,.404,2.254)
}

// Chrome headers bend through a sequence of tapered rings in the body
// draw. The frame uses Y unless a tube runs almost vertically.
function pipe(p,mat,path,r=.032,steps=8) {
  const circles=path.map(([x,y,z,rad=r],i)=>{
    const a=path[Math.max(0,i-1)], b=path[Math.min(path.length-1,i+1)]
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const l=Math.hypot(u,v,w),d=Math.hypot(u,w)
    const ax=d?w/d:1,az=d?-u/d:0
    return Array.from({length:steps+1},(_,n)=>{
      const s=rad*Math.sin(2*pi*n/steps),c=rad*Math.cos(2*pi*n/steps)
      return [x+c*ax+s*v*az/l,y+s*d/l,z+c*az-s*v*ax/l]
    })
  })
  p.sweep(circles,Array(steps).fill(mat))
}
function hotRod(p,parts){
  const {paint,carbon,black,steel,silver,trim,lens,plate,red,filament,lamp,glass,badge}=parts
  const orange=trim(0xf94821,.19),brass=trim(0xffbf57,.59),ivory=trim(0xffe6be,.21)
  const chrome=trim(0xb9c6d9,.62),flameCore=trim(0xfc6429,6),
    flameGold=trim(0xffc362,6),portHeat=trim(0x9b7663,.46),elbowHeat=trim(0xa6a7b3,.52)
  // Smooth mandrel bends with one shared ring per station; variation in
  // steel tone lives in the same vertices, with no second coating mesh.
  function header(path){
    const facets=6
    let last
    for(let i=0;i<path.length;i++){
      const [x,y,z]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],d=Math.hypot(u,w),l=Math.hypot(v,d)
      const ax=w/d,az=-u/d,start=p.count
      p.strip(i<2?portHeat:i===2?elbowHeat:chrome,facets)
      for(let j=0;j<facets;j++){
        const c=Math.cos(j*2*pi/facets),k=Math.sin(j*2*pi/facets),nx=c*ax+k*v*az/l,ny=k*d/l,nz=c*az-k*v*ax/l
        p.vertex(x+.044*nx,y+.044*ny,z+.044*nz,nx,ny,nz)
      }
      if(i)for(let j=0;j<facets;j++){
        const next=(j+1)%facets
        p.triangle(last+j,last+next,start+next);p.triangle(last+j,start+next,start+j)
      }
      last=start
    }
  }
  const body=[[-.544,.532,.941],[-.416,.631,.997],[-.23,.685,.998],[.33,.725,.962],
    [.95,.728,.941],[1.107,.712,.937],[1.305,.687,.878],[1.829,.697,.839],[2.085,.673,.726],[2.189,.591,.657]]
  p.box(black,0,.252,.293,.916,.151,3.664)
  p.box(steel,0,.34,-1.38,1.749,.086,.091)
  p.box(steel,0,.332,1.38,1.717,.131,.14)
  for(const s of sides){
    const skin=body.map(([z,x,h])=>{
      const pt=(w,y)=>[s*w,y,z]
      return [pt(0,h),pt(x*.767,h-.008),pt(x-.041,h-.046),pt(x,h-.087),
        pt(x-.005,h-.133),pt(x-.034,.394),pt(x-.087,.286),pt(0,.271)]
    })
    p.sweep(skin,[paint(1.05),paint(1.12),paint(.93),brass,paint(.83),paint(.73),carbon])
    for(const edge of [skin[0],skin.at(-1)])p.sweep([[edge[0],edge[1],edge[2],edge[3]],[edge[7],edge[6],edge[5],edge[4]]],
      [paint(.856),paint(.831),paint(.724)])
    // Chopped cab, bare windscreen surround, centre bar and slit rear screen.
    const cab=[[-.398,.983,.626],[-.142,1.346,.564],[-.125,1.412,.601],[-.049,1.448,.625],
      [.819,1.447,.641],[.971,1.402,.633],[1.053,1.337,.596],[1.106,.939,.682]]
    const cap=cab.map(([z,y,w])=>{
      const [x,h]=interpolate(body,z),pt=(a,b)=>[s*a,b,z]
      return [pt(0,y),pt(.672*w,y-.009),pt(.88*w,y-.027),pt(w,y-.071),
        pt(x-.029,h+.063),pt(x-.017,h-.046)]
    })
    for(let i=1;i<cap.length;i++){
      const window=i===1||i===7,mat=window?glass:paint(1.07)
      p.sweep([cap[i-1],cap[i]],[mat,i===7?paint(.96):mat,window?chrome:paint(.87),
        window||i===6?paint(.83):glass,paint(.9)])
    }
    const cut=(m,x,z,y,w,h,lean=0)=>p.quad(m,[s*x,y,z],[s*x,y,z+w],
      [s*(x-.064*h),y+h,z+w+lean],[s*(x-.064*h),y+h,z+lean])
    cut(paint(.93),.703,.641,.945,.081,.414,-.05)
    cut(silver,.714,.604,.947,.016,.409,-.048)
    for(const z of [-.21,.615])cut(black,.718,z,.352,.011,.526)
    p.box(chrome,s*.72,.825,.504,.043,.029,.128)
    // Swept motorcycle-style rear fenders leave the wheels exposed.
    const hoop=Array.from({length:23},(_,j)=>{
      const a=pi*(j/22*1.12-.065)
      const pt=(x,r)=>[s*x,.349+r*Math.sin(a),1.38+r*Math.cos(a)]
      return [pt(.651,.446),pt(.862,.481),pt(1,.466),pt(1.06,.431),
        pt(1.064,.4),pt(1.048,.382),pt(.672,.385)]
    })
    p.sweep(hoop,[paint(.97),paint(1.06),paint(.965),brass,paint(.68),black])
    // Short board, coach line and overlapping enamel flames.
    p.box(steel,s*.771,.309,.14,.258,.047,1.57)
    for(let j=0;j<3;j++){
      const x=.725+j*.068
      p.sweep([-.566,.764].map(z=>[[s*(x-.008),.332,z],[s*(x-.007),.341,z],
        [s*(x+.007),.341,z],[s*(x+.008),.332,z]]),[steel,chrome,steel])
    }
    // The enamel needles turn up twice, like a brush drawn back through
    // wet flame paint. Lay the two pigments on one skin, not hovering
    // polygons: owner's vinyl still projects across the painted door.
    const flame=(base,length,rise,thick,curl)=>{
      const section=[[-.408,base,thick*.73],[-.231,base+.011,thick],[.028,base-.009,thick*.81],
        [.26,base-.025,thick*.44],[.49,base+.021*curl,thick*.29],[.69,base+rise,thick*.17],
        [1,base+rise-.006,.0007]]
      const rows=section.map(([u,mid,r])=>{
        const z=u<0?u:-.09+length*u,[x,h]=interpolate(body,z)
        return [-1,.52,1].map(f=>{
          const y=mid+f*r,t=(y-.394)/(h-.133-.394)
          return [s*(x-.034+.029*t+.0045),y,z]
        })
      })
      p.sweep(rows,[flameCore,flameGold])
    }
    flame(.475,.88,.065,.037,1);flame(.613,1.09,.111,.058,1);flame(.752,.82,.057,.032,-1)
    // Chassis rails, front shocks, radius arms and exposed V8 block.
    pipe(p,steel,[[s*.357,.351,-2.163],[s*.423,.352,-1.65],[s*.503,.331,-.508]],.066)
    pipe(p,chrome,[[s*.668,.309,-1.401],[s*.633,.257,-1.11],[s*.642,.303,-.247]],.021)
    pipe(p,brass,[[s*.641,.329,-1.368],[s*.417,.68,-1.365]],.036)
    const block=[-1.744,-1.673,-.742,-.573].map(z=>{
      const pt=(x,y)=>[s*x,y,z]
      return [pt(0,.416),pt(.23,.425),pt(.433,.793),pt(.409,.923),pt(.192,.953),pt(0,.678)]
    })
    p.sweep(block,[steel,orange,steel,chrome,steel])
    // Cast rocker covers sit on the sloping banks. The ribs run the length
    // of a cover, rather than looking like decorative marks on a black box.
    const cover=[[-1.714,.83,.956],[-1.663,1,.997],[-.747,1,.997],[-.68,.78,.955]].map(([z,k,h])=>{
      const pt=(d,y)=>[s*(.321+d*k),y,z]
      return [pt(-.131,.916),pt(-.138,h-.033),pt(-.106,h),pt(.084,h+.014),
        pt(.141,h-.008),pt(.147,.932)]
    })
    p.sweep(cover,[steel,chrome,carbon,chrome,steel])
    for(const z of [0,3])p.sweep([[cover[z][0],cover[z][1],cover[z][2]],[cover[z][5],cover[z][4],cover[z][3]]],[steel,steel])
    for(const d of [-.055,.014,.078])p.quad(silver,[s*(.321+d),.999+(d+.106)*.074,-1.647],
      [s*(.336+d),1.002+(d+.106)*.074,-1.627],[s*(.336+d),1.002+(d+.106)*.074,-.788],
      [s*(.321+d),.999+(d+.106)*.074,-.761])
    // Four ports merge into one collector ahead of the side pipe. Offset
    // the four terminal bores inside the sleeve, not through each other.
    for(let j=0;j<4;j++){
      const z=-1.582+j*.246,dx=(j%2-.5)*.064,dy=((j>>1)-.5)*.053
      header([[s*.358,.765,z],[s*.478,.753,z+.009],[s*(.555+dx),.655,z+.058],
        [s*(.601+dx),.395+dy,z+.176],[s*(.632+dx),.272+dy,-.506],[s*(.643+dx),.262+dy,-.401]])
    }
    pipe(p,silver,[[s*.635,.27,-.474,.084],[s*.656,.255,-.339,.099],[s*.699,.226,-.108,.069],
      [s*.717,.214,.357,.069],[s*.704,.214,.937,.069],[s*.684,.21,1.909,.069],
      [s*.69,.211,2.234,.069]],.069,9)
    lens(p,s*.69,.211,[[.089,2.17],[.099,2.281],[.073,2.294],[.069,2.279],[0,2.266]],
      [steel,chrome,carbon,black],18)
    // Tall tapered grille with a chrome surround and independent lamp pods.
    const nose=[[-2.2,.271,.893],[-2.143,.32,.955],[-2,.354,.926],[-1.761,.347,.814]]
      .map(([z,x,h])=>[[0,h,z],[s*x*.84,h-.014,z],[s*x,h-.071,z],[s*x*.87,.34,z],[0,.301,z]])
    p.sweep(nose,[paint(.94),brass,paint(.89),steel])
    p.quad(black,[0,.309,-2.201],[s*.261,.322,-2.201],[s*.285,.861,-2.201],[0,.885,-2.201])
    for(let i=0;i<7;i++){
      const x=.017+i*.038,h=(.543-.004*i)/2
      // Folded blades present two highlights; their backs bury into the grille.
      const fin=[.605-h,.605+h].map(y=>[[s*(x-.006),y,-2.20],[s*x,y,-2.215],[s*(x+.006),y,-2.20]])
      p.sweep(fin,[i===6?brass:chrome,i===6?brass:silver])
    }
    pipe(p,silver,[[s*.3,.409,-1.987],[s*.532,.526,-2.018],[s*.531,.627,-2.05]],.026)
    lens(p,s*.533,.68,[[0,-1.892],[.105,-1.974],[.144,-2.087],[.134,-2.115],[.114,-2.129],[0,-2.163]],
      [steel,paint(.97),chrome,brass,lamp],18)
    // Lamp brackets run back from the shoulders of the flared rear fenders.
    pipe(p,chrome,[[s*.61,.554,1.795],[s*.824,.62,1.928],[s*.849,.592,2.189]],.038)
    lens(p,s*.849,.594,[[0,2.013],[.111,2.124],[.114,2.229],[.092,2.254],[.072,2.265],[0,2.271]],
      [steel,paint(.84),silver,red,filament],20)
    p.box(chrome,s*.455,.318,2.182,.923,.063,.071)
    // Twin saddle straps trace the pressed deck and turn over its trailing
    // edge to the buckles. The profile follows the actual deck stations.
    const leather=trim(0x743c26,.13)
    const deck=body.filter(row=>row[0]>=1.107).map(([z,,h])=>[h-.001,z])
    deck.push([.63,2.193],[.504,2.193])
    p.sweep(deck.map(([y,z])=>[[s*.421,y,z],[s*.468,y,z]]),[leather])
    for(const x of [.416,.47])p.quad(brass,[s*x,.522,2.198],[s*(x+.007),.522,2.198],
      [s*(x+.007),.612,2.198],[s*x,.612,2.198])
    for(const y of [.522,.606])p.quad(brass,[s*.416,y,2.2],[s*.477,y,2.2],
      [s*.477,y+.009,2.2],[s*.416,y+.009,2.2])
  }
  pipe(p,silver,[[0,.99,-.42],[0,1.357,-.144]],.013)
  // Low Roots-style blower, concentric pulley and a three-hole injector
  // hat. The scoop is a single tapered casting: the nickel crown and
  // round air horns are part of the stock body draw, not mesh attachments.
  const casting=trim(0x5e616f,.34),belt=trim(0x211d22,.07)
  const blower=[[-1.674,.84],[-1.59,1],[-.866,1],[-.789,.84]]
  for(const s of sides){
    const caseRows=blower.map(([z,k])=>[[0,.749,z],[s*.192*k,.754,z],[s*.239*k,.872,z],
      [s*.231*k,1.026,z],[s*.165*k,1.096,z],[0,1.096,z]])
    p.sweep(caseRows,[steel,casting,casting,silver,casting])
    for(const j of [0,3])p.sweep([[caseRows[j][0],caseRows[j][1],caseRows[j][2]],
      [caseRows[j][5],caseRows[j][4],caseRows[j][3]]],[steel,casting])
    for(const y of [.914,.958,1.002])p.quad(silver,[s*.239,y,-1.581],[s*.24,y+.012,-1.549],
      [s*.24,y+.012,-.901],[s*.239,y,-.87])
    const hat=[[-1.699,.272,1.117,1.311],[-1.648,.288,1.104,1.334],[-1.281,.267,1.109,1.322],
      [-1.004,.202,1.107,1.281],[-.864,.129,1.113,1.213],[-.837,.112,1.119,1.178]]
      .map(([z,w,b,t])=>[[0,b,z],[s*w*.84,b+.004,z],[s*w,b+.034,z],
        [s*w,t-.044,z],[s*w*.88,t-.012,z],[s*w*.57,t,z],[0,t+.006,z]])
    p.sweep(hat,[carbon,steel,orange,orange,chrome,chrome])
    const h=hat.at(-1)
    p.sweep([[h[0],h[1],h[2],h[3]],[h[6],h[5],h[4],h[3]]],[casting,orange,orange])
    // A real continuous belt bridges the crank and blower drives in X/Y.
    const band=(dx,y)=>[s*dx,y,-1.766]
    p.quad(belt,band(.103,.625),band(.118,1.013),[s*.118,1.013,-1.699],[s*.103,.625,-1.699])
  }
  for(const [y,r] of [[.622,.101],[1.016,.115]])
    lens(p,0,y,[[r,-1.69],[r+.006,-1.703],[r+.006,-1.765],[r,-1.778],[r*.71,-1.778],
      [r*.37,-1.759],[0,-1.776]],[steel,belt,steel,chrome,casting,brass],12)
  // Partition the casting face into three perforated bays. The shared web
  // edges meet on the nose contour; shader parallax or black spots on a
  // filled cap would hide the real tilted butterfly inside each deep bore.
  const y=1.219
  const centreBay=[[.085,y],[.085,1.27],[.085,1.3137],[0,1.317],[-.085,1.3137],[-.085,1.27],
    [-.085,y],[-.085,1.171],[-.085,1.1185],[0,1.117],[.085,1.1185],[.085,1.171]]
  const outerBay=[[.272,y],[.272,1.267],[.23936,1.299],[.15504,1.311],[.085,1.3137],[.085,1.27],
    [.085,y],[.085,1.171],[.085,1.1185],[.17,1.12],[.22848,1.121],[.272,1.151]]
  for(const x of [-.17,0,.17]){
    const cell=x===0?centreBay:x>0?outerBay:outerBay.map(([w,h])=>[-w,h]).reverse()
    const rows=[...cell,cell[0]].map(([w,h])=>{
      const r=Math.hypot(w-x,h-y),u=(w-x)/r,v=(h-y)/r
      const ring=(radius,z)=>[x+radius*u,y+radius*v,z]
      return [[w,h,-1.699],ring(.081,-1.699),ring(.078,-1.718),ring(.069,-1.712),
        ring(.067,-1.615),[x,y,-1.603]]
    })
    p.sweep(rows,[casting,steel,chrome,steel,black])
    // The brass blade is a real circular plate rotated 50° into the bore.
    const start=p.count,z=-1.685
    p.strip(brass,13);p.vertex(x,y,z,0,.766,-.643)
    for(let i=0;i<12;i++){
      const a=i*pi/6,v=.064*Math.sin(a)
      p.vertex(x+.064*Math.cos(a),y+.643*v,z+.766*v,0,.766,-.643)
      p.triangle(start,start+1+(i+1)%12,start+1+i)
    }
    pipe(p,ivory,[[x-.069,y,z-.003],[x+.069,y,z-.003]],.004,5)
  }
  badge(p,.563,2.205)
  plate(p,.434,2.229)
}

// A compact V8 drift coupé. The blade-shaped livery follows the actual
// shoulder sections and clears the wheel arches even at full suspension travel.
function zxcMobile(p,parts){
  const {paint,carbon,black,steel,silver,trim,lens,plate,red,filament,lamp,aeroMirror,badge}=parts
  const blue=trim(0x1446bc,.4),azure=trim(0x2d99ff,.3),ice=trim(0xe4f6ff,.28)
  const navy=trim(0x081946,.35),hot=trim(0xff7549,.12)
  const shape=[[-2.18,.822,.712],[-2.115,.92,.757],[-1.95,1.016,.803],[-1.74,1.053,.832],
    [-1.4,1.081,.872],[-1.04,1.026,.85],[-.82,.964,.851],[-.6,.933,.859],[.28,.934,.878],
    [.65,.977,.899],[.91,1.044,.927],[1.34,1.098,.962],[1.64,1.09,.931],
    [1.961,1.041,.902],[2.102,.993,.895],[2.18,.891,.863]]
  const roof=[[-1.021,.858,.762,.794],[-.402,1.29,.666,.812],[-.263,1.331,.661,.843],
    [.043,1.353,.669,.845],[.57,1.349,.675,.837],[.733,1.318,.682,.84],
    [.884,1.232,.68,.831],[1.567,.942,.785,.84]]
  const cuts=shape.map(row=>row[0])
  for(const z of [-1.38,1.38]){
    for(let i=0;i<19;i++)cuts.push(z-.39*Math.cos(i*pi/18))
    cuts.push(z-.394,z+.394)
  }
  cuts.sort((a,b)=>a-b)
  for(const s of sides){
    const skin=cuts.map(z=>{
      const [x,y]=interpolate(shape,z),pt=(w,h)=>[s*w,h,z]
      const a=Math.abs(Math.abs(z)-1.38)
      const arch=a<=.39001?.344+Math.sqrt(Math.max(0,.39**2-a*a)):.165
      const high=Math.max(arch+.09,y)
      return [pt(0,y),pt(.487,y-.009),pt(x-.211,high+.006),pt(x-.067,high-.016),
        pt(x-.013,high-.063),pt(x,high-.133),pt(x-.008,Math.max(arch+.024,y-.217)),
        pt(x-.014,arch+.027),pt(x-.022,arch),pt(.72,arch),pt(.71,.136)]
    })
    // The centre bonnet/deck strip is linear between body stations. The
    // much denser wheel-cut grid only shapes the flanks, not this panel.
    p.sweep(shape.map(([z,,y])=>[[0,y,z],[s*.487,y-.009,z]]),[paint(1.02)])
    p.sweep(skin,[null,paint(.9),paint(1.09),paint(.91),paint(.86),paint(.77),
      paint(.89),navy,black,carbon])
    greenhouse(p,s,roof,shape,parts,true)
    aeroMirror(p,s,.954,-.691)
    // Raised front lips and the sculpted opening behind the rear tyre.
    for(const z of [-1.38,1.38]){
      const arch=Array.from({length:21},(_,j)=>{
        const t=j*pi/20
        return [[.384,-.06],[.391,.018],[.42,.032],[.453,-.027]].map(([r,d])=>{
          const u=z+r*Math.cos(t)
          return [s*(interpolate(shape,u)[0]+d),.344+r*Math.sin(t),u]
        })
      })
      p.sweep(arch,[carbon,z>0?blue:paint(1.08),paint(.9)])
    }
    const panel=(m,offset,points)=>p.sweep(points.map(([z,a,b])=>{
      const x=s*(interpolate(shape,z)[0]+offset)
      return [[x,a,z],[x,b,z]]
    }),[m])
    const panelLine=[[-.978,.184,.302],[-.82,.187,.342],[-.6,.198,.407],[-.16,.241,.494],
      [.25,.268,.505],[.52,.279,.624],[.65,.3,.717],[.876,.455,.782],[.967,.589,.81]]
    panel(blue,.003,panelLine)
    panel(azure,.006,[[-.905,.379,.391],[-.6,.45,.479],[-.17,.515,.605],[.258,.54,.548]])
    panel(ice,.009,[[-.36,.293,.311],[-.03,.319,.376],[.287,.351,.398],[.55,.493,.5]])
    panel(navy,.012,[[-.72,.21,.23],[.25,.211,.313],[.65,.201,.35],[.912,.203,.491]])
    panel(azure,.018,[[.42,.704,.712],[.65,.773,.829],[.91,.833,.878],[1.34,.88,.917],[1.64,.85,.872],[1.951,.84,.841]])
    for(const z of [-.863,.568])panel(carbon,.023,[[z,.24,.723],[z+.009,.24,.723]])
    for(let i=0;i<3;i++){
      const z=-.913+.065*i
      panel(black,.022,[[z,.49,.68],[z+.039,.525,.703]])
    }
    p.box(carbon,s*.969,.144,-.015,.145,.096,2.035)
    p.box(blue,s*1.038,.171,-.062,.019,.042,1.83)
    p.box(steel,s*.962,.733,.421,.032,.024,.153)
    // Extraction slots and a pair of angular bonnet spears.
    const rows=[[-2.13,.115,.251],[-1.95,.162,.371],[-1.75,.237,.481],[-1.4,.32,.501],[-1.037,.462,.478]]
    p.sweep(rows.map(([z,a,b])=>{
      const h=interpolate(shape,z)[1]
      return [[s*a,h+.009,z],[s*b,h+.006,z],[s*(b+.038),h+.006,z]]
    }),[blue,azure])
    // Four folded, rear-facing cooling gills. At the ends each stamping
    // runs flush into the bonnet; the visible lip and dark side of its
    // mouth share a crease rather than stacking two closed boxes.
    for(let j=0;j<4;j++){
      const z=-1.67+j*.116
      const blade=[[.522,.003,0],[.548,.036,-.006],[.681,.044,-.029],[.716,.003,-.04]]
        .map(([x,h,rake])=>{
          const point=(dz,lift)=>[s*x,interpolate(shape,z+rake+dz)[1]+lift,z+rake+dz]
          return [point(-.035,-.002),point(.012,h),point(.023,h-.002),point(.024,-.002)]
        })
      p.sweep(blade,[carbon,silver,black])
    }
    for(const dir of sides){
      const rear=dir>0
      const [x,h]=interpolate(shape,dir*2.18)
      const rim=[0,.47,.74,.928,.983,1].map(t=>{
        const pt=(y,k)=>[s*x*t,y,dir*(2.18+k*(1-t**10))]
        return [pt(h-.016*t,0),pt(h-.042,.031),pt(h-.202,.043),pt(.501,.045),
          pt(.312,.033),pt(.224,.048),pt(.143,.078),pt(.114,-.143)]
      })
      p.sweep(rim,[paint(1.12),paint(.73),paint(.89),paint(.74),blue,carbon,black])
      const end=rim.at(-1),top=rear?skin.at(-1):skin[0]
      p.sweep([top,[rim[0][0],rim[1][0],rim[2][0],rim[3][0],end[0],end[1],end[3],end[4],end[5],end[6],end[7]]],
        [paint(1),paint(.98),paint(.88),paint(.79),paint(.83),paint(.85),paint(.81),blue,carbon,black])
      const bar=(m,z,...pts)=>p.quad(m,...pts.map(([x,y])=>[s*x,y,dir*z]))
      if(rear){
        // A stepped light guide rises towards the outer shoulders. The
        // smoked carrier, bevel and raised continuous brake core follow
        // one profile, in contrast to Nightclaw's three isolated claws.
        const optic=[[.295,.761,.007,2.235],[.35,.756,.025,2.249],
          [.489,.755,.027,2.255],[.574,.688,.022,2.259],
          [.664,.696,.027,2.26],[.852,.752,.032,2.25],[.886,.766,.012,2.242]]
          .map(([x,y,r,z])=>{
            const pt=(h,d)=>[s*x,y+h,z+d]
            return [pt(-r-.018,-.015),pt(-r,-.006),pt(-r*.48,.002),
              pt(r*.50,.004),pt(r,-.006),pt(r+.016,-.016)]
          })
        p.sweep(optic,[navy,red,filament,red,navy])
        bar(lamp,2.244,[.351,.682],[.452,.681],[.468,.705],[.369,.708])
        bar(blue,2.241,[.409,.435],[.88,.311],[.877,.408],[.425,.443])
        bar(navy,2.237,[.139,.13],[.85,.13],[.825,.285],[.308,.29])
        for(const x of [.25,.456])p.box(carbon,s*x,.17,2.164,.036,.15,.25)
        lens(p,s*.69,.211,[[.094,2.214],[.092,2.283],[.072,2.294],[.069,2.273],[0,2.272]],[steel,silver,steel,black],18)
        bar(hot,2.255,[.676,.304],[.793,.302],[.794,.325],[.677,.327])
      }else{
        bar(black,2.238,[.364,.493],[.788,.486],[.86,.655],[.29,.632])
        bar(carbon,2.232,[0,.501],[.266,.52],[.301,.637],[0,.665])
        for(let i=0;i<4;i++)p.box(steel,s*(.034+.062*i),.57,-2.238,.012,.096,.014)
        for(const x of [.464,.686]){
          lens(p,s*x,.565,[[.084,-2.227],[.077,-2.246],[.057,-2.249],[.048,-2.24],[0,-2.248]],[carbon,lamp,azure,steel],18)
        }
        bar(ice,2.252,[.381,.612],[.821,.637],[.837,.659],[.324,.637])
        bar(navy,2.246,[.325,.24],[.833,.248],[.854,.443],[.574,.426])
        bar(black,2.25,[0,.244],[.288,.245],[.537,.42],[0,.412])
        for(const v of [.303,.349,.396])p.box(steel,s*.684,v,-2.252,.209,.014,.026)
        p.box(blue,s*.492,.159,-2.201,.991,.043,.19)
      }
    }
    p.beginWing()
    // A swan-neck mount with an inverted foil and offset tip fences.
    p.box(black,s*.583,.915,1.863,.119,.047,.298)
    const strut=x=>[[s*x,.915,1.818],[s*x,1.301,2.039],[s*x,1.313,2.216],[s*x,.915,1.934]]
    p.sweep([strut(.564),strut(.6)],[silver,carbon,carbon])
    for(const x of [.565,.6])p.quad(carbon,...strut(x))
    const foil=[0,.56,.871,1.05].map(x=>{
      const pt=(y,z)=>[s*x,y+.032*x*x,z-.086*x*x]
      return [pt(1.26,1.939),pt(1.298,1.93),pt(1.34,2.254),pt(1.303,2.283),pt(1.26,1.939)]
    })
    p.sweep(foil,[steel,carbon,blue,navy])
    // Raked tip fence with a real daylight slot below the foil. Partition
    // each face around the opening; there is no solid cap behind the hole.
    const tip=[[1.815,1.268],[2.015,1.228],[2.229,1.245],[2.249,1.397],
      [2.171,1.435],[1.889,1.409]]
    const slot=[[1.874,1.279],[1.943,1.258],[2.047,1.257],[2.079,1.281],
      [2.011,1.291],[1.908,1.301]]
    const wall=[...tip,tip[0]].map(([z,y],i)=>{
      const [u,h]=slot[i%slot.length]
      return [[s*1.044,h,u],[s*1.044,y,z],[s*1.078,y,z],
        [s*1.078,h,u],[s*1.044,h,u]]
    })
    p.sweep(wall,[navy,azure,blue,steel])
    p.endWing()
  }
  p.box(carbon,0,.14,0,1.51,.075,4.27)
  p.box(black,0,.437,2.228,.736,.216,.047)
  p.beginWing()
  p.box(red,0,1.319,2.279,.485,.024,.012)
  p.endWing()
  badge(p,.671,2.244)
  plate(p,.436,2.27)
}

export function buildSpecial(name,parts){
  const p=new parts.Panels()
  if(name==='Emberjack')hotRod(p,parts)
  else if(name==='ZXC mobile')zxcMobile(p,parts)
  else if(name==='Bingo')skyfin(p,parts)
  else nightclaw(p,parts)
  return p.geometry()
}
