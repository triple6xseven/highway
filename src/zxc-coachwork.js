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
const body=[[-2.18,.947,.772],[-2.126,.965,.79],[-2.038,.991,.815],[-1.918,1.014,.85],
  [-1.787,1.031,.878],[-1.611,1.041,.906],[-1.406,1.048,.927],[-1.225,1.039,.935],[-1.06,1.022,.945],[-.875,.963,.955],[-.70,.924,.961],
  [-.35,.916,.948],[.37,.918,.941],[.68,.948,.946],[.91,1.015,.951],
  [1.19,1.063,.963],[1.45,1.068,.963],[1.70,1.041,.949],[1.94,.994,.927],
  [2.12,.962,.919],[2.20,.949,.91]]
const roofHeight=y=>y-.18*Math.max(0,y-.955)
const cab=[[-.955,.959,.83],[-.852,1.044,.809],[-.39,1.361,.699],[-.285,1.403,.687],
  [-.125,1.429,.68],[.155,1.444,.678],[.395,1.443,.68],[.557,1.428,.686],[.703,1.396,.697],
  [.825,1.35,.711],[1.03,1.224,.748],[1.272,1.039,.794],[1.407,.958,.834]].map(([z,h,w])=>[z,roofHeight(h),w])
// An oval leading edge, not a flat screen with two bevels. Fade the sweep
// linearly until the last 7cm, then meet the untouched wheel opening tangent.
// Even the outermost stations advance in Z (max sweep .310m / .365m).
const noseArc=x=>{const t=Math.min(1,Math.abs(x)/.947),u=t*t;return u*(.148+u*(.092+.07*u*u))}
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

// The translucent skin and the opaque seals share the very same stations.
// Only the two short sun bands stay opaque; the real seats and cage sit
// behind all six panes. Nothing here runs during a frame.
const frontPane=[-.927,-.326],backPane=[.758,1.375]
const roofRail=(s,z,h,w)=>[[0,h,z],[s*.73*w,h-.01,z],
  [s*(w-.036),h-.033,z],[s*w,h-.053,z],[s*(w-.004),h-.065,z]]
const sill=(s,z,interpolate)=>[s*.854,interpolate(body,z)[1]-.011,z]
const mixPoint=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
// The substantial E46 C-pillar starts with an upright dogleg just ahead
// of the shelf, not a long tapered fastback aperture across the quarter.
// The glass is not a triangle: its trailing edge first rakes aft, then
// returns forward to the sill. One grid describes the glass AND the rubber
// seal so a lit background never shines through a crack between them.
const hook=.825,heel=1.044
const quarterProfile=[[0,hook],[.46,1.003],[.68,1.107],[.78,1.123],[.88,1.115],[.96,1.087],[1,heel]]
function quarterColumn(s,z,interpolate) {
  const top=roofRail(s,z,...interpolate(cab,z))[4],low=sill(s,z,interpolate)
  const span=smooth((z-.458)/(hook-.458))
  return quarterProfile.map(([t,end])=>{
    const v=mixPoint(top,low,t)
    v[0]+=s*.009*4*t*(1-t)
    v[2]+=span*(end-hook)
    return v
  })
}
export function zxcPanes(add,interpolate){
  for(const [a,b] of [frontPane,backPane]){
    const zs=[a,...cab.map(c=>c[0]).filter(z=>z>a&&z<b),b]
    add(zs.map(z=>{
      const [h,w]=interpolate(cab,z),edge=w-.036
      // Centre and outer edges meet the stamped seal exactly; a shallow
      // gutter gives the glass a continuous crown rather than a flat card.
      return [-1,-.73*w/edge,-.39,0,.39,.73*w/edge,1].map(t=>{
        const q=Math.abs(t)*edge,m=.73*w
        const drop=q<=m?.01*(q/m)**2:.01+.023*(q-m)/(edge-m)
        return [t*edge,h-drop,z]
      })
    }),[0,1,0])
  }
  for(const s of sides){
    const row=z=>{
      const top=roofRail(s,z,...interpolate(cab,z))[4],low=sill(s,z,interpolate),mid=mixPoint(top,low,.5)
      mid[0]+=s*Math.min(.009,.028*Math.max(0,top[1]-low[1]))
      return [top,mid,low]
    }
    // Keep the 72 mm B post opaque and leave the hooked C post bare.
    add([-.852,-.39,-.285,-.125,.155,.386].map(row),[s,0,0])
    add([.458,.557,.703,hook].map(z=>quarterColumn(s,z,interpolate)),[s,0,0])
  }
}

function cockpit(p,m,{interpolate,pipe}){
  const {paint,carbon,black,glass,steel,trim}=m, tube=trim(0xd8d5ca,.19),seat=trim(0x161a20,.06),rubberSeal=trim(0x272b2f,.11)
  const cage=(path,r,n)=>pipe(p,tube,path.map(([x,y,z])=>[x,roofHeight(y),z]),r,n)
  for(const s of sides){
    const cuts=[...cab.map(c=>c[0]),...frontPane,...backPane].sort((a,b)=>a-b)
    const strips=cuts.map(z=>roofRail(s,z,...interpolate(cab,z)))
    // Continuous cant rail. Splitting each pair of rows into its own draw
    // input used to give every cabin station a different, flat reflection.
    p.sweep(strips,[null,null,paint(.93),carbon])
    const roofBands=[[cab[0][0],frontPane[0],glass],[frontPane[1],-.285,glass],
      [-.285,.703,paint(1.05)],[.703,backPane[0],glass],[backPane[1],cab.at(-1)[0],glass]]
    for(const [a,b,mat] of roofBands)
      p.sweep(strips.filter((_,i)=>cuts[i]>=a&&cuts[i]<=b),[mat,mat])
    const foot=z=>sill(s,z,interpolate)
    const sideWindow=cab.map(([z,h,w])=>[[s*(w-.004),h-.065,z],foot(z)])
    // The E46's distinct forward-hooked C-pillar; the quarter window
    // ends in a short upkick instead of running to the base of the screen.
    const edge=quarterColumn(s,hook,interpolate)
    const screenEdge=cab.filter(r=>r[0]>=hook).map(([z,h,w])=>[h-.053,z,w]).reverse()
    const strip=edge.map(([x,y,z],i)=>{
      const t=quarterProfile[i][0],outsideZ=interpolate(screenEdge,y)[0]
      const outer=i===edge.length-1?foot(1.407):roofRail(s,outsideZ,...interpolate(cab,outsideZ))[3]
      return [outer,[x+s*.003,y+.0005,z+.013*Math.sin(t*Math.PI/2)],[x,y,z]]
    })
    p.sweep(strip,[paint(.97),rubberSeal])
    p.sweep([sideWindow[0],sideWindow[1]],[paint(.92)])
    // Thin B pillar inside a continuous sill/weatherstrip.
    const rail=z=>{const [h,w]=interpolate(cab,z); return [[s*w,h-.054,z],foot(z)]}
    p.sweep([rail(.386),rail(.458)],[carbon])
    p.sweep(cab.map(([z])=>{const [x,y]=foot(z);return [[x,y+.016,z],[x+s*.014,y+.003,z],
      [x+s*.01,y-.007,z]]}),[carbon,steel])
    // A dark inner door card folds down to the interior floor. The narrow
    // upper return hides the gap between the window sill and the outer skin.
    p.sweep([-.955,-.74,.44,1.235,1.407].map(z=>{
      const h=interpolate(body,z)[1]-.02
      return [[s*.861,h,z],[s*.826,h-.011,z],[s*.797,h-.073,z],[s*.79,.519,z]]
    }),[rubberSeal,seat,black])
    // Roll hoop, front leg and rear cross-brace. Keep them inboard, not
    // white marks projected onto the windows. The cabin floor hides the road.
    cage([[s*.737,.48,.37],[s*.729,1.039,.37],[s*.64,1.335,.36],[s*.58,1.363,.36],[0,1.373,.36]],.025,6)
    cage([[s*.61,1.351,.35],[s*.637,1.335,-.285],[s*.768,.983,-.876],[s*.78,.515,-.77]],.019,5)
    cage([[s*.73,.73,.96],[s*.725,.946,.878],[s*.626,1.33,.36]],.021,5)
    cage([[s*.64,.887,1.18],[-s*.603,1.331,.49]],.022,5)
    const chair=[[-.04,.42,.18],[.24,.459,.203],[.337,.792,.19],[.425,.963,.115],[.451,1.038,.106]].map(([z,y,w])=>{
      const x=.39*s;return [[x-w,y,z],[x-w*.72,y+.025,z-.042],[x+w*.72,y+.025,z-.042],[x+w,y,z]]
    })
    p.sweep(chair,[carbon,seat,carbon]);p.sweep(chair.map(r=>[r[0],r[3]]),[black])
  }
  p.box(black,0,.49,.165,1.69,.035,2.29) // front stops aft of the front wheel travel
  p.box(seat,0,.837,-.639,1.54,.127,.398)
  p.box(carbon,0,.882,1.128,1.54,.045,.36)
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
  const cuts=body.map(r=>r[0]);for(const hub of [-1.38,1.38]){
    const count=hub<0?18:14
    for(let i=0;i<=count;i++)cuts.push(hub-.393*Math.cos(i*Math.PI/count))
    cuts.push(hub-.402,hub+.402)
  }
  cuts.sort((a,b)=>a-b)
  for(const s of sides){
    const makeRow=z=>{
      const [x,y]=interpolate(body,z),a=Math.abs(Math.abs(z)-1.38)
      const arch=a<=.39301?.344+Math.sqrt(Math.max(0,.393**2-a*a)):.165
      const point=(w,h)=>[s*w,h,bent(z,w)]
      const f=shapeFront(z),b=crown(z)*f
      // Front tyre sweeps inward at steering lock. Taper the tub back to
      // the stock floor as soon as the tyre travel envelope ends.
      const tub=.104*smooth((.52-Math.abs(z+1.38))/.12)
      // The well rises inboard behind the fixed lip, leaving jounce room
      // without changing the visible cut or poking through the bonnet.
      const tubRoof=Math.min(.18,Math.max(0,y-.06-arch))*smooth((.402-Math.abs(z+1.38))/.07)
      return [point(0,y+.016*b),point(.44,y+.006-.027*f),point(.694,y-.013-.025*f+.017*b),
        point(x-.064-.056*b,y-.009+.018*f+.046*b),point(x-.015-.036*b,y-.067+.008*f+.064*b),
        point(x-.008+.004*b,Math.max(arch+.069,y-.129)+.037*b),point(x-.019+.022*b,Math.max(arch+.048,.577)),
        point(x-.008,arch+.024),point(x-.021,arch),point(.721-tub,arch+tubRoof),point(.715-tub,.14)]
    }
    const skin=cuts.map(makeRow),frontGlass=cab[0][0],backGlass=cab.at(-1)[0]
    const outer=[...body.map(a=>a[0]).filter(z=>z<tailJoint),frontGlass,frontGlass+.10,backGlass-.12,backGlass,tailJoint]
      .sort((a,b)=>a-b).map(z=>{
        const row=makeRow(z),a=row[2],b=row[3]
        const w=Math.min(1,Math.max(0,(z-frontGlass)/.10),Math.max(0,(backGlass-z)/.12))
        const t=Math.max(0,Math.min(1,(.847-Math.abs(a[0]))/(Math.abs(b[0])-Math.abs(a[0]))))*w
        row[2]=a.map((v,i)=>v+(b[i]-v)*t);return row
      })
    // The paint is cut into the underlying panel. Do not feed wheel-arch
    // stations through the angular bonnet artwork, or draw a false deck
    // across the open cockpit: only the lower fenders follow the tyre cut.
    for(const zs of [[...body.map(a=>a[0]).filter(z=>z<frontGlass),frontGlass],
      [backGlass,...body.map(a=>a[0]).filter(z=>z>backGlass&&z<tailJoint),tailJoint]]){
      gtrSkin(p,s,zs.map(makeRow),[paint(1.02),paint(1.05)],2)
    }
    gtrSkin(p,s,outer,[null,null,paint(.96),paint(.98)],3)
    const bumperJoint=-1.782 // lower front skin is supplied by the wraparound valance
    gtrSkin(p,s,skin.filter(row=>row[0][2]>=bumperJoint-1e-6&&row[0][2]<=tailJoint+1e-6),[null,null,null,null,paint(.86),paint(.78),paint(.82),rubber,black,carbon],3)
    for(const hub of [-1.38,1.38]){
      const count=hub<0?22:14
      const hoop=Array.from({length:count+1},(_,j)=>{
        const a=j*Math.PI/count,k=Math.sin(a),bulge=.23+.77*k
        const profile=hub<0?[[.386,-.047],[.394,.020*bulge],[.412,.045*bulge],
          [.441,.049*bulge],[.477,.032*bulge],[.511,-.026]]:[[.386,-.05],[.393,.014],[.411,.026],[.435,-.005]]
        return profile.map(([base,d])=>{
          // Broad rolled flare at its crown; narrow feet merge into the
          // valance rather than hanging a blue shelf across its silver rail.
          const r=hub<0&&base>.394?.394+(base-.394)*(.19+.81*k):base
          const z=hub+r*Math.cos(a);return [s*(interpolate(body,z)[0]+d),.344+r*k,z]
        })
      });p.sweep(hoop,hub<0?[black,gtrBlue,gtrBlue,gtrBlue,gtrBlue]:[black,gtrBlue,gtrBlue])
    }
    // Recessed horizontal fender grille, side rubbing strip, door shut and
    // side skirt with the real pair of right-hand side-exit exhausts.
    const side=(z,y,d=0)=>[s*(interpolate(body,z)[0]+d),y,z]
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
      const mid=.739-.017*(z+.95)
      return [[-.038,0],[-.031,.006],[-.019,.011],[-.010,.003],
        [.002,.011],[.011,.003],[.024,.011],[.034,.005],[.038,0]]
        .map(([h,d])=>flank(z,mid+h*k,.003+d))
    })
    p.sweep(gill,[rubber,brushed,black,brushed,black,brushed,black,rubber])
    // Rounded rocker runs up into the rear arch. Keep the two separate
    // right-side pipe lips outside the radius, including with a fitted kit.
    const sill=[[-.989,.94,.18],[-.904,.979,.177],[-.47,.977,.165],[.36,.977,.166],
      [.77,.983,.186],[.987,.963,.235]].map(([z,width,y])=>{
      const x=width-(s>0&&z>=.36&&z<=.77?.029:0) // pressed landing behind the two open pipes
      return [[s*(x-.063),y+.104,z],
        [s*(x-.012),y+.079,z],[s*(x+.011),y+.048,z],[s*(x+.019),y+.013,z],
        [s*(x+.014),.131,z],[s*(x-.045),.127,z]]})
    gtrSkin(p,s,sill,[paint(.81),paint(1.02),paint(.93),paint(.79),carbon],0)
    // Continuous, shallow door gutter. Its back edge actually meets the B
    // pillar, while its nose turns inboard at the foot of the A pillar.
    const shut=trim(0x363b43,.1)
    const door=[[-.786,.918],[-.709,.79],[-.632,.43],[-.609,.302],[-.583,.28],
      [.295,.28],[.345,.305],[.394,.47],[.447,.78],[.439,.881],[.42,.918]]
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
    const pull=[[.201,.18],[.214,.73],[.237,1],[.325,1],[.352,.72],[.362,.16]]
    p.sweep(pull.map(([z,k])=>[flank(z,.85-.023*k,.004),flank(z,.85-.013*k,.005),
      flank(z,.85+.005*k,.007),flank(z,.85+.017*k,.015)]),[shut,rubber,paint(.80)])
    p.sweep(pull.map(([z,k])=>[flank(z,.854+.002*k,.008),flank(z,.854+.008*k,.027*k+.006),
      flank(z,.854+.017*k,.021*k+.006)]),[steel,paint(1.06)])
    // Two capped quick-fill sockets in one black mounting plate. The
    // stamping aft of the 1.782 m seam is mirrored, but the fitting isn't.
    // These few section widths follow that Blender shoulder at 78/83/88cm.
    if(s>0){
      const section=[[1.84,1.012,1.008,.993],[1.90,1.006,1.006,.988],[1.96,1.002,1.003,.985],
        [2.02,.991,.992,.967],[2.08,.981,.980,.948],[2.12,.972,.963,.933]]
      const port=(z,y,d)=>{
        const [low,mid,high]=interpolate(section,z)
        return [(y>.83?mid+(y-.83)*(high-mid)/.05:low+(y-.78)*(mid-low)/.05)+d,y,z]
      }
      const top=.837
      p.sweep([[1.835,.45],[1.853,.92],[1.895,1],[1.998,1],[2.057,.94],[2.093,.55]].map(([z,r])=>
        [port(z,top-.061*r,.009),port(z,top,.009),port(z,top+.061*r,.009)]),[rubber,rubber])
      for(const z of [1.907,2.028]){
        const cup=Array.from({length:11},(_,i)=>{
          const a=i*Math.PI/5,cs=Math.cos(a),sn=Math.sin(a)
          return [[.058,.012],[.056,.023],[.045,.025],[0,.016]]
            .map(([r,d])=>port(z+r*cs,top+.86*r*sn,d))
        })
        p.sweep(cup,[shut,rim,black])
        p.quad(rubber,...[[-.029,-.012],[-.029,-.005],[.029,.015],[.029,.008]]
          .map(([dz,dy])=>port(z+dz,top+dy,.023)))
      }
    }
    // The mirrors need a real foot at the A pillar, not a cap hovering
    // next to the window. Both returns are visible around the inset glass.
    const strut=(z,h)=>[[s*.852,.961,z],[s*.866,.981,z-.019],
      [s*.928,1.017,z+h],[s*.925,1.002,z+h+.014]]
    p.quad(rubber,...strut(-.605,.066));p.quad(steel,...strut(-.652,.093))
    aeroMirror(p,s,1.013,-.536)
    if(s>0)for(const z of [.53,.688]){
      // Obliquely cut tube, its lip and real dark bore facing outboard.
      const rows=Array.from({length:13},(_,i)=>{
        const a=i*Math.PI/6,dy=Math.cos(a),dz=Math.sin(a)
        return [[.967,.054],[1.009,.055],[1.014,.045],[.987,.039],[.986,0]]
          .map(([x,r])=>[x+r*dz*.10,.237+r*dy,z+r*dz])
      });p.sweep(rows,[rim,metal,steel,black])
    }
    {
      const dir=-1,[w]=interpolate(body,-2.18)
      const face=(x,y,d)=>[s*(x-.039*(x/.947)**4*(1-smooth((y-.14)/.49))),modFront(x,y),frontFace(x)-d]
      const roofline=skin[0].slice(0,6).map(([x,y])=>[Math.abs(x),y])
      const xs=[...new Set([...roofline.map(r=>r[0]),.22,.58,.79,.855])].sort((a,b)=>a-b)
      const bands=xs.map(x=>{
        const y=interpolate(roofline,x)[0],k=1-.86*(x/w)**8
        const pt=(v,d)=>face(x,v,k*d)
        const b=[[s*x,y,frontFace(x)],pt(.792-.089*(x/w)**6,-.035),pt(.619,-.043),pt(.587,.014),pt(.563,.076),
          pt(.504,.079),pt(.478,.062),pt(.205,.092),pt(.173,.109),pt(.143,.118),pt(.126,-.081)]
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
        const row=makeRow(z),[wz]=interpolate(body,z),u=(z+2.18)/(bumperJoint+2.18),t=smooth(u/.38)
        const weld=smooth((u-.75)/.25)
        const xs=[0,-.010,-.007,-.004,.009,.012,-.003,-.012,-.003,.003,-.09]
        const ys=[row[5][1],row[5][1]-.036,.61,.587,.565,.503,.479,.203,.174,.144,.123]
        return flank.map(([x0,y0,z0],j)=>{
          if(!j)return row[5]
          const wx=wz+(Math.abs(x0)-w)*(1-t)+xs[j]*t
          const pt=[s*wx,y0+(ys[j]-y0)*t,bent(z,wx)+(z0-frontFace(edge))*(1-u)**2]
          // Blend into the existing fender surface in its own local frame.
          const end=[to[j][0]+s*(wz-interpolate(body,bumperJoint)[0]),to[j][1],z]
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
      const grid=[[.024,.802],[.041,.821],[.12,.829],[.268,.816],[.302,.796],
        [.305,.763],[.274,.654],[.245,.637],[.094,.634],[.043,.649],[.028,.682]]
      pocket(p,grid,[.16,.736],[[1,1,-.054],[1,1,.024],[.945,.905,.036],
        [.88,.805,.025],[.84,.77,-.024]],[gtrBlue,metal,silver,rubber],black,face)
      for(let i=0;i<6;i++){
        const x=.061+.040*i,low=.653+(i===5?.016:0),top=.808-(i===5?.008:0)
        const blade=[low,top].map((y,j)=>[face(x+.011*j,y,-.022),face(x+.007+.011*j,y,.014),
          face(x+.012+.011*j,y,.016),face(x+.015+.011*j,y,-.017)])
        p.sweep(blade,[rubber,rim,black])
      }
      // One horizontal housing per side. The two round projectors sit
      // inside it; the outboard indicator wraps around the nose corner.
      const light=[[.332,.794],[.376,.808],[.663,.814],[.835,.804],[.90,.771],
        [.92,.706],[.9,.661],[.843,.642],[.667,.64],[.629,.657],[.583,.638],[.403,.64],[.357,.659]]
      pocket(p,light,[.635,.725],[[1,1,-.055],[1,1,.015],[.982,.923,.023],
        [.964,.834,.018],[.946,.794,-.012]],[paint(.91),rubber,rim,black],black,face)
      for(const [x,r] of [[.463,.066],[.663,.072]]){
        // A separate dark projector in a shallow reflector bowl, not two
        // glowing white discs. A short catchlight stays on the upper rim.
        const optic=trim(0x354752,.32),bowl=trim(0x87929b,.40)
        const core=Array.from({length:11},(_,j)=>{
          const a=j*Math.PI/5
          return [[r,.006],[r*.89,.024],[r*.70,.011],[r*.52,.018],[0,.029]]
            .map(([rad,d])=>face(x+rad*Math.cos(a),.723+rad*Math.sin(a),d))
        });p.sweep(core,[rim,bowl,rubber,optic])
        p.quad(clear,face(x-r*.32,.723+r*.28,.027),face(x-r*.22,.723+r*.43,.027),
          face(x+r*.16,.723+r*.47,.026),face(x+r*.04,.723+r*.33,.028))
      }
      const indicator=[[.777,.776],[.838,.779],[.877,.752],[.889,.714],[.868,.672],[.784,.678]]
      pocket(p,indicator,[.831,.728],[[1,1,-.006],[.98,.93,.018],[.9,.79,.027]],
        [metal,clear],clear,face)
      for(const y of [.689,.711,.746])p.quad(silver,face(.791,y,.029),face(.861,y+.004,.029),
        face(.859,y+.011,.029),face(.791,y+.006,.029))
      // Full-width silver crash beam, one huge central opening and a
      // separate recessed brake duct at each corner (no central pillar).
      for(const mouth of [[[0,.260,.438],[.324,.261,.436],[.483,.273,.427],[.538,.288,.421],
        [.57,.345,.383],[.578,.365,.365]],[[.578,.365,.365],[.627,.321,.324],[.655,.271,.365],
        [.697,.252,.38],[.813,.251,.381],[.856,.268,.368],[.877,.319,.336],[edge,.326,.326]]]){
        const well=mouth.map(([x,b,t])=>{
          const y=(b+t)/2,gap=(t-b)/2,k=1-.86*(x/w)**8
          return [face(x,.478,k*.062),face(x,t,k*.075),face(x,y+gap*.83,k*.047),
            face(x,y+gap*.67,-.028),face(x,y-gap*.67,-.028),face(x,y-gap*.85,k*.057),
            face(x,b,k*.089),face(x,.205,k*.092)]
        });p.sweep(well,[paint(1.0),paint(.83),rubber,black,rubber,paint(.83),paint(.97)])
      }
      for(const x of [.082,.169,.258,.348,.439,.708,.769,.814]){
        const sideDuct=x>.65,y0=sideDuct?.298:.299,y1=sideDuct?.354:.401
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
    const post=x=>[[s*x,.935,1.81],[s*x,1.236,1.958],[s*x,1.247,2.049],[s*x,.935,1.912]]
    p.sweep([post(.344),post(.362)],[rim,carbon,rubber]);p.quad(carbon,...post(.344));p.quad(carbon,...post(.362))
    const foil=[0,.365,.82,1.062].map(x=>{
      const pt=(h,z)=>[s*x,h-.012*x*x,z+.012*x*x]
      return [pt(1.235,1.939),pt(1.256,1.95),pt(1.282,2.197),pt(1.266,2.207),pt(1.235,1.939)]
    });p.sweep(foil,[steel,carbon,rubber,black])
    const wall=x=>[[s*x,1.19,1.915],[s*x,1.316,1.916],[s*x,1.326,2.22],[s*x,1.187,2.22]]
    p.sweep([wall(1.055),wall(1.073)].map(r=>[...r,r[0]]),[rubber,steel,rubber,rubber]);
    p.quad(carbon,...wall(1.055));p.quad(carbon,...wall(1.073));p.endWing()
  }
  stampHalfMesh(p,rearMesh,rearFinish(paint,trim,carbon))
  cockpit(p,m,helpers)
  // Hood features follow its real pressing, not the windscreen or wheels.
  for(const s of sides){
    const hood=(x,z,d)=>{const a=makeBonnet(x,z);return [s*x,a+d,z]}
    function makeBonnet(x,z){
      const y=interpolate(body,z)[1],b=crown(z)*shapeFront(z)
      return interpolate([[0,y+.016*b],[.44,y+.006-.027*shapeFront(z)],
        [.694,y-.013-.025*shapeFront(z)+.017*b]],x)[0]
    }
    const vent=[[-1.59,.393,.439],[-1.48,.404,.506],[-1.11,.48,.578],[-1.016,.512,.592]]
    p.sweep(vent.map(([z,a,b])=>[hood(a-.011,z,.005),hood(a,z,.014),hood(b,z,.014),hood(b+.011,z,.005)]),[rim,black,rim])
    for(let i=0;i<4;i++){
      const z=-1.426+i*.088,a=.418+.198*(z+1.426),b=a+.08
      p.sweep([a,b].map(x=>[hood(x,z,.016),hood(x,z+.015,.026),hood(x,z+.023,.016)]),[rubber,metal])
    }
  }
  // Small four-sector enamel discs; no textures or additional draw calls.
  for(const rear of [false,true]){
    const y=rear?.875:interpolate(body,-2.036)[1]+.002,z=rear?2.236:-2.036,r=rear?.033:.037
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
