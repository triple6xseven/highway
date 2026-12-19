// Limited-run bodies use the same metre frame, material channels and indexed
// draw as the production fleet. Everything here runs at mesh creation only.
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
const cityShape=[
  [-2.18,.801,.64],[-2.13,.888,.682],[-1.95,.978,.715],[-1.75,1.012,.753],
  [-1.4,1.042,.8],[-1.02,.985,.818],[-.81,.951,.823],[-.05,.941,.822],
  [.76,.956,.838],[.98,1.008,.855],[1.39,1.078,.873],[1.76,1.045,.846],
  [2.01,.964,.817],[2.12,.912,.811],[2.18,.841,.789]
]
const muscleShape=[
  [-2.18,.868,.826],[-2.148,.943,.835],[-2.02,.981,.852],[-1.84,1.032,.874],
  [-1.45,1.076,.897],[-1.09,1.04,.907],[-.79,.993,.915],[-.07,.981,.914],
  [.48,.99,.936],[.8,1.006,.971],[1.09,1.052,.999],[1.4,1.091,1.013],
  [1.71,1.068,1.006],[1.98,1.028,.989],[2.116,.995,.98],[2.18,.921,.953]
]
// z, roof crown, roof half-width, belt half-width.
const compactGlass=[[-1.16,.83,.741,.762],[-.535,1.281,.643,.785],
  [-.388,1.34,.645,.788],[-.113,1.36,.651,.802],[.496,1.352,.663,.8],[.651,1.324,.675,.788],
  [.836,1.256,.66,.771],[1.504,.87,.752,.772]]
const touringGlass=[[-.969,.924,.821,.836],[-.326,1.35,.67,.835],
  [-.188,1.405,.66,.843],[.116,1.423,.668,.844],[.57,1.422,.689,.84],[.716,1.391,.694,.831],
  [.88,1.327,.694,.818],[1.604,1.002,.771,.816]]
function greenhouse(p,s,section,shoulder,parts,compact){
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

function coupe(p,parts,compact) {
  const {paint,carbon,black,steel,silver,trim,lens,plate,red,filament,lamp,aeroMirror,badge}=parts
  const mint=trim(0x55ffe9,.08),rose=trim(0xff4594,.16),amber=trim(0xff8935)
  const shell=compact?cityShape:muscleShape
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
    p.sweep(skin,[paint(1.05),paint(.93),paint(1.1),paint(.96),paint(.89),paint(.73),
      paint(.64),compact?carbon:paint(.94),black,carbon])
    for(const z of [-1.38,1.38]){
      // Wrap fender lips around the moving wheels, with room for steering.
      const hoop=Array.from({length:21},(_,i)=>{
        const a=i*pi/20,pt=(r,d)=>{
          const u=z+r*Math.cos(a)
          return [s*(interpolate(shell,u)[0]+d),.344+r*Math.sin(a),u]
        }
        return [pt(.384,-.052),pt(.387,.015),pt(.401,.041),pt(.422,.036),pt(.447,-.013)]
      })
      p.sweep(hoop,[carbon,compact?steel:carbon,paint(1.2),paint(.84)])
    }
    greenhouse(p,s,compact?compactGlass:touringGlass,shell,parts,compact)
    aeroMirror(p,s,compact?.892:1.003,compact?-.732:-.606)
    const door=(mat,offset,...points)=>p.quad(mat,...points.map(([z,y])=>{
      const [x]=interpolate(shell,z)
      return [s*(x+offset),y,z]
    }))
    for(const z of [-.79,.615])door(carbon,.009,[z,.22],[z+.008,.22],[z+.069,compact?.782:.877],[z+.06,compact?.782:.877])
    const waist=compact?.675:.771
    p.box(compact?silver:carbon,s*(compact?.952:.986),waist,.481,.025,.028,.175)
    p.box(carbon,s*.94,.151,0,.142,.077,1.953)
    p.box(compact?mint:steel,s*1.013,.16,0,.009,.021,1.889)
    if(compact){
      // A broken wave follows the rear hip. Four inlaid gills behind
      // the front wheel turn into a pin stripe on the sill.
      door(carbon,.015,[-.93,.19],[.794,.194],[.945,.58],[.492,.367])
      door(mint,.021,[-.89,.224],[.641,.252],[.966,.601],[.456,.321])
      door(rose,.024,[-.432,.377],[.25,.354],[.893,.605],[.237,.446])
      for(let j=0;j<4;j++){
        const z=-.87+j*.091
        door(black,.015,[z,.421],[z+.037,.44],[z+.119,.667],[z+.082,.673])
      }
      for(let j=0;j<4;j++){
        const z=-1.85+j*.126, [x,y]=interpolate(shell,z)
        p.box(carbon,s*x*.445,y+.008,z,.31,.033,.076)
        p.box(steel,s*x*.445,y+.021,z+.026,.31,.013,.024)
      }
    }else{
      // Deep recesses in a two-level power bulge, with an opening at
      // the front and a low valley down the centre of the bonnet.
      const scoop=[[-2.08,.007],[-1.93,.035],[-1.77,.122],[-1.51,.112],[-1.13,.065],[-.86,0]]
        .map(([z,r])=>{
          const h=interpolate(shell,z)[1],pt=(x,y)=>[s*x,h+y,z]
          return [pt(0,r*.44),pt(.102,r*.87),pt(.158,r),pt(.423,r),pt(.51,r*.54),pt(.62,-.019)]
        })
      p.sweep(scoop,[paint(.97),paint(.91),paint(1.07),paint(.96),paint(.83)])
      const entrance=scoop[2]
      p.quad(black,[s*.101,.908,-1.827],[s*.448,.908,-1.827],entrance[3],entrance[2])
      door(black,.009,[-.957,.39],[-.811,.384],[-.662,.62],[-.955,.655])
      for(let i=0;i<3;i++)p.box(steel,s*1.013,.454+i*.068,-.852,.02,.026,.153)
      door(steel,.017,[-.951,.279],[.932,.342],[.948,.383],[-.95,.324])
      for(const z of [.91,1.038,1.166,1.295,1.424]){
        const [h,w]=interpolate(touringGlass,z)
        p.box(carbon,s*w*.478,h+.007,z,.955*w,.036,.086)
      }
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
      const y=rear?(compact?.693:.843):compact?.577:.708
      if(compact){
        trimBar(black,2.233,[.23,y-.077],[.841,y-.12],[.878,y+.071],[.237,y+.066])
        if(rear){
          for(let j=0;j<3;j++){
            const cx=.473+.146*j
            lens(p,s*cx,y,[[.079,2.215],[.071,2.251],[.059,2.255],[.041,2.252],[0,2.254]],
              [steel,red,filament,red],16)
          }
          trimBar(red,2.242,[.15,y-.019],[.37,y-.052],[.428,y-.038],[.145,y+.024])
        }else{
          trimBar(lamp,2.244,[.358,y-.024],[.799,y-.032],[.85,y+.064],[.565,y+.018])
          trimBar(mint,2.25,[.378,y-.059],[.822,y-.056],[.833,y-.036],[.414,y-.04])
        }
      }else{
        p.box(black,s*.449,y,dir*2.205,.9,.222,.073)
        if(rear){
          // Slotted oblong light pipes and a double-depth reflector.
          const loop=[[.211,-.074],[.8,-.074],[.855,-.045],[.868,.024],[.82,.065],[.216,.066],[.172,.026],[.172,-.036],[.211,-.074]]
          const outline=loop.map(([x,t])=>[[s*x,y+t,2.258],[s*(.519+(x-.519)*.914),y+t*.58,2.261]])
          p.sweep(outline,[red])
          for(let i=0;i<6;i++)p.box(filament,s*(.314+i*.084),y,2.251,.063,.016,.009)
        }else{
          for(const d of [.49,.732])lens(p,s*d,y,[[.12,-2.208],[.106,-2.253],[.089,-2.267],[.071,-2.256],[0,-2.255]],
            [steel,lamp,silver,d>.6?lamp:black],22)
          p.box(amber,s*.863,y-.051,-2.254,.038,.045,.02)
        }
      }
      if(!rear){
        p.box(black,s*.306,.341,-2.222,.613,.188,.058)
        for(let i=0;i<4;i++)p.box(steel,s*.285,.281+.039*i,-2.255,.57,.011,.01)
        p.box(black,s*.746,.328,-2.218,.226,.139,.047)
        p.box(compact?mint:lamp,s*.748,.338,-2.248,.159,.024,.016)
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
    if(compact){
      // Twin swept pylons, a low bridge, two rising canards and a
      // full-span gull wing. Each section has its own chord and incidence.
      const rail=(x,y,z)=>[x*s,y,z]
      const foil=(stations,color,lip)=>{
        p.sweep(stations.map(([x,y,z,chord,rake])=>{
          const pt=(d,h)=>rail(x,y+h+d*rake,z+d*chord)
          return [pt(-.51,-.008),pt(-.45,.039),pt(-.12,.071),pt(.33,.041),pt(.5,.015),
            pt(.5,-.021),pt(.04,-.032),pt(-.44,-.029),pt(-.51,-.008)]
        }),[steel,color,color,carbon,lip,carbon,steel,carbon])
      }
      p.box(carbon,s*.611,.84,1.836,.213,.082,.496)
      const spar=x=>[rail(.525+x,.847,1.613),rail(.632+x,1.39,1.849),rail(.569+x,1.98,2.053),
        rail(.628+x,2.23,1.949),rail(.635+x,2.198,2.165),rail(.601+x,1.927,2.253),
        rail(.704+x,1.353,2.115),rail(.696+x,.852,2.028),rail(.525+x,.847,1.613)]
      p.sweep([spar(-.046),spar(.046)],[steel,steel,mint,paint(1.12),carbon,carbon,paint(1.02),carbon])
      for(const d of [-.046,.046]){
        const v=spar(d)
        for(let i=0;i<3;i++)p.quad(i===1?paint(.77):carbon,v[i],v[i+1],v[6-i],v[7-i])
      }
      pipe(p,silver,[rail(.445,.844,1.976),rail(.696,1.358,2.114),rail(.59,1.928,2.26)],.021,5)
      foil([[0,1.05,1.993,.296,.055],[.364,1.063,2.019,.38,.07],
        [.692,1.186,2.059,.43,.124],[.99,1.244,2.151,.227,.098]],paint(1.22),mint)
      foil([[.222,1.321,2.014,.114,.048],[.64,1.506,2.029,.464,.11],
        [.956,1.623,2.119,.303,.076],[1.142,1.793,2.171,.186,.085]],carbon,rose)
      foil([[.129,1.726,2.201,.092,.044],[.59,1.896,2.115,.342,.099],
        [.864,1.872,2.172,.237,.035],[.974,1.878,2.237,.153,.031]],paint(1.12),silver)
      foil([[0,2.108,2.047,.445,.062],[.361,2.119,2.099,.418,.061],
        [.603,2.224,2.062,.528,.135],[.902,2.328,2.12,.41,.122],
        [1.209,2.45,2.236,.298,.117]],paint(1.19),mint)
      const fin=x=>[rail(1.021+x,1.956,2.079),rail(1.148+x,2.48,2.021),
        rail(1.207+x,2.633,2.399),rail(1.097+x,2.073,2.333),rail(1.021+x,1.956,2.079)]
      p.sweep([fin(-.014),fin(.014)],[mint,steel,rose,black])
      for(const d of [-.014,.014])p.quad(carbon,...fin(d).slice(0,4))
      p.quad(rose,rail(1.183,2.504,2.234),rail(1.165,2.51,2.121),rail(1.1,2.118,2.168),rail(1.124,2.248,2.187))
    }else{
      const lip=[0,.692,.868,.947].map(t=>{
        const pt=(h,z)=>[s*t,h-.041*t*t,z-.09*t*t]
        return [pt(.962,1.924),pt(1.085,2.172),pt(1.056,2.231),pt(.945,2.152)]
      })
      p.sweep(lip,[carbon,steel,black])
      p.box(red,s*.141,1.026,2.201,.282,.021,.012)
    }
    p.endWing()
  }
  p.box(black,0,.141,0,1.5,.065,4.23)
  badge(p,compact?.565:.676,2.238)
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
  const chrome=trim(0xb9c6d9,.62)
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
    for(let j=0;j<3;j++)p.box(chrome,s*(.725+j*.068),.336,.099,.016,.009,1.33)
    const flame=(m,offset,points)=>p.quad(m,...points.map(([z,y])=>{
      const [x]=interpolate(body,z)
      return [s*(x+offset),y,z]
    }))
    for(let j=0;j<3;j++){
      const y=.45+.132*j,z=.63-j*.104
      flame(orange,.013,[[-.415,y-.067],[.084,y-.009],[z,y+.121],[-.105,y+.062]])
      flame(brass,.021,[[-.41,y-.038],[.011,y+.011],[z-.116,y+.09],[-.154,y+.049]])
    }
    // Chassis rails, front shocks, radius arms and exposed V8 block.
    pipe(p,steel,[[s*.357,.351,-2.163],[s*.423,.352,-1.65],[s*.503,.331,-.508]],.066)
    pipe(p,chrome,[[s*.668,.309,-1.401],[s*.633,.257,-1.11],[s*.642,.303,-.247]],.021)
    pipe(p,brass,[[s*.641,.329,-1.368],[s*.417,.68,-1.365]],.036)
    const block=[-1.744,-1.673,-.742,-.573].map(z=>{
      const pt=(x,y)=>[s*x,y,z]
      return [pt(0,.416),pt(.23,.425),pt(.433,.793),pt(.409,.923),pt(.192,.953),pt(0,.678)]
    })
    p.sweep(block,[steel,orange,steel,chrome,steel])
    p.box(carbon,s*.32,.96,-1.185,.27,.078,1.032)
    for(let j=0;j<4;j++){
      const z=-1.582+j*.246
      p.box(brass,s*.32,1.004,z,.19,.014,.032)
      pipe(p,chrome,[[s*.324,.725,z],[s*.472,.704,z],[s*.547,.63,z+.035],
        [s*.57,.394,z+.183],[s*.587,.294,z+.303],[s*.619,.225,z+.55]],.044)
    }
    pipe(p,silver,[[s*.583,.205,-1.038],[s*.637,.207,-.528],[s*.717,.214,.357],
      [s*.704,.214,.937],[s*.684,.21,1.909],[s*.69,.211,2.234]],.072,12)
    lens(p,s*.69,.211,[[.089,2.17],[.099,2.281],[.073,2.294],[.069,2.279],[0,2.266]],
      [steel,chrome,carbon,black],18)
    // Tall tapered grille with a chrome surround and independent lamp pods.
    const nose=[[-2.2,.271,.893],[-2.143,.32,.955],[-2,.354,.926],[-1.761,.347,.814]]
      .map(([z,x,h])=>[[0,h,z],[s*x*.84,h-.014,z],[s*x,h-.071,z],[s*x*.87,.34,z],[0,.301,z]])
    p.sweep(nose,[paint(.94),brass,paint(.89),steel])
    p.quad(black,[0,.309,-2.201],[s*.261,.322,-2.201],[s*.285,.861,-2.201],[0,.885,-2.201])
    for(let i=0;i<7;i++)p.box(i===6?brass:chrome,s*(.017+i*.038),.605,-2.207,.011,.543-.004*i,.016)
    pipe(p,silver,[[s*.3,.409,-1.987],[s*.532,.526,-2.018],[s*.531,.627,-2.05]],.026)
    lens(p,s*.533,.68,[[0,-1.892],[.105,-1.974],[.144,-2.087],[.134,-2.115],[.114,-2.129],[0,-2.163]],
      [steel,paint(.97),chrome,brass,lamp],18)
    // Lamp brackets run back from the shoulders of the flared rear fenders.
    pipe(p,chrome,[[s*.61,.554,1.795],[s*.824,.62,1.928],[s*.849,.592,2.189]],.038)
    lens(p,s*.849,.594,[[0,2.013],[.111,2.124],[.114,2.229],[.092,2.254],[.072,2.265],[0,2.271]],
      [steel,paint(.84),silver,red,filament],20)
    p.box(chrome,s*.455,.318,2.182,.923,.063,.071)
    p.box(orange,s*.45,.543,2.193,.012,.204,.014)
    p.box(brass,s*.45,.641,2.157,.054,.066,.089)
    p.box(steel,s*.281,1.171,-1.162,.017,.041,.533)
    lens(p,s*.108,1.157,[[.112,-1.398],[.098,-1.463],[0,-1.462]],[ivory,black],16)
  }
  pipe(p,silver,[[0,.99,-.42],[0,1.357,-.144]],.013)
  p.box(carbon,0,.865,-1.176,.358,.445,.941)
  for(let i=0;i<5;i++)p.box(silver,0,.89+i*.039,-1.155,.42,.019,.841)
  p.box(orange,0,1.139,-1.139,.466,.229,.583)
  p.box(chrome,0,1.258,-1.146,.453,.024,.597)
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
    p.sweep(skin,[paint(1.02),paint(.9),paint(1.09),paint(.91),paint(.86),paint(.77),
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
    for(let j=0;j<4;j++){
      const z=-1.639+j*.112,y=interpolate(shape,z)[1]
      p.box(carbon,s*.592,y+.007,z,.196,.035,.068)
      p.box(silver,s*.591,y+.022,z+.027,.197,.012,.011)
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
        bar(navy,2.235,[.284,.701],[.868,.614],[.896,.791],[.341,.803])
        bar(red,2.241,[.35,.719],[.854,.68],[.879,.774],[.324,.781])
        bar(filament,2.246,[.382,.752],[.85,.739],[.862,.764],[.347,.772])
        for(let i=0;i<3;i++){
          const x=.492+i*.125
          bar(red,2.249,[x,.66],[x+.094,.644],[x+.117,.719],[x+.044,.724])
        }
        bar(lamp,2.25,[.366,.678],[.472,.656],[.483,.69],[.361,.709])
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
    p.box(blue,s*1.058,1.335,2.033,.036,.192,.434)
    p.box(azure,s*1.058,1.43,2.032,.04,.016,.424)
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
  else coupe(p,parts,name==='Skyfin')
  return p.geometry()
}
