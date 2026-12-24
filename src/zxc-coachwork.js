// E46 touring body for ZXC mobile. Stations share the production wheelbase;
// all the formed panels, cockpit and optics bake into the stock body draw.
import {gtrSkin,gtrEnd,gtrBlue} from './zxc-livery.js'
import rearMesh from './zxc-e46-rear.json' with {type:'json'}
import {stampHalfMesh} from './coachwork-stampings.js'

const sides=[-1,1]
const tailJoint=1.782
const rearFinish=(paint,trim,carbon)=>[paint(1.05),paint(.79),gtrBlue,trim(0x092657,.28),gtrBlue,
  trim(0x183861,.23),trim(0x12161c,.09),trim(0x861322,2),trim(0xbb1425,2),trim(0xb2b9bc,.34),
  trim(0x70121f,.31),trim(0xbbc3c2,.41),carbon]
// z, outer width, bonnet/deck height. The long bonnet breaks into a short,
// upright cabin; the flares pinch back to a narrow waisted door.
const body=[[-2.18,.991,.728],[-2.126,1.016,.751],[-2.038,1.045,.775],[-1.918,1.066,.802],
  [-1.787,1.083,.822],[-1.611,1.092,.838],[-1.406,1.094,.849],[-1.225,1.087,.855],
  [-1.06,1.035,.856],[-.875,.984,.856],[-.70,.954,.853],[-.35,.942,.852],[.37,.949,.857],
  [.68,.983,.869],[.91,1.047,.894],[1.19,1.116,.919],[1.45,1.124,.935],[1.70,1.092,.927],[tailJoint,1.081,.924],
  [1.94,1.032,.918],[2.12,1.004,.910],[2.20,.996,.90]]
// Non-overshooting cubic sections. The tangent at each measured station
// is continuous; unlike unconstrained splines this cannot bow outward
// into the wheel opening, exceed an extremum or miss the stamped weld.
function rounded(table,z){
  const count=table.length
  let i=0
  while(i<count-2&&z>table[i+1][0])i++
  if(z<=table[0][0])return table[0].slice(1)
  if(z>=table[count-1][0])return table[count-1].slice(1)
  const a=table[i],b=table[i+1],step=b[0]-a[0],t=(z-a[0])/step,t2=t*t,t3=t2*t
  return a.slice(1).map((y,j)=>{
    const col=j+1,delta=(k)=>(table[k+1][col]-table[k][col])/(table[k+1][0]-table[k][0])
    const tangent=k=>{
      if(k===0)return delta(0)
      if(k===count-1)return delta(count-2)
      const u=delta(k-1),v=delta(k)
      return u*v>0?2*u*v/(u+v):0
    }
    return y*(2*t3-3*t2+1)+b[col]*(3*t2-2*t3)+step*(tangent(i)*(t3-2*t2+t)+tangent(i+1)*(t3-t2))
  })
}
const bodyAt=z=>rounded(body,z)
const frontGlass=-.81,rearGlass=1.72
// Central roof stations measured independently from the real E46 race
// side elevation. The rounded crown is long and gently falls over the
// rear axle into a low continuous backlight; no upright fastback wall.
const cab=[[frontGlass,.856,.847],[-.70,.933,.814],[-.52,1.048,.773],[-.32,1.159,.735],
  [-.10,1.215,.71],[.14,1.247,.702],[.39,1.263,.70],[.59,1.266,.704],[.79,1.253,.717],
  [.97,1.22,.735],[1.12,1.17,.758],[1.30,1.097,.78],[1.43,1.034,.803],[1.58,.963,.826],
  [1.66,.936,.842],[rearGlass,.925,.847]]
const samples=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
// An oval leading edge, not a flat screen with two bevels. Fade the sweep
// linearly until the last 7cm, then meet the untouched wheel opening tangent.
// Even the outermost stations advance in Z (max sweep .310m / .365m).
const noseArc=x=>{const t=Math.min(1,Math.abs(x)/.991),u=t*t;return u*(.123+u*(.065+.044*u*u))}
const bent=(z,x)=>{
  const d=Math.max(0,-1.78-z),blend=(d<.07?d*d/.14:d-.035)/.365
  return z+noseArc(x)*blend
}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const modFront=(x,y)=>y-.045*smooth((y-.50)/.29)+.013*(x/.947)**3*(1-smooth((y-.205)/.35))
// Width and lift of the *volume* over the wheel. The face of the guard
// rolls over the crown towards the wheel; both shoulders die into the hood.
const crown=z=>Math.exp(-((z+1.405)**2)/.115)
const shapeFront=z=>smooth((-.943-z)/.18)
const frontFace=x=>bent(-2.18,x)

// The upper sheet is genuinely curved, but the cowl, sill and deck
// meet at one exact curve. Screens and opaque surroundings both use these
// same station functions (and the same subdivision at their shared edge).
const qRows=[0,.28,.44/.847,.694/.847,.925,.962,1]
const frontPane=[frontGlass+.024,-.298],backPane=[.786,rearGlass-.023]
const zsIn=(a,b)=>[a,...roofCuts.filter(z=>z>a&&z<b),b]
const headlampOutline=[[.365,.734],[.388,.745],[.458,.749],[.603,.750],[.741,.746],
  [.801,.735],[.835,.715],[.855,.683],[.854,.644],[.834,.614],
  [.807,.599],[.742,.596],[.709,.581],[.672,.575],[.625,.584],
  [.603,.598],[.577,.605],[.55,.598],[.516,.580],[.478,.575],
  [.428,.584],[.399,.599],[.379,.618],[.368,.65],[.361,.696]]
const nosePoint=(s,x,y,d)=>[s*(x-.039*(x/.991)**4*(1-smooth((y-.14)/.49))),modFront(x,y),frontFace(x)-d]
// A single clear lamp cover conforms to both bowls and the corner lens.
// Cross-sections are traced through its actual closed outline, rather
// than drawing a rectangular transparent card over the entire headlight.
function lampCover(s){
  const outer=headlampOutline.map(([x,y])=>[.604+.976*(x-.604),.663+.94*(y-.663)])
  const stations=[...new Set(outer.map(p=>p[0]))].sort((a,b)=>a-b)
  return stations.map((x,i)=>{
    const xx=i===0?x+1e-5:i===stations.length-1?x-1e-5:x
    const hits=[]
    for(let j=0;j<outer.length;j++){
      const [a,y]=outer[j],[b,v]=outer[(j+1)%outer.length]
      if(xx>=Math.min(a,b)&&xx<Math.max(a,b))hits.push(y+(v-y)*(xx-a)/(b-a))
    }
    const low=Math.min(...hits),high=Math.max(...hits)
    return samples(0,1,6).map(t=>nosePoint(s,x,low+(high-low)*t,
      .027+.009*Math.sin(Math.PI*t)*Math.sin(Math.PI*i/(stations.length-1))))
  })
}
function deckY(z,x){
  const [w,y]=bodyAt(z),f=shapeFront(z),b=crown(z)*f
  const rows=[[0,y+.016*b],[.44,y+.006-.027*f],[.694,y-.013-.025*f+.017*b],[w-.064-.056*b,y-.009+.018*f+.046*b],
    [w-.015-.036*b,y-.067+.008*f+.064*b]]
  x=Math.abs(x)
  const form=rounded(rows,x)[0],weld=smooth((z-(tailJoint-.055))/.055)
  let plane=rows.at(-1)[1]
  for(let i=1;i<rows.length;i++){
    const [u,h]=rows[i-1],[v,k]=rows[i]
    if(x<=v){plane=h+(k-h)*clamp((x-u)/(v-u));break}
  }
  return form+(plane-form)*weld
}
function cabTop(z,q){
  const [h,w]=rounded(cab,z),x=q*w
  // Convex laminated glass on both axes. Windshield corners turn back,
  // rear corners turn forward; both sweeps vanish at the sill/deck join.
  const forward=smooth((-.24-z)/.51)*smooth((z-frontGlass)/.15)
  const aft=smooth((z-.83)/.78)*smooth((rearGlass-z)/.15)
  const dz=(.085*forward-.105*aft)*q*q
  const lift=(h-deckY(z,0))*Math.min(1,(z-frontGlass)/.065,(rearGlass-z)/.065)
  return [x,deckY(z+dz,x)+Math.max(0,lift)*(1-.123*q*q),z+dz]
}
function sideAt(s,z,v){
  const top=cabTop(z,s),base=[s*.847,deckY(z,.847),z]
  const bow=s*.021*Math.sin(Math.PI*v)*smooth((z-frontGlass)/.13)*smooth((rearGlass-z)/.15)
  return [top[0]+(base[0]-top[0])*v+bow,top[1]+(base[1]-top[1])*v,top[2]+(base[2]-top[2])*v]
}
// Edges traced in side elevation; the rear aperture has the real
// Hofmeister return, not a triangle sliced off a pitched windshield.
// Each list spans top rail to sill in the surface's normalized height.
const doorEdge=[ [0,-.28],[.15,-.41],[.38,-.55],[.64,-.665],[.84,-.728],[1,-.745] ]
const quarterEdge=[ [0,.874],[.15,1.079],[.34,1.215],[.52,1.304],[.69,1.349],[.80,1.344],[.91,1.312],[1,1.249] ]
const sideV=[0,.075,.15,.25,.34,.52,.69,.80,.91,.945,1]
const frontEdge=v=>rounded(doorEdge,v)[0]
const rearEdge=v=>rounded(quarterEdge,v)[0]
const bFront=v=>.514+.040*v,bBack=v=>bFront(v)+.064
const roofCuts=[...new Set([...cab.map(c=>c[0]),...frontPane,...backPane,
  ...samples(frontGlass,rearGlass,21),frontEdge(0),frontEdge(0)+.018,bFront(0),bBack(0),rearEdge(0)-.018,rearEdge(0)])].sort((a,b)=>a-b)
function sideGrid(s,left,right,vs){
  const a=left(0),b=right(0),stations=zsIn(a,b).map(z=>(z-a)/(b-a))
  return vs.map(v=>stations.map(t=>sideAt(s,left(v)+(right(v)-left(v))*t,v)))
}
const paneV=sideV.filter(v=>v>=.075&&v<=.945)
const innerQ=qRows.filter(q=>q<=.925)
function screenGrid(s,a,b,qs){return zsIn(a,b).map(z=>qs.map(q=>cabTop(z,q*s)))}
export function zxcPanes(add){
  for(const [a,b] of [frontPane,backPane]){
    const across=[...innerQ.slice(1).reverse().map(q=>-q),...innerQ]
    add(screenGrid(1,a,b,across),[0,1,0])
  }
  for(const s of sides){
    add(sideGrid(s,v=>frontEdge(v)+.018,bFront,paneV),[s,0,0])
    add(sideGrid(s,bBack,v=>rearEdge(v)-.018,paneV),[s,0,0])
    add(lampCover(s),[0,0,-1],2)
  }
}

// A rail which is straight to within 1.5 mm doesn't need all the
// stations of the adjoining curved flare. Preserve endpoints (welds).
function thin(rows,first,last,error=.0015){
  const clips=rows.map(r=>r.slice(first,last+1)),keep=new Set([0,rows.length-1])
  function scan(a,b){
    const from=clips[a],to=clips[b]
    let worst=error,at=-1
    for(let i=a+1;i<b;i++){
      const dz=to[0][2]-from[0][2],f=dz?(clips[i][0][2]-from[0][2])/dz:0
      for(let j=0;j<from.length;j++)for(let k=0;k<3;k++){
        const d=Math.abs(clips[i][j][k]-from[j][k]-(to[j][k]-from[j][k])*f)
        if(d>worst){worst=d;at=i}
      }
    }
    if(at>=0){keep.add(at);scan(a,at);scan(at,b)}
  }
  scan(0,rows.length-1)
  return clips.filter((_,i)=>keep.has(i))
}

function cockpit(p,m,{pipe}){
  const {paint,carbon,black,trim}=m, tube=trim(0xd8d5ca,.19),seat=trim(0x161a20,.06),rubberSeal=trim(0x272b2f,.11)
  const cage=(path,r,n)=>pipe(p,tube,path,r,n)
  for(const s of sides){
    // Roof panel and two painted headers, then the narrow painted/black
    // side seals following the exact curved glass. All one body draw.
    for(const [a,b] of [[frontGlass,frontPane[0]],[frontPane[1],backPane[0]],[backPane[1],rearGlass]]){
      const rows=screenGrid(s,a,b,qRows)
      p.sweep(rows,qRows.slice(1).map(()=>paint(1.03)))
    }
    for(const [a,b] of [frontPane,backPane])
      p.sweep(screenGrid(s,a,b,[.925,.946,.975,1]),[rubberSeal,paint(.93),paint(.93)])
    // True side surfaces are bounded, curved patches. Split only on
    // the A/B/C posts. At shared boundaries reuse the window tessellation.
    const edgeZ=()=>frontGlass,endZ=()=>rearGlass
    const aClose=v=>frontEdge(v)+.018,cClose=v=>rearEdge(v)-.018
    const solid=(a,b,vs,mat)=>{
      const rows=sideGrid(s,a,b,vs)
      p.sweep(rows,Array(rows[0].length-1).fill(mat))
    }
    solid(edgeZ,frontEdge,sideV,paint(1))
    solid(frontEdge,aClose,sideV,rubberSeal)
    solid(bFront,bBack,sideV,rubberSeal)
    solid(cClose,rearEdge,sideV,rubberSeal)
    solid(rearEdge,endZ,sideV,paint(.98))
    for(const [a,b] of [[aClose,bFront],[bBack,cClose]]){
      solid(a,b,sideV.filter(v=>v<=.075),paint(.97))
      solid(a,b,sideV.filter(v=>v>=.945),rubberSeal)
    }
    p.sweep(zsIn(frontGlass,rearGlass).map(z=>{
      const k=smooth((z-frontGlass)/.05)*smooth((rearGlass-z)/.05)
      return [[s*.847,deckY(z,.847)+.004*k,z],[s*(.847+.022*k),deckY(z,.847+.022*k)+.002*k,z]]
    }),[rubberSeal])
    // A dark inner door card folds down to the interior floor. The narrow
    // upper return hides the gap between the window sill and the outer skin.
    p.sweep([frontGlass,-.70,.55,1.43,rearGlass].map(z=>{
      const h=bodyAt(z)[1]-.02
      return [[s*.861,h,z],[s*.826,h-.011,z],[s*.797,h-.073,z],[s*.79,.519,z]]
    }),[rubberSeal,seat,black])
    // Roll hoop, front leg and rear cross-brace. Keep them inboard, not
    // white marks projected onto the windows. The cabin floor hides the road.
    cage([[s*.762,.48,.54],[s*.752,.91,.54],[s*.639,1.169,.54],[s*.578,1.204,.54],[0,1.215,.54]],.023,6)
    cage([[s*.595,1.197,.54],[s*.624,1.14,-.16],[s*.708,1.027,-.43],[s*.766,.889,-.665],[s*.782,.515,-.565]],.018,6)
    cage([[s*.75,.67,1.316],[s*.715,.861,1.14],[s*.61,1.18,.54]],.020,5)
    cage([[s*.64,.829,1.40],[-s*.59,1.188,.66]],.021,5)
    const chair=[[-.04,.42,.18],[.24,.459,.203],[.337,.792,.19],[.425,.963,.115],[.451,1.038,.106]].map(([z,y,w])=>{
      const x=.39*s;return [[x-w,y,z],[x-w*.72,y+.025,z-.042],[x+w*.72,y+.025,z-.042],[x+w,y,z]]
    })
    p.sweep(chair,[carbon,seat,carbon]);p.sweep(chair.map(r=>[r[0],r[3]]),[black])
  }
  p.box(black,0,.49,.165,1.69,.035,2.29) // front stops aft of the front wheel travel
  p.box(seat,0,.754,-.539,1.54,.127,.398)
  p.box(carbon,0,.844,1.335,1.54,.045,.36)
}

// Closed perimeter, with the carrier buried in the fascia and a genuinely
// inset floor. The front cap is behind the pockets, never in front of them.
function pocket(p,path,center,section,finishes,cap,point){
  const rings=section.map(([rx,ry,z])=>path.map(([x,y])=>point(center[0]+(x-center[0])*rx,center[1]+(y-center[1])*ry,z)))
  const rows=[...path,path[0]].map((_,i)=>rings.map(r=>r[i%path.length]))
  p.sweep(rows,finishes)
  const inner=rings.at(-1),c=point(...center,section.at(-1)[2]);
  // Triangle fan with one vertex per rim corner (no degenerate quads).
  const start=p.count;p.strip(cap,inner.length+1)
  const nz=point(center[0],center[1],1)[2]>c[2]?1:-1
  p.vertex(...c,0,0,nz)
  for(const [x,y,z] of inner)p.vertex(x,y,z,0,0,nz)
  for(let i=0;i<inner.length;i++)p.triangle(start,start+1+i,start+1+(i+1)%inner.length)
}

export function zxcMobile(p,m,helpers){
  const {interpolate,pipe}=helpers
  const {paint,carbon,black,steel,silver,trim,plate,aeroMirror}=m
  const rubber=trim(0x191c24,.13),metal=trim(0x9cabb2,.55),clear=trim(0xd6e0df,.38),rim=trim(0x566169,.45)
  const bodyZ=[...new Set([...body.map(r=>r[0]),...samples(-2.18,tailJoint,21)])].sort((a,b)=>a-b)
  const cuts=bodyZ.slice();for(const hub of [-1.38,1.38]){
    const count=hub<0?18:14
    for(let i=0;i<=count;i++)cuts.push(hub-.393*Math.cos(i*Math.PI/count))
    cuts.push(hub-.402,hub+.402)
  }
  cuts.push(-1.782,tailJoint);cuts.sort((a,b)=>a-b)
  for(const s of sides){
    const makeRow=z=>{
      const [x,y]=bodyAt(z),a=Math.abs(Math.abs(z)-1.38)
      const arch=a<=.39301?.344+Math.sqrt(Math.max(0,.393**2-a*a)):.165
      const point=(w,h)=>[s*w,h,bent(z,w)]
      const f=shapeFront(z),b=crown(z)*f
      // Front tyre sweeps inward at steering lock. Taper the tub back to
      // the stock floor as soon as the tyre travel envelope ends.
      const tub=.104*smooth((.52-Math.abs(z+1.38))/.12)
      // The well rises inboard behind the fixed lip, leaving jounce room
      // without changing the visible cut or poking through the bonnet.
      const tubRoof=Math.min(.18,Math.max(0,y-.06-arch))*smooth((.402-Math.abs(z+1.38))/.07)
      const lip=a<=.39301?.023*Math.sqrt(Math.max(0,1-(a/.393)**2))+.008:0
      return [point(0,y+.016*b),point(.44,y+.006-.027*f),point(.694,y-.013-.025*f+.017*b),
        point(x-.064-.056*b,y-.009+.018*f+.046*b),point(x-.015-.036*b,y-.067+.008*f+.064*b),
        point(x-.008+.004*b,Math.max(arch+.069,y-.129)+.037*b),point(x-.019+.022*b+.72*lip,Math.max(arch+.048,.577)),
        point(x-.008+lip,arch+.024),point(x-.021+lip*.48,arch),point(.721-tub,arch+tubRoof),point(.715-tub,.14)]
    }
    const skin=cuts.map(makeRow),backGlass=rearGlass
    const outer=[...bodyZ.filter(z=>z<tailJoint),frontGlass,backGlass,tailJoint]
      .sort((a,b)=>a-b).map(z=>{
        const row=makeRow(z),a=row[2],b=row[3]
        const w=smooth(Math.min(1,Math.max(0,(z-frontGlass+.10)/.10),Math.max(0,(backGlass+.06-z)/.06)))
        const t=Math.max(0,Math.min(1,(.847-Math.abs(a[0]))/(Math.abs(b[0])-Math.abs(a[0]))))*w
        const x=Math.abs(a[0]+(b[0]-a[0])*t)
        row[2]=[s*x,deckY(z,x),bent(z,x)];return row
      })
    // The paint is cut into the underlying panel. Do not feed wheel-arch
    // stations through the angular bonnet artwork, or draw a false deck
    // across the open cockpit: only the lower fenders follow the tyre cut.
    const deckRow=row=>{
      const z=row[0][2],width=Math.abs(row[2][0])
      return qRows.map(q=>{
        const w=q*width
        return [s*w,deckY(z,w),bent(z,w)]
      })
    }
    const shoulderRow=row=>{
      const z=row[0][2],width=(Math.abs(row[2][0])+Math.abs(row[3][0]))*.5
      const w2=(Math.abs(row[3][0])+Math.abs(row[4][0]))*.5
      return [row[2],[s*width,deckY(z,width),bent(z,width)],row[3],[s*w2,deckY(z,w2),bent(z,w2)],row[4]]
    }
    // The tesselated transverse curvature is continuous through the
    // pressed fenders and rolled shoulder, not a few planar bonnet faces.
    for(const rows of [outer.filter(r=>r[0][2]<=frontGlass),outer.filter(r=>r[0][2]>=backGlass)])
      gtrSkin(p,s,rows.map(deckRow),qRows.slice(1).map(()=>paint(1.04)),qRows.length-1)
    gtrSkin(p,s,outer.map(shoulderRow),[paint(.96),paint(.96),paint(.98),paint(.98)],2)
    const bumperJoint=-1.782 // lower front skin is supplied by the wraparound valance
    const flankRows=skin.filter(row=>row[0][2]>=bumperJoint-1e-6&&row[0][2]<=tailJoint+1e-6)
    gtrSkin(p,s,thin(flankRows,4,10,.0015),[paint(.86),paint(.78),paint(.92),paint(.64),black,carbon],0)
    // Recessed horizontal fender grille, side rubbing strip, door shut and
    // side skirt with the real pair of right-hand side-exit exhausts.
    const side=(z,y,d=0)=>[s*(bodyAt(z)[0]+d),y,z]
    // Register the rubbing strip, door shuts, handle and refuelling parts
    // to the actual tapered face rather than hanging them off a bounding box.
    const flank=(z,y,d=0)=>{
      const r=makeRow(z)
      for(let j=3;j<8;j++){
        const a=r[j],b=r[j+1]
        if(y>=b[1]&&y<=a[1]){
          const t=(a[1]-y)/Math.max(.00001,a[1]-b[1])
          return [a[0]+(b[0]-a[0])*t+s*d,y,z]
        }
      }
      return side(z,y,d-.015)
    }
    const brushed=trim(0xa6aeb2,.28)
    // Slender E46 gill: blades are part of the one slotted casting.
    const gill=[[-.956,.57],[-.929,1],[-.68,1],[-.632,.62]].map(([z,k])=>{
      const mid=.688-.017*(z+.95)
      return [[-.038,0],[-.031,.006],[-.019,.011],[-.010,.003],
        [.002,.011],[.011,.003],[.024,.011],[.034,.005],[.038,0]]
        .map(([h,d])=>flank(z,mid+h*k,.003+d))
    })
    p.sweep(gill,[rubber,brushed,black,brushed,black,brushed,black,rubber])
    // Rounded rocker runs up into the rear arch. Keep the two separate
    // right-side pipe lips outside the radius, including with a fitted kit.
    const sill=[[-.989,1.008,.18],[-.904,1.018,.177],[-.47,1.008,.165],[.31,1.004,.166],
      [.36,1.004,.166],[.48,1.012,.169],[.70,1.031,.179],[.77,1.04,.186],[.90,1.067,.206],[.987,1.081,.218]].map(([z,width,y])=>{
      const pad=smooth((z-.30)/.18)*smooth((.86-z)/.15)
      const x=width-(s>0?.079*pad:0) // pressed landing behind the two open pipes
      return [[s*(x-.063),y+.104,z],
        [s*(x-.012),y+.079,z],[s*(x+.011),y+.048,z],[s*(x+.019),y+.013,z],
        [s*(x+.014),.131,z],[s*(x-.045),.127,z]]})
    gtrSkin(p,s,sill,[paint(.81),paint(1.02),paint(.93),paint(.79),carbon],0)
    // Continuous, shallow door gutter. Its back edge actually meets the B
    // pillar, while its nose turns inboard at the foot of the A pillar.
    const shut=trim(0x363b43,.1)
    const door=[[-.718,.843],[-.66,.76],[-.612,.43],[-.589,.302],[-.563,.28],
      [.394,.28],[.447,.305],[.517,.47],[.568,.76],[.55,.816],[.535,.849]]
    p.sweep(door.map(([z,y],i)=>{
      const [u,v]=door[Math.min(i+1,door.length-1)],[a,b]=door[Math.max(0,i-1)],n=Math.hypot(u-a,v-b)
      return [-.0028,.0028].map(t=>flank(z+(v-b)*t/n,y-(u-a)*t/n,.003))
    }),[shut])
    // The thin bodyside molding dies into the quarter rather than forming
    // a raised rectangle across the door. Its colour follows the livery.
    gtrSkin(p,s,[-.93,-.62,.26,.45,.69,.906].map(z=>{
      const y=.554+.012*z
      return [flank(z,y-.013,.003),flank(z,y+.001,.016),flank(z,y+.015,.002)]
    }),[paint(.8),paint(1.03)],0)
    // Paired moulded pull: dark scallop with a silver bridge above the
    // finger space. Ends rejoin the sheet rather than a floating chrome box.
    const pull=[[.326,.18],[.339,.73],[.362,1],[.45,1],[.477,.72],[.487,.16]]
    p.sweep(pull.map(([z,k])=>[flank(z,.773-.023*k,.004),flank(z,.773-.013*k,.005),
      flank(z,.773+.005*k,.007),flank(z,.773+.017*k,.015)]),[shut,rubber,paint(.80)])
    p.sweep(pull.map(([z,k])=>[flank(z,.7734+.002*k,.008),flank(z,.7734+.008*k,.027*k+.006),
      flank(z,.7734+.017*k,.021*k+.006)]),[steel,paint(1.06)])
    // Two capped quick-fill sockets in one black mounting plate. The
    // stamping aft of the 1.782 m seam is mirrored, but the fitting isn't.
    // These few section widths follow that Blender shoulder at 78/83/88cm.
    if(s>0){
      const section=[[1.84,1.067,1.065,1.042],[1.90,1.061,1.058,1.035],[1.96,1.05,1.048,1.022],
        [2.02,1.035,1.033,.997],[2.05,1.027,1.024,.976],[2.08,1.016,1.012,.956]]
      const port=(z,y,d)=>{
        const [low,mid,high]=interpolate(section,z)
        return [(y>.83?mid+(y-.83)*(high-mid)/.05:low+(y-.78)*(mid-low)/.05)+d,y,z]
      }
      const top=.825
      p.sweep([[1.843,.45],[1.861,.92],[1.898,1],[2.018,1],[2.052,.94],[2.069,.55]].map(([z,r])=>
        [port(z,top-.052*r,.009),port(z,top,.009),port(z,top+.052*r,.009)]),[rubber,rubber])
      for(const z of [1.905,2.011]){
        const cup=Array.from({length:11},(_,i)=>{
          const a=i*Math.PI/5,cs=Math.cos(a),sn=Math.sin(a)
          return [[.049,.012],[.047,.022],[.036,.025],[0,.016]]
            .map(([r,d])=>port(z+r*cs,top+.86*r*sn,d))
        })
        p.sweep(cup,[shut,rim,black])
        p.quad(rubber,...[[-.023,-.010],[-.023,-.004],[.023,.012],[.023,.006]]
          .map(([dz,dy])=>port(z+dz,top+dy,.023)))
      }
    }
    // The mirrors need a real foot at the A pillar, not a cap hovering
    // next to the window. Both returns are visible around the inset glass.
    const strut=(z,h)=>[[s*.852,.868,z],[s*.866,.888,z-.019],
      [s*.928,.924,z+h],[s*.925,.909,z+h+.014]]
    p.quad(rubber,...strut(-.505,.066));p.quad(steel,...strut(-.552,.093))
    aeroMirror(p,s,.92,-.436)
    if(s>0){
      const tinted=trim(0x958374,.31),burnished=trim(0x6a625d,.29)
      const ends=[.53,.688],radius=.051
      const zs=[.405,.421,.797,.813,...ends.flatMap(z=>Array.from({length:15},(_,i)=>z-radius*Math.cos(i*Math.PI/14)))].sort((a,b)=>a-b)
      const skin=zs.map(z=>{
        const cut=Math.min(...ends.map(c=>Math.abs(z-c))),hole=Math.sqrt(Math.max(0,radius*radius-cut*cut))
        const edge=(z===zs[0]||z===zs.at(-1))?.013:0
        return [[.978,.169+edge,z],[.978,.237-hole,z],[.978,.237+hole,z],[.978,.304-edge,z]]
      })
      // Do not fill the mouths; the two upper and lower heat-warped
      // portions take the exact pipe cutout edges as their inner rails.
      p.sweep(skin,[burnished,null,tinted])
      for(const z of [.429,.789])for(const y of [.188,.283]){
        const a=p.count;p.strip(rim,9);p.vertex(.981,y,z,1,0,0)
        for(let i=0;i<8;i++){const t=i*Math.PI/4;p.vertex(.981,y+.005*Math.cos(t),z+.005*Math.sin(t),1,0,0)}
        for(let i=0;i<8;i++)p.triangle(a,a+1+i,a+1+(i+1)%8)
      }
    }
    if(s>0)for(const z of [.53,.688]){
      // Obliquely cut tube, its lip and real dark bore facing outboard.
      const rows=Array.from({length:13},(_,i)=>{
        const a=i*Math.PI/6,dy=Math.cos(a),dz=Math.sin(a)
        return [[.967,.054],[1.009,.055],[1.014,.045],[.987,.039],[.986,0]]
          .map(([x,r])=>[x+r*dz*.10,.237+r*dy,z+r*dz])
      });p.sweep(rows,[rim,metal,steel,black])
    }
    {
      const dir=-1,[w]=bodyAt(-2.18)
      const face=(x,y,d)=>nosePoint(s,x,y,d)
      const roofline=[...deckRow(outer[0]),...shoulderRow(outer[0]).slice(1),skin[0][5]].map(([x,y])=>[Math.abs(x),y])
      const xs=[...new Set([...roofline.map(r=>r[0]),.22,.58,.79,.855])].sort((a,b)=>a-b)
      const bands=xs.map(x=>{
        const y=x<=Math.abs(skin[0][4][0])?deckY(-2.18,x):interpolate(roofline,x)[0],k=1-.86*(x/w)**8
        const pt=(v,d)=>face(x,v,k*d)
        const b=[[s*x,y,frontFace(x)],pt(.748-.054*(x/w)**6,-.035),pt(.574,-.043),pt(.549,.014),pt(.528,.078),
          pt(.477,.081),pt(.453,.064),pt(.205,.099),pt(.173,.109),pt(.143,.118),pt(.126,-.081)]
        b[1][1]=Math.min(b[0][1]-.012,b[1][1])
        return b
      })
      const mats=[paint(.99),paint(.94),paint(.97),paint(1.07),paint(.84),
        paint(1.03),null,paint(1.04),paint(.85),carbon]
      gtrEnd(p,s,dir,bands,mats)
      const flank=bands.at(-1),edge=xs.at(-1)
      // The narrow front opening and its lower lip meet the front of the
      // wheel arch in two continuous stamped bands. Replace (don't cover)
      // the formerly flat blue skin here. At the aft weld the return ends
      // exactly on the same sill, arch, wheelhouse and floor vertices.
      const frontZ=[...body.map(b=>b[0]).filter(v=>v>-2.18&&v<bumperJoint),-1.849,-1.81].sort((a,b)=>a-b)
      const join=makeRow(bumperJoint)
      const between=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
      const to=[join[5],between(join[5],join[6],.33),between(join[5],join[6],.68),join[6],
        between(join[6],join[7],.07),between(join[6],join[7],.2),between(join[6],join[7],.275),
        join[7],between(join[7],join[8],.45),join[8],join[9]]
      const sideRows=[flank,...[...frontZ,bumperJoint].map(z=>{
        const row=makeRow(z),[wz]=bodyAt(z),u=(z+2.18)/(bumperJoint+2.18),t=smooth(u/.38)
        const weld=smooth((u-.75)/.25)
        const xs=[0,-.010,-.007,-.004,.009,.012,-.003,-.012,-.003,.003,-.09]
        const ys=[row[5][1],row[5][1]-.025,.574,.549,.528,.477,.453,.203,.174,.144,.123]
        return flank.map(([x0,y0,z0],j)=>{
          if(!j)return row[5]
          const wx=wz+(Math.abs(x0)-w)*(1-t)+xs[j]*t
          const pt=[s*wx,y0+(ys[j]-y0)*t,bent(z,wx)+(z0-frontFace(edge))*(1-u)**2]
          // Blend into the existing fender surface in its own local frame.
          const end=[to[j][0]+s*(wz-bodyAt(bumperJoint)[0]),to[j][1],z]
          return between(pt,end,weld)
        })
      })]
      // The shoulder above the wrap follows the exact same stations.
      gtrSkin(p,s,[-2.18,...frontZ,bumperJoint].map(makeRow),[null,null,null,null,paint(.86)],3)
      p.sweep(sideRows,[gtrBlue,gtrBlue,gtrBlue,paint(1.05),paint(.9),paint(.97),gtrBlue,
        paint(1.03),paint(.86),carbon])
      const bottom=sideRows.map((r,j)=>{
        const e=r[10],t=j/(sideRows.length-1)
        return [e,between(e,[join[10][0],join[10][1],e[2]],t)]
      })
      p.sweep(bottom,[carbon])
      // Two independent kidneys: dark inboard wells, rounded chrome
      // returns and separate vertical blades, with daylight between frames.
      const grid=[[.024,.748],[.044,.762],[.111,.766],[.226,.758],[.268,.748],
        [.285,.728],[.280,.688],[.263,.622],[.242,.602],[.198,.596],[.086,.599],
        [.049,.611],[.031,.631],[.025,.681]]
      pocket(p,grid,[.151,.68],[[1,1,-.054],[1,1,.022],[.951,.923,.035],
        [.903,.854,.027],[.879,.811,-.022]],[gtrBlue,metal,silver,rubber],black,face)
      for(let i=0;i<6;i++){
        const x=.056+.035*i,low=.618+(i===5?.008:0),top=.745-(i===5?.007:0)
        const blade=[low,top].map((y,j)=>[face(x+.008*j,y,-.021),face(x+.005+.008*j,y,.012),
          face(x+.010+.008*j,y,.014),face(x+.014+.008*j,y,-.017)])
        p.sweep(blade,[rubber,rim,black])
      }
      // The early E46 has compact twin round-projector housings under a
      // *rounded*, joined outer cover. Its characteristic lower edge
      // wraps up between the two bowls; the indicator turns the shoulder.
      pocket(p,headlampOutline,[.604,.663],[[1,1,-.045],[1,1,.022],[.976,.940,.027],
        [.951,.884,.026],[.921,.817,-.018]],[paint(.91),rubber,rim,black],black,face)
      const reflector=trim(0x495057,.34),optic=trim(0x262c32,.26),glint=trim(0x9ca5a6,.29),bucket=trim(0x25292e,.17)
      for(const [x,r] of [[.476,.070],[.666,.075]]){
        const core=Array.from({length:17},(_,j)=>{
          const a=j*Math.PI/8
          return [[r,-.017],[r,-.006],[r*.9,.001],[r*.79,-.009],[r*.57,-.015],[r*.50,-.006],[r*.34,.002],[0,.006]]
            .map(([rad,d])=>face(x+rad*Math.cos(a),.665+rad*Math.sin(a),d))
        });p.sweep(core,[rubber,bucket,reflector,reflector,rubber,optic,optic])
        // Small upper crescent highlights live inside the black optics.
        const arc=samples(Math.PI*.27,Math.PI*.73,5)
        p.sweep(arc.map(a=>[face(x+r*.26*Math.cos(a),.665+r*.26*Math.sin(a),.007),
          face(x+r*.38*Math.cos(a),.665+r*.38*Math.sin(a),.006)]),[glint])
      }
      const indicator=[[.775,.737],[.803,.733],[.828,.715],[.842,.687],[.843,.657],
        [.831,.633],[.811,.614],[.782,.612],[.758,.626],[.750,.657],[.755,.705]]
      const amber=trim(0x988369,.30),lens=trim(0x959b99,.36),rib=trim(0x7d817f,.34)
      pocket(p,indicator,[.798,.673],[[1,1,-.018],[.996,.98,-.002],[.938,.91,.005],[.81,.82,.010]],
        [rubber,amber,lens],lens,face)
      for(let i=0;i<5;i++){
        const x=.768+.011*i,dy=Math.abs(x-.797)*.85
        p.quad(rib,face(x,.643+dy,.013),face(x+.0025,.643+dy,.013),
          face(x+.003,.704-dy,.013),face(x,.704-dy,.013))
      }
      // Wide race kit mouth with a thick rolled silver bridge, broad
      // radiused corners and separate large brake cooling ducts.
      const intakes=[
        [[0,.241,.413],[.26,.241,.415],[.379,.248,.414],[.446,.268,.406],[.49,.304,.389],[.51,.345,.345]],
        [[.51,.345,.345],[.565,.345,.345],[.598,.299,.368],[.635,.260,.390],[.679,.248,.400],
         [.762,.247,.397],[.817,.254,.385],[.853,.276,.366],[.879,.309,.340],[edge,.326,.326]]
      ]
      for(const mouth of intakes){
        const well=mouth.map(([x,b,t])=>{
          const y=(b+t)/2,gap=(t-b)/2,k=1-.86*(x/w)**8
          return [face(x,.453,k*.064),face(x,t,k*.082),face(x,y+gap*.85,k*.057),
            face(x,y+gap*.69,-.028),face(x,y-gap*.69,-.028),face(x,y-gap*.87,k*.067),
            face(x,b,k*.095),face(x,.205,k*.099)]
        });p.sweep(well,[paint(1.0),paint(.83),rubber,black,rubber,paint(.83),paint(.97)])
      }
      for(const x of [.082,.169,.258,.348,.439,.66,.72,.78,.825]){
        const sideDuct=x>.60,y0=sideDuct?.289:.284,y1=sideDuct?.35:.379
        p.quad(rim,face(x,y0,-.021),face(x+.004,y0,-.021),face(x+.017,y1,-.021),face(x+.013,y1,-.021))
      }
      if(s===1){const strap=trim(0xd24936,.17)
        p.sweep([[.334,.593,.018],[.382,.586,.084],[.417,.57,.104],[.448,.574,.078]]
          .map(([x,y,d])=>[face(x,y,d-.009),face(x,y+.008,d+.009)]),[strap])}
    }
    // Long straight black race wing, thin twin blade mounts and small
    // upright end fences. All factory aero is removable as one kit cut.
    p.beginWing()
    p.box(carbon,s*.352,.937,1.876,.088,.028,.226)
    // Low aluminium pylons rake forward from the deck; the 2005 wing
    // stands below the coupe roof rather than on the tall modern GT uprights.
    const post=x=>[[s*x,.935,1.81],[s*x,1.208,1.958],[s*x,1.219,2.049],[s*x,.935,1.912]]
    p.sweep([post(.344),post(.362)],[rim,carbon,rubber]);p.quad(carbon,...post(.344));p.quad(carbon,...post(.362))
    const foil=[0,.365,.82,1.062].map(x=>{
      const pt=(h,z)=>[s*x,h-.012*x*x,z+.012*x*x]
      return [pt(1.207,1.939),pt(1.228,1.95),pt(1.254,2.197),pt(1.238,2.207),pt(1.207,1.939)]
    });p.sweep(foil,[steel,carbon,rubber,black])
    const wall=x=>[[s*x,1.162,1.915],[s*x,1.288,1.916],[s*x,1.298,2.22],[s*x,1.159,2.22]]
    p.sweep([wall(1.055),wall(1.073)].map(r=>[...r,r[0]]),[rubber,steel,rubber,rubber]);
    p.quad(carbon,...wall(1.055));p.quad(carbon,...wall(1.073));p.endWing()
  }
  stampHalfMesh(p,rearMesh,rearFinish(paint,trim,carbon))
  cockpit(p,m,helpers)
  // Hood features follow its real pressing, not the windscreen or wheels.
  for(const s of sides){
    const hood=(x,z,d)=>{const a=makeBonnet(x,z);return [s*x,a+d,z]}
    const makeBonnet=(x,z)=>deckY(z,x)
    const vent=[[-1.59,.393,.439],[-1.48,.404,.506],[-1.11,.48,.578],[-1.016,.512,.592]]
    p.sweep(vent.map(([z,a,b])=>[hood(a-.011,z,.005),hood(a,z,.014),hood(b,z,.014),hood(b+.011,z,.005)]),[rim,black,rim])
    for(let i=0;i<4;i++){
      const z=-1.426+i*.088,a=.418+.198*(z+1.426),b=a+.08
      p.sweep([a,b].map(x=>[hood(x,z,.016),hood(x,z+.015,.026),hood(x,z+.023,.016)]),[rubber,metal])
    }
  }
  // Small four-sector enamel discs; no textures or additional draw calls.
  for(const rear of [false,true]){
    const y=rear?.875:deckY(-2.036,0)+.002,z=rear?2.236:-2.036,r=rear?.033:.037
    const disc=(ratio,a,d)=>rear?[ratio*r*Math.cos(a),y+ratio*r*Math.sin(a),z+d]:
      [ratio*r*Math.cos(a),y+ratio*r*Math.sin(a)*.14+d,z+ratio*r*Math.sin(a)]
    const enamel=trim(0x398acb,.48)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,b=(j+1)*Math.PI/8
      p.quad(rubber,disc(1,a,0),disc(1,b,0),disc(.76,b,.001),disc(.76,a,.001))
      const n=rear?[0,0,1]:[0,1,0],idx=p.count;p.strip((j>>2)%2?clear:enamel,3)
      for(const v of [disc(0,0,.001),disc(.76,a,.001),disc(.76,b,.001)])p.vertex(...v,...n)
      p.triangle(idx,idx+1,idx+2)
    }
  }
  p.box(carbon,0,.139,.01,1.48,.062,4.27)
  plate(p,.699,2.159)
}
