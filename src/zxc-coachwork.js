// E46 touring body for ZXC mobile. Stations share the production wheelbase;
// all the formed panels, cockpit and optics bake into the stock body draw.
import {gtrSkin,gtrEnd,gtrBlue} from './zxc-livery.js'

const sides=[-1,1]
// z, outer width, bonnet/deck height. The long bonnet breaks into a short,
// upright cabin; the flares pinch back to a narrow waisted door.
const body=[[-2.18,.947,.772],[-2.126,.965,.79],[-2.038,.991,.815],[-1.918,1.014,.85],
  [-1.787,1.031,.878],[-1.611,1.041,.906],[-1.406,1.048,.927],[-1.225,1.039,.935],[-1.06,1.022,.945],[-.875,.963,.955],[-.70,.924,.961],
  [-.35,.916,.948],[.37,.918,.941],[.68,.948,.946],[.91,1.015,.951],
  [1.19,1.063,.963],[1.45,1.068,.963],[1.70,1.041,.949],[1.94,.994,.927],
  [2.12,.962,.919],[2.20,.949,.91]]
const cab=[[-.955,.959,.83],[-.852,1.039,.809],[-.39,1.359,.694],[-.285,1.409,.675],
  [-.125,1.432,.672],[.27,1.445,.671],[.557,1.434,.677],[.703,1.412,.685],
  [.815,1.359,.697],[1.272,1.039,.794],[1.407,.958,.834]]
// An oval leading edge, not a flat screen with two bevels. Fade the sweep
// linearly until the last 7cm, then meet the untouched wheel opening tangent.
// Even the outermost stations advance in Z (max sweep .310m / .365m).
const noseArc=x=>{const t=Math.min(1,Math.abs(x)/.947),u=t*t;return u*(.148+u*(.092+.07*u*u))}
const bent=(z,x)=>{
  const d=Math.max(0,-1.78-z),blend=(d<.07?d*d/.14:d-.035)/.365
  return z+noseArc(x)*blend-.102*Math.max(0,1-(2.20-z)/.26)*(x/.949)**4
}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const modFront=(x,y)=>y-.045*smooth((y-.50)/.29)+.013*(x/.947)**3*(1-smooth((y-.205)/.35))
// Width and lift of the *volume* over the wheel. The face of the guard
// rolls over the crown towards the wheel; both shoulders die into the hood.
const crown=z=>Math.exp(-((z+1.405)**2)/.115)
const shapeFront=z=>smooth((-.943-z)/.18)
// The lower rear corners draw in and rise toward the bumper, instead of
// dropping a vertical wall from the wide wheel arch to the road.
const tailFoot=(w,y,t)=>{
  const outer=Math.min(1,w/.949)**8*t
  return [w-.048*outer*(1-smooth((y-.17)/.35)),y+.049*outer*(1-smooth((y-.17)/.13))]
}
const endFace=(rear,x)=>bent(rear?2.20:-2.18,x)

// The translucent skin and the opaque seals share the very same stations.
// Only the two short sun bands stay opaque; the real seats and cage sit
// behind all six panes. Nothing here runs during a frame.
const frontPane=[-.927,-.326],backPane=[.758,1.375]
const roofRail=(s,z,h,w)=>[[0,h,z],[s*.73*w,h-.01,z],
  [s*(w-.036),h-.033,z],[s*w,h-.053,z],[s*(w-.004),h-.065,z]]
const sill=(s,z,interpolate)=>[s*.854,interpolate(body,z)[1]-.011,z]
const mixPoint=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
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
    const upper=z=>{
      if(z<=.703){const [h,w]=interpolate(cab,z);return roofRail(s,z,h,w)[4]}
      // The forward-hooked C pillar defines the true quarter aperture.
      const [h,w]=interpolate(cab,.703),end=sill(s,1.093,interpolate)
      return mixPoint(roofRail(s,.703,h,w)[4],end,(z-.703)/.390)
    }
    const row=z=>{
      const top=upper(z),low=sill(s,z,interpolate),mid=mixPoint(top,low,.5)
      mid[0]+=s*Math.min(.009,.028*Math.max(0,top[1]-low[1]))
      return [top,mid,low]
    }
    // Keep the 72 mm B post opaque and leave the hooked C post bare.
    for(const zs of [[-.852,-.39,-.285,-.125,.27,.386],[.458,.557,.703,.897,1.093]])
      add(zs.map(row),[s,0,0])
  }
}

function cockpit(p,m,{interpolate,pipe}){
  const {paint,carbon,black,glass,steel,trim}=m, tube=trim(0xd8d5ca,.19),seat=trim(0x161a20,.06),rubberSeal=trim(0x272b2f,.11)
  for(const s of sides){
    const roof=cab.map(([z,h,w])=>roofRail(s,z,h,w))
    const cuts=[...cab.map(c=>c[0]),...frontPane,...backPane].sort((a,b)=>a-b)
    const strips=cuts.map(z=>roofRail(s,z,...interpolate(cab,z)))
    for(let i=1;i<strips.length;i++){
      const z=(cuts[i]+cuts[i-1])*.5
      const clear=(z>frontPane[0]&&z<frontPane[1])||(z>backPane[0]&&z<backPane[1])
      const screen=z<-.285||z>.703,mat=clear?null:screen?glass:paint(1.05)
      p.sweep([strips[i-1],strips[i]],[mat,mat,paint(.93),carbon])
    }
    const foot=z=>sill(s,z,interpolate)
    const sideWindow=cab.map(([z,h,w])=>[[s*(w-.004),h-.065,z],foot(z)])
    // The E46's distinct forward-hooked C-pillar; the quarter window
    // ends in a short upkick instead of running to the base of the screen.
    const outer=([x,y,z])=>[x+s*.004,y,z]
    const kink=outer(foot(1.093)),turn=[s*.816,1.066,1.003]
    p.quad(paint(.96),roof[7][3],roof[8][3],turn,kink)
    p.quad(paint(.97),roof[8][3],roof[10][3],foot(1.407),turn)
    p.quad(paint(.83),turn,foot(1.407),foot(1.093),kink)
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
    pipe(p,tube,[[s*.737,.48,.37],[s*.729,1.039,.37],[s*.64,1.335,.36],[s*.58,1.363,.36],[0,1.373,.36]],.025,7)
    pipe(p,tube,[[s*.61,1.351,.35],[s*.637,1.335,-.285],[s*.768,.983,-.876],[s*.78,.515,-.77]],.019,7)
    pipe(p,tube,[[s*.73,.73,.96],[s*.725,.946,.878],[s*.626,1.33,.36]],.021,6)
    pipe(p,tube,[[s*.64,.887,1.18],[-s*.603,1.331,.49]],.022,7)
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
  const {paint,carbon,black,steel,silver,trim,plate,red,filament,lamp,aeroMirror}=m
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
      const point=(w,h)=>{const [u,v]=z>1.782?tailFoot(w,h,smooth((z-1.782)/.31)):[w,h];return [s*u,v,bent(z,w)]}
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
    const outer=[...body.map(a=>a[0]),frontGlass,frontGlass+.10,backGlass-.12,backGlass]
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
      [backGlass,...body.map(a=>a[0]).filter(z=>z>backGlass)]]){
      gtrSkin(p,s,zs.map(makeRow),[paint(1.02),paint(1.05)],2)
    }
    gtrSkin(p,s,outer,[null,null,paint(.96),paint(.98)],3)
    const tailJoint=1.782,bumperJoint=-1.782 // lower front skin is supplied by the wraparound valance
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
    // Break the single pressed opening with three actual metal blades.
    // Stations track the narrowing front fender, so the blades cannot
    // disappear behind its convex flank or a second rectangular decal.
    const gill=[[-.949,.30],[-.918,1],[-.873,1],[-.7,.96],[-.581,.43]].map(([z,k])=>{
      const mid=.682-.024*(z+.95)
      return [[-.048,0],[-.038,.009],[-.030,.015],[-.020,.009],[-.012,.013],
        [-.004,.016],[.006,.009],[.017,.014],[.027,.016],[.039,.009],[.048,0]]
        .map(([h,d])=>side(z,mid+h*k,.006+d))
    })
    p.sweep(gill,[rubber,rim,black,rubber,metal,black,rubber,metal,black,rubber])
    for(const z of [-.54,.611])p.quad(rubber,side(z,.255,.003),side(z+.009,.253,.003),
      side(z+.069,.917,.001),side(z+.059,.917,.001))
    const sill=[[-.989,.94,.18],[-.904,.979,.186],[-.48,.977,.174],[.35,.977,.174],
      [.77,.983,.199],[.987,.963,.235]].map(([z,x,y])=>[[s*(x-.06),y+.091,z],
        [s*x,y+.042,z],[s*(x+.021),y,z],[s*(x+.021),.125,z],[s*(x-.054),.127,z]])
    gtrSkin(p,s,sill,[paint(.81),paint(1.02),paint(.85),carbon],0)
    gtrSkin(p,s,[-.952,-.55,.29,.615,.945].map(z=>[side(z,.534,-.013),side(z,.551,.002),side(z,.569,-.009)]),[paint(.79),paint(1.02)],0)
    p.box(metal,s*.925,.833,.496,.035,.021,.132)
    aeroMirror(p,s,1.013,-.536)
    if(s>0)for(const z of [.53,.688]){
      // Obliquely cut tube, its lip and real dark bore facing outboard.
      const rows=Array.from({length:13},(_,i)=>{
        const a=i*Math.PI/6,dy=Math.cos(a),dz=Math.sin(a)
        return [[.967,.054],[1.009,.055],[1.014,.045],[.987,.039],[.986,0]]
          .map(([x,r])=>[x+r*dz*.10,.237+r*dy,z+r*dz])
      });p.sweep(rows,[rim,metal,steel,black])
    }
    for(const dir of sides){
      const rear=dir>0,z=rear?2.20:-2.18,[w,h]=interpolate(body,z),skinEnd=rear?skin.at(-1):skin[0]
      // Tuck the lower corners in as the beam wraps rearwards. Carry the
      // same transform into bezels and lower duct walls so nothing floats.
      const face=(x,y,d)=>{
        const [u,v]=rear?tailFoot(x,y,1):[x-.039*(x/.947)**4*(1-smooth((y-.14)/.49)),modFront(x,y)]
        return [s*u,v,endFace(rear,x)+dir*d]
      }
      const roofline=skinEnd.slice(0,6).map(([x,y])=>[Math.abs(x),y])
      const xs=[...new Set([...roofline.map(r=>r[0]),...(rear?[.27,.402,.813]:[.21,.38,.57,.79,.855,.632,.892])])].sort((a,b)=>a-b)
      const bands=xs.map(x=>{
        const y=interpolate(roofline,x)[0],k=1-.86*(x/w)**8
        const pt=(v,d)=>face(x,v,k*d)
        // Stamp the trapezoidal boot recess into the shell itself. The
        // real plate and its glyphs mount on the back of the well; the
        // upper lip projects over it instead of the plate floating on a box.
        const well=rear?smooth((.402-x)/.132):0
        return rear?[pt(y,0),pt(.854,.018),pt(.818,.021),pt(.796,-.010-.068*well),
          pt(.639-.029*well,-.008-.070*well),pt(.598,.002),pt(.584,.017),
          pt(.562,.048),pt(.521,.053),pt(.499,.038),pt(.201,.006),
          pt(.164,.046),pt(.143,-.067)]:
          [[s*x,y,endFace(false,x)],pt(.792-.089*(x/w)**6,-.035),pt(.619,-.043),pt(.587,.014),pt(.563,.076),
            pt(.504,.079),pt(.478,.062),pt(.205,.092),pt(.173,.109),pt(.143,.118),pt(.126,-.081)]
      })
      for(const b of bands){
        const last=rear?3:1
        for(let i=1;i<=last;i++)b[i][1]=Math.min(b[i-1][1]-.012,b[i][1])
      }
      const mats=rear?[paint(1.05),paint(.98),paint(.66),paint(.85),paint(.89),paint(1.03),
        paint(.84),paint(1.02),paint(.66),paint(.88),paint(.96),carbon]:[paint(.99),paint(.94),paint(.97),paint(1.07),paint(.84),
        paint(1.03),null,paint(1.04),paint(.85),carbon]
      gtrEnd(p,s,dir,bands,rear?mats.slice(0,6):mats)
      // Bumper returns fold behind the last body rail at the corners.
      const flank=bands.at(-1),edge=xs.at(-1)
      if(rear){
        // A single cobalt sweep from the boot centre rounds the flank and
        // ends on the open rails at the back of the wheel arch. The old
        // cap and side skin met as two flat walls with a visible corner seam.
        const join=makeRow(tailJoint)
        const between=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
        const to=[join[5],between(join[5],join[6],.15),between(join[5],join[6],.32),
          between(join[5],join[6],.41),between(join[5],join[6],.77),join[6],
          between(join[6],join[7],.07),between(join[6],join[7],.13),between(join[6],join[7],.19),
          between(join[6],join[7],.27),join[7],join[8],join[9]]
        const ends=[2.12,1.94,tailJoint]
        const sideRows=ends.map(z=>{
          const row=makeRow(z),[wz]=interpolate(body,z),u=(2.20-z)/(2.20-tailJoint)
          if(z===tailJoint)return to
          return flank.map(([x,y,d],j)=>{
            if(!j)return row[5]
            const bump=(j===7||j===8?.011:j===9?.001:j===10?-.019:j===11?.005:0)*smooth(u/.24)
            const a=[x+s*(wz-w+bump),y,bent(z,wz)+(d-endFace(true,edge))*(1-u)**2]
            const v=[to[j][0]+s*(wz-interpolate(body,tailJoint)[0]),to[j][1],z]
            return between(a,v,smooth((u-.34)/.66))
          })
        })
        p.sweep([flank,...sideRows],mats.map((_,j)=>j<6?gtrBlue:null))
        p.sweep([...bands,...sideRows].map(row=>row.slice(6)),[gtrBlue,gtrBlue,gtrBlue,gtrBlue,gtrBlue,carbon])
        p.sweep([2.20,...ends].map(z=>makeRow(z)),[null,null,null,null,gtrBlue])
        p.sweep([flank,...sideRows].map((r,i)=>{
          const e=r[12],u=i/ends.length
          return [e,between(e,[join[10][0],join[10][1],e[2]],u)]
        }),[carbon])
      }
      if(!rear){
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
            const pt=[s*wx,y0+(ys[j]-y0)*t,bent(z,wx)+(z0-endFace(false,edge))*(1-u)**2]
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
          [.964,.834,.018],[.946,.794,-.012]],[paint(.91),metal,clear,rubber],black,face)
        for(const [x,r] of [[.463,.066],[.663,.072]]){
          // Twelve facets resolve an individual 13cm projector; the housing
          // and indicator, rather than tiny bulbs, define the silhouette.
          const core=Array.from({length:13},(_,j)=>{
            const a=j*Math.PI/6
            return [[r,.004],[r,.025],[r*.83,.030],[r*.69,.016],[r*.43,.025],[0,.031]]
              .map(([rad,d])=>face(x+rad*Math.cos(a),.723+rad*Math.sin(a),d))
          });p.sweep(core,[rubber,metal,clear,rim,lamp])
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
      }else{
        // A small boot lamp and the taller quarter lens flank the shut.
        // The quarter lens actually rounds the corner and tapers forward
        // on the fender: it still reads as a stop lamp in a 3/4 chase view.
        const cluster=(stations,wrap=false)=>{
          const rows=stations.map(([x,bot,split,top,forward=0])=>{
            const pt=(y,d)=>{const a=face(x,y,d);a[2]-=forward;return a}
            return [pt(bot-.008,-.008),pt(bot,.026),pt(bot+.012,.033),pt(split-.011,.035),
              pt(split,.031),pt(split+.008,.035),pt(top-.006,.029),pt(top,.019),pt(top+.009,-.007)]
          })
          // Smoked ruby lenses, not a flat orange light at rest. A
          // darker top reflector stays independent of the red brake circuit.
          p.sweep(rows,[rubber,trim(0x891624,2),trim(0xc72930,2),red,rubber,
            trim(0xb9c0bd,.32),silver,rubber])
          // Seal the two cut edges, including the forward-pointing return.
          for(const i of [0,rows.length-1]){
            const r=rows[i]
            const inside=r.map(([u,y,z])=>wrap&&i?[u-s*.025,y,z]:[u,y,endFace(true,Math.abs(u))-.014])
            p.sweep([r,inside],Array(8).fill(rubber))
          }
        }
        cluster([[.419,.665,.72,.737],[.47,.647,.732,.771],[.601,.645,.74,.772],[.628,.65,.739,.76]])
        cluster([[.641,.649,.755,.777],[.67,.643,.758,.817],[.811,.648,.764,.838],
          [.906,.656,.767,.827],[.954,.668,.761,.805,.023],[.98,.684,.747,.78,.093],
          [.995,.709,.731,.747,.161]],true)
      }
    }
    // Long straight black race wing, thin twin blade mounts and small
    // upright end fences. All factory aero is removable as one kit cut.
    p.beginWing()
    p.box(carbon,s*.352,.937,1.876,.088,.028,.226)
    const post=x=>[[s*x,.935,1.813],[s*x,1.374,1.963],[s*x,1.381,2.03],[s*x,.935,1.895]]
    p.sweep([post(.345),post(.359)],[rim,carbon,rubber]);p.quad(carbon,...post(.345));p.quad(carbon,...post(.359))
    const foil=[0,.365,.82,1.062].map(x=>{
      const pt=(h,z)=>[s*x,h-.012*x*x,z+.012*x*x]
      return [pt(1.371,1.939),pt(1.392,1.95),pt(1.418,2.197),pt(1.402,2.207),pt(1.371,1.939)]
    });p.sweep(foil,[steel,carbon,rubber,black])
    const wall=x=>[[s*x,1.326,1.915],[s*x,1.452,1.916],[s*x,1.462,2.22],[s*x,1.323,2.22]]
    p.sweep([wall(1.055),wall(1.073)].map(r=>[...r,r[0]]),[rubber,steel,rubber,rubber]);
    p.quad(carbon,...wall(1.055));p.quad(carbon,...wall(1.073));p.endWing()
  }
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
    const y=rear?.868:interpolate(body,-2.036)[1]+.002,z=rear?2.221:-2.036,r=rear?.033:.037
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
  plate(p,.706,2.134)
}
