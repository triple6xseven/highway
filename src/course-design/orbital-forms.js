import {paintOrbitalTransit} from './orbital-evening-transit.js'
import {mountainSampler} from '../touge-track.js'

// The driven ribbon is suspended from the service ring by a visible train of
// magnetic clamps, triangulated chords and docking halls. Only the existing
// static vertex-colour and halo batches are used; none of this is collision.
const C=Object.freeze({
  void:0x151b33,carbon:0x252745,forged:0x403b58,socket:0x554966,
  chrome:0x8293ad,steel:0x5d647f,fog:0x9caec1,ceramic:0xccad8b,
  shell:0xe6c6a2,ochre:0xad592f,amber:0xf5a442,biscuit:0xffd485,
  violet:0xd9a5ff,lilac:0x9879be,cyan:0x8ddedf,ruby:0xf46d5a,ink:0x1e2945,
  cell:0x263e67,gloss:0x4b7194,smoke:0x34445f
})
export const orbitalStyle=Object.freeze({theme:'orbital',accent:C.violet,
  shelf:[C.carbon,C.steel],cliff:[C.void,C.carbon,C.chrome],
  bridge:[C.chrome,C.void,C.amber],bank:-3,standaloneShoulders:true})

export const orbitalScenes=Object.freeze([
  [62,'Helios elevator'],[104,'Helios iris'],[276,'Solar Bank'],
  [470,'Transfer radiator'],[498,'Transfer collar'],[526,'Transfer bridge'],[653,'Switchback Truss'],
  [1067,'Observation Arc'],[1166,'Observation dock'],
  [1304,'Habitat Spiral'],[1460,'Habitat radiator'],[1572,'Crossover Rail'],[1596,'Crossover comms'],
  [1654,'Crossover Rail'],[1931,'Terminator Sweep'],[2040,'Terminator repeater'],
  [2217,'Return Spine'],[2288,'Return Spine'],[2364,'Arrival clamps']
].map(([s,name])=>Object.freeze({s,name})))

const TAU=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i])
const scale=(a,k)=>a.map(v=>v*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>scale(a,1/Math.hypot(...a))

const font={
  A:[[.1,.07,.5,.92],[.5,.92,.9,.07],[.23,.38,.76,.38]],
  E:[[.14,.08,.14,.92],[.14,.92,.9,.92],[.14,.52,.76,.52],[.14,.08,.9,.08]],
  H:[[.14,.08,.14,.92],[.86,.08,.86,.92],[.14,.48,.86,.48]],
  I:[[.21,.08,.79,.08],[.5,.08,.5,.92],[.21,.92,.79,.92]],
  L:[[.15,.92,.15,.08],[.15,.08,.88,.08]],
  N:[[.12,.08,.12,.92],[.12,.92,.88,.08],[.88,.08,.88,.92]],
  O:[[.29,.08,.71,.08],[.71,.08,.88,.25],[.88,.25,.88,.75],[.88,.75,.71,.92],[.71,.92,.29,.92],[.29,.92,.12,.75],[.12,.75,.12,.25],[.12,.25,.29,.08]],
  R:[[.13,.08,.13,.92],[.13,.92,.7,.92],[.7,.92,.88,.74],[.88,.74,.7,.54],[.7,.54,.13,.54],[.53,.54,.91,.08]],
  S:[[.89,.92,.25,.92],[.25,.92,.10,.75],[.10,.75,.25,.55],[.25,.55,.73,.47],[.73,.47,.89,.26],[.89,.26,.72,.08],[.72,.08,.1,.08]],
  U:[[.12,.92,.12,.25],[.12,.25,.29,.08],[.29,.08,.71,.08],[.71,.08,.88,.25],[.88,.25,.88,.92]],
  V:[[.1,.92,.5,.08],[.5,.08,.9,.92]],
  1:[[.28,.68,.5,.92],[.5,.92,.5,.08],[.25,.08,.76,.08]],
  4:[[.72,.08,.72,.92],[.72,.92,.12,.34],[.12,.34,.92,.34]]
}

export function* paintOrbitalSteps(first,end,width,api,pause){
  const {anchor,v,tri,glow,tougeGrade}=api
  const route=mountainSampler(14),edge=5.2*width
  // Scenery follows canonical bank regardless of driving direction. Horizontal
  // metres stay horizontal, and headings and grades belong only to the route.
  const roll=s=>Math.tan(route?.bank?.(s)??0)
  let grade=0,station=first
  const at=s=>{anchor(s);station=s;grade=tougeGrade(s)}
  const p=(a,c,b=1)=>v(a[0]/width,a[1]-grade*a[2],a[2],c,b)
  const g=(a,c,r)=>glow(a[0]/width,a[1]-grade*a[2],a[2],c,r)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(a,b,c,d,ink,bright=1)=>q(p(a,ink,.90*bright),p(b,ink,bright),p(c,ink,1.08*bright),p(d,ink,.985*bright))
  const fan=a=>{for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  const join=(a,b)=>{for(let i=0;i<a.length;i++){const j=(i+1)%a.length;q(a[i],a[j],b[j],b[i])}}
  function linear(a,b,from,to,ink,top=ink,cap=true){
    const f=unit(sub(b,a)),u=unit(cross(f,Math.abs(f[1])>.9?[1,0,0]:[0,1,0]))
    const y=unit(cross(f,u)),r=[add(u,y),sub(y,u),scale(add(u,y),-1),sub(u,y)]
    const ring=(point,w)=>r.map((d,i)=>p(add(point,scale(d,w*.5)),i<2?top:ink,.79+i*.11))
    const A=ring(a,from),B=ring(b,to)
    join(A,B);if(cap){q(...A);q(...B)}
  }
  const beam=(a,b,w,ink,top=ink,cap=true)=>linear(a,b,w,w,ink,top,cap)
  const foot=(x,y,z=0)=>[x,y+x*roll(station+z),z]
  const profile=(x,y,w,h,t)=>[[x-w/2+t,y-h/2],[x+w/2-t,y-h/2],[x+w/2,y-h/2+t],
    [x+w/2,y+h/2-t],[x+w/2-t,y+h/2],[x-w/2+t,y+h/2],[x-w/2,y+h/2-t],[x-w/2,y-h/2+t]]
  function shell(rows,ink,skirt){
    let prev=null
    for(const [z,xy] of rows){
      const next=xy.map(([x,y],i)=>p([x,y,z],i===3||i===4?ink:skirt,.76+.18*Math.sin(i*.724+.62)))
      if(prev)join(prev,next);else fan(next)
      prev=next
    }
    fan(prev)
  }
  function block(x,y,z,w,h,d,t,ink,skirt){
    const shellFace=profile(x,y,w,h,t)
    shell([[z-d*.5,shellFace],[z+d*.5,shellFace]],ink,skirt)
  }
  function strip(from,to,interval,shape){
    const start=Math.max(first,from),stop=Math.min(end,to)
    if(stop<=start)return
    let prev
    for(let s=start;;){
      at(s)
      const r=roll(s),row=shape(s).map(([x,y,c])=>p([x,y+r*x,0],c))
      if(prev)for(let i=0;i<row.length-1;i++)q(prev[i],row[i],row[i+1],prev[i+1])
      if(s===stop)break
      prev=row;s=Math.min(stop,(Math.floor(s/interval)+1)*interval)
    }
  }
  function* on(s,draw){if(s>=first&&s<end){if(pause?.())yield;at(s);draw(s)}}
  const rail=s=>.67-.23*clamp((s-770)/100,0,1)*clamp((1090-s)/75,0,1)
  const inkstripe=(x,y,z,w,h,c)=>{
    face([x-w*.5,y,z],[x+w*.5,y,z],[x+w*.5,y+h,z],[x-w*.5,y+h,z],c)
  }
  function lettering(word,x,y,z,cap,back=false){
    const w=cap*.61,step=w+cap*.24
    let sx=x-(word.length*step-cap*.24)*.5
    for(const ch of word){
      for(const [a,b,c,d] of font[ch]??[]){
        const X=t=>back?2*x-sx-t*w:sx+t*w
        const ax=X(a),ay=y+cap*b,bx=X(c),by=y+cap*d,k=cap*.047/Math.hypot(bx-ax,by-ay)
        const dx=(ay-by)*k,dy=(bx-ax)*k
        face([ax+dx,ay+dy,z],[ax-dx,ay-dy,z],[bx-dx,by-dy,z],[bx+dx,by+dy,z],C.biscuit)
      }
      sx+=step
    }
  }
  function plate(word,x,y,z,w,cap=1.6){
    block(x,y+cap*.50,z,w,cap*1.50,.54,.27,C.steel,C.carbon)
    for(const k of [-1,1]){
      lettering(word,x,y,z+k*.29,cap,k>0)
      inkstripe(x-w*.455,y+.11,z+k*.30,w*.05,cap*.74,C.ochre)
    }
  }

  // Continuous stepped upper skin, translucent-looking low accent rails and
  // a separate thin lower chord; the chassis has genuine open void beneath it.
  for(const k of [-1,1]){
    if(pause?.())yield
    strip(first,end,8,()=>[[k*(edge-.012),-.075,C.carbon],[k*(edge+.24),-.075,C.steel],
      [k*(edge+.94),-.14,C.chrome],[k*(edge+1.44),-.41,C.forged],[k*(edge+1.20),-.70,C.void]])
    if(pause?.())yield
    strip(first,end,8,s=>{const h=rail(s);return [[k*(edge+1.17),h-.075,C.lilac],
      [k*(edge+1.22),h,C.violet],[k*(edge+1.33),h+.025,C.fog],[k*(edge+1.43),h-.08,C.forged]]})
    if(pause?.())yield
    strip(first,end,12,()=>[[k*(edge+1.96),-3.00,C.void],[k*(edge+2.10),-2.85,C.steel],
      [k*(edge+1.78),-2.60,C.chrome],[k*(edge+1.56),-2.76,C.carbon]])
    for(let s=Math.ceil(first/12)*12;s<end;s+=12){
      if(pause?.())yield
      at(s)
      const x=k*(edge+1.27),h=rail(s)
      face(foot(x,-.17,-.37),foot(x,h,-.14),foot(x,h,.06),foot(x,-.17,.30),C.chrome)
      if(s+12<=end){
        const edgeOut=k*(edge+1.93),zig=s%24===0
        beam(foot(x,-.33,zig?1.0:11.2),foot(edgeOut,-2.78,zig?10.42:1.33),.18,C.forged,C.steel,false)
      }
      if(s%36===0){
        // Ceramic-capped clamp plate. One bright contact, no artificial halo curtain.
        const x0=k*(edge+1.26),x1=k*(edge+2.22)
        face(foot(x0,.10,-.62),foot(x1,-1.34,-.81),foot(x1,-1.49,.77),foot(x0,.11,.63),C.forged)
        face(foot(x0,.11,-.48),foot(x1,-1.31,-.64),foot(x1,-1.35,-.24),foot(x0,.12,-.11),C.ochre)
        face(foot(x0,.11,.26),foot(x1,-1.32,.22),foot(x1,-1.38,.63),foot(x0,.12,.56),C.amber)
        if((s%108===0&&k>0)||(s%108===36&&k<0))g(foot(x0,h-.23,-.27),C.amber,1.20)
      }
    }
  }

  function annulus(x,y,z,r,thick,D,angle,length,n,accent,twist=0){
    let prev
    for(let i=0;i<=n;i++){
      const a=angle+length*i/n,c=Math.cos(a),s=Math.sin(a),Z=z+twist*s
      const row=[p([x+r*c,y+r*s,Z-D],accent,i%3===0?1.12:.84),
        p([x+(r-thick)*c,y+(r-thick)*s,Z-D],C.chrome),
        p([x+(r-thick)*c,y+(r-thick)*s,Z+D],C.void),
        p([x+r*c,y+r*s,Z+D],C.steel)]
      if(prev)join(prev,row);else q(...row)
      prev=row
    }
    q(...prev)
  }
  function supports(k,reach,slope,tall){
    const x=k*(edge+reach),dx=k*2.9
    for(const z of [-3.6,4.0]){
      linear(foot(k*(edge+1.51),-.89,z+.3),[x+dx,-3,z],1.15,.88,C.carbon,C.steel)
      linear([x+dx,-3,z],[x+slope,tall,z+.63],1.74,.61,C.forged,C.chrome)
    }
    beam([x+dx,-1.9,-4.75],[x+dx,-1.46,4.95],.76,C.forged,C.steel,false)
    beam([x+dx,1.6,-4.13],[x+slope,tall*.76,4.87],.36,C.carbon,C.chrome)
    return x
  }
  yield* on(62,()=>{
    const k=1,x=supports(k,5.3,-1.9,19.5)
    // Split folding elevator knuckle and protective glazed lift opening. The
    // tall diagonal reaches *vertically*, not as a barrier across the road.
    linear([x+2.63,-1.3,-3.96],[x-3.42,20.05,-3.70],2.65,1.57,C.ochre,C.shell)
    beam([x+2.61,1.18,-5.30],[x-2.85,18.75,-4.48],.28,C.ochre,C.biscuit,false)
    linear([x-3.36,20,-3.7],[x+6.6,31.0,2.1],1.59,.66,C.forged,C.chrome)
    beam([x+6.55,30.9,2.05],[x+7.13,39.4,6],.15,C.steel,C.ochre)
    annulus(x+1.1,13.7,-.9,4.80,.65,1.49,.41,TAU-.75,12,C.ceramic)
    beam([x-4.9,13.7,1],[x+6.9,13.7,1],.78,C.carbon,C.steel)
    beam([x+2.05,7.23,-2.62],[x+3.46,7.23,-6.69],.53,C.void,C.steel,false)
    plate('HELIOS 14',x+3.38,6.52,-6.76,12.7,1.59)
    g([x-3.5,19.77,-4.2],C.amber,2.71)
    g([x+6.52,31,2.05],C.violet,1.78)
  })
  yield* on(104,()=>{
    const x=edge+5.9
    linear(foot(edge+1.42,-.97,1.08),[x+1.75,9.2,0],1.42,.84,C.forged,C.chrome)
    annulus(x+2,11.64,1.03,5.2,.51,.73,.66,5.6,10,C.chrome)
    annulus(x+5.6,10.96,2.0,4.1,.38,.45,.9,4.66,6,C.ceramic)
    beam([x+2.04,11.6,1],[x+6.36,11,2],.54,C.ochre,C.amber)
    g([x+6.39,10.99,1.36],C.amber,1.89)
  })

  function panel(x,y,z,k,L,W,dip,ink=C.cell){
    // Visible from the forward chase camera: roll across the wing and pitch
    // the visible cells above the road's horizon, rather than a flat card.
    const P=(u,a,d=0)=>[x+k*u,y+.30*u+dip*a+d,z+a+.105*u]
    const lo=-W*.5,hi=W*.5
    for(const [a,b] of [[lo,-.34],[.36,hi]]){
      face(P(.46,a),P(L,a),P(L,b),P(.46,b),C.steel)
      for(let j=0;j<4;j++){
        const f=.61+(L-.9)*j/4,r=f+(L-.9)/4-.22
        face(P(f,a+.18,.027),P(r,a+.18,.027),P(r,b-.18,.027),P(f,b-.18,.027),j%3===1?C.gloss:ink)
        face(P(f,a+.20,.043),P(r,a+.20,.043),P(r,a+.25,.043),P(f,a+.25,.043),C.fog)
      }
      beam(P(.43,a),P(L,a),.077,C.steel,C.shell,false)
      beam(P(.43,b),P(L,b),.082,C.steel,C.chrome,false)
    }
    const root=P(-.58,0)
    beam(root,P(L+.50,0),.32,C.carbon,C.ochre)
    return root
  }
  function array(k,reach,level,spread){
    const x=k*(edge+reach),base=[x,-1.83,-2.61],tip=[x-k*2.1,level+spread+4.0,1.52]
    linear(foot(k*(edge+1.01),-1.10,-4.72),base,1.41,.84,C.forged,C.chrome)
    linear(base,tip,1.62,.49,C.carbon,C.chrome)
    for(const [y,z,L,W,d] of [[level,1.3,17.1,12.4,.42],[level+spread,-.8,14.9,10.2,.60]]){
      const root=panel(x,y,z,k,L,W,d)
      // Meet the raked stanchion at the actual wing root elevation, rather
      // than keeping both brackets in an unrelated vertical plane.
      const t=clamp((root[1]-base[1])/(tip[1]-base[1]),0,1)
      beam(add(base,scale(sub(tip,base),t)),root,.52,C.ochre,C.amber)
    }
    annulus(x,level+1.08,-1.9,2.28,.49,.59,0,TAU,8,C.ceramic)
    g(tip,C.amber,1.91)
  }
  yield* on(276,()=>array(-1,8.5,4.32,6.45))
  yield* on(1460,()=>array(1,9.8,3.8,4.8))
  yield* on(1931,()=>array(1,6.8,4.4,6.0))
  yield* on(2040,()=>array(-1,10.2,-1.75,5.5))

  function lintel(k,tall,suffix=false){
    const x=k*(edge+3.1)
    // Steel foundation and reverse truss brace, outside normal tyre width.
    linear(foot(x+k*2.2,-1.42,-3.34),[x,tall-1.2,-1.33],2.12,1.02,C.forged,C.chrome)
    linear(foot(x-k*1.18,-1.53,3.87),[x,tall-1.55,-1.14],1.22,.71,C.void,C.steel)
    beam([x,tall-1.57,-1.26],[-x*.65,tall+.49,1.27],1.18,C.forged,C.chrome)
    beam([x,tall-2.22,-1.34],[-x*.46,tall-.22,1.20],.14,C.ochre,C.biscuit,false)
    for(const t of [.18,.47,.68]){
      const a=t*.95,b=a+.21
      linear([x*(1-1.53*a),tall-2.05+a*2.02,-1.31+a*2.42],[x*(1-1.58*b),tall-1.36+b*2.04,-1.29+b*2.29],.24,.23,C.steel,C.chrome,false)
    }
    block(x+k*1.22,8.64,-1.66,2.56,2.48,1.96,.28,suffix?C.ochre:C.ceramic,C.forged)
    g([x+k*.6,tall-2.10,-1.87],suffix?C.violet:C.amber,2.12)
  }
  yield* on(470,()=>{
    // An outboard heat exchanger balances the transfer collar on the
    // inside of the bank. Hinge and braces are bolted to the deck; keep
    // the cut-out beside Earth clear, rather than adding another gantry.
    const base=foot(-edge-1.42,-.95,0),hinge=[-edge-5.2,6.85,-.37]
    linear(base,hinge,1.46,1.10,C.forged,C.chrome)
    linear(foot(-edge-1.6,-1.44,4.4),hinge,1.19,.70,C.carbon,C.chrome)
    const panel=(u,v)=>[hinge[0]-.67*u+.82*v,hinge[1]+u*.72+v*.32,hinge[2]+.12*u+.54*v]
    beam(panel(0,-4),panel(0,4.9),.80,C.ochre,C.ceramic)
    beam(panel(0,0),panel(21.3,0),.48,C.forged,C.chrome)
    for(let i=0;i<4;i++){
      const lo=.8+i*5.15,hi=lo+4.65,W=4.3-.43*i
      for(const k of [-1,1]){
        const a=k*.28,b=k*W
        // One surface, not coplanar decals. Only the two exposed tips
        // carry a ceramic cap; the inner fins reveal the dark backing.
        const cap=i===0||i===3,cut=cap?hi-.32:hi
        const hue=i%2?C.cell:C.gloss
        const A=p(panel(lo,a),hue,.9),B=p(panel(cut,a),hue),C0=p(panel(cut,b),hue,1.08),D=p(panel(lo,b),hue,.98)
        q(A,B,C0,D)
        if(cap)q(B,p(panel(hi,a),C.ceramic),p(panel(hi,b),C.ceramic),C0)
      }
    }
    g(panel(21.3,0),C.amber,1.75)
  })
  yield* on(498,()=>{
    const x=edge+7.6,y=12.02
    // Visually a sliced industrial rotor: the low approach lugs are outside
    // the deck and the open-top entry hoop reaches across well above tyres.
    annulus(x,y,-1.30,17.4,1.66,1.13,-.65,3.54,16,C.ceramic,5.6)
    annulus(x+.50,y+.15,3.70,16.5,.57,.60,-.60,3.44,12,C.lilac,5.22)
    for(const a of [-.42,.23,.95,1.71,2.38]){
      const X=x+16.9*Math.cos(a),Y=y+16.9*Math.sin(a),Z=5.52*Math.sin(a)
      beam([X,Y,Z-1.42],[X+.61,Y+.23,Z+4.12],.55,C.void,C.chrome,false)
    }
    const xx=x+13.82
    linear(foot(edge+1.33,-1.62,-2.16),[xx,2.65,-4.41],1.53,.81,C.carbon,C.chrome)
    linear(foot(edge+2.10,-3.30,6.49),[xx,5.25,.25],1.06,1.36,C.forged,C.ochre)
    beam([xx,2.66,-3.99],[xx+4.83,6.96,-3.54],.94,C.chrome,C.shell)
    g([xx+4.73,6.94,-4.14],C.amber,2.3)
  })
  yield* on(526,()=>lintel(1,16.9,true))
  yield* on(653,()=>lintel(-1,13.4,true))
  yield* on(1572,()=>lintel(-1,16.2))
  yield* on(1596,()=>{
    const x=edge+12.47,y=17.42
    const n=unit([-.38,.20,-.94]),right=unit(cross(n,[0,1,0])),up=cross(right,n)
    const a=([u,v,s])=>add([x,y,.9],add(add(scale(right,u),scale(up,v)),scale(n,s)))
    const row=(r,z,c)=>Array.from({length:14},(_,i)=>{
      const t=TAU*i/14
      return p(a([r*Math.cos(t),r*.78*Math.sin(t),z]),c,.83+.17*Math.sin(t+.62))
    })
    for(const d of [-3.34,4.76]){
      const stem=[x+(d<0?3.7:-3.7),-2.67,d]
      linear(foot(edge+1.20,-1.22,d+1.42),stem,1.09,.86,C.forged,C.chrome)
      linear(stem,a([d*.27,-1.00,-2.96]),1.52,.62,C.carbon,C.chrome)
    }
    const rear=row(2.42,-3.31,C.carbon),bell=row(5.35,-1.72,C.steel)
    const lip=row(7.84,.12,C.chrome),rim=row(8.13,.37,C.ceramic)
    join(rear,bell);join(bell,lip);join(lip,rim);fan(rear)
    const focus=a([.33,.16,4.78])
    for(const t of [.45,2.66,4.64])
      beam(a([7.21*Math.cos(t),5.78*Math.sin(t),.1]),focus,.16,C.steel,C.chrome,false)
    beam(a([.30,.18,4.43]),a([.35,.20,5.25]),.58,C.shell,C.ochre)
    const needle=[x+7.95,21.64,4.41]
    beam([x+4.72,-2.41,6.54],needle,.38,C.forged,C.chrome)
    g(a([.34,.16,5.20]),C.cyan,2.05)
    g(needle,C.ruby,1.81)
  })
  yield* on(1654,()=>lintel(1,14.6,true))

  function dock(k,reach,prominence){
    const x=k*(edge+reach),z=0,w=prominence?20.2:13.9,y=prominence?7.31:5.52,h=prominence?9.8:7.18
    // Pressure roof with four distinct terraces, windows wrapped around the
    // front bulkhead, and genuinely separate outriggers under the hull.
    for(const d of [-8.85,6.4]){
      linear(foot(k*(edge+1.29),-.87,d+.5),[x,-2.55,d],1.09,.73,C.void,C.chrome)
      beam([x,-2.77,d],[x-k*2.48,y-.36,d-2.19],.74,C.carbon,C.steel)
    }
    const rows=[[-10.8,.65],[-8.75,.97],[-1.85,1],[5.3,.88],[8.46,.63]]
    const skin=(offset,portion,stroke)=>shell(rows.map(([Z,scale])=>[z+Z,profile(x+offset,y+portion,w*scale,h*stroke*scale,1.28)]),C.shell,C.ceramic)
    skin(0,0,1)
    // A terraced upper service collar, narrower than the central habitat.
    shell([[-10.85,profile(x,y+.72,w*.54,h*.42,.51)],[-8.91,profile(x,y+.72,w*.85,h*.42,.52)],
      [5.36,profile(x,y+.76,w*.77,h*.42,.58)],[7.94,profile(x,y+.81,w*.53,h*.42,.36)]],C.ink,C.smoke)
    for(let j=0;j<6;j++){
      const z0=-8.69+j*2.15,kx=x+k*(w*.493)
      const dx=j<3?.07:j>4?-.24:-.15
      face([kx,y-.32,z0],[kx+k*dx,y-.32,z0+1.27],[kx+k*dx,y+.98,z0+1.27],[kx,y+.98,z0],C.ink)
    }
    const fw=w*.36,fz=-10.89
    if(prominence){
      // A docking bulkhead, not a featureless pressure cap: dark inset and
      // insulated cheeks, amber traffic stencils and a split crew window.
      block(x,y+.24,fz,w*.46,h*.56,.35,.74,C.steel,C.carbon)
      for(const k of [-1,1]){
        const A=x+k*w*.238,B=x+k*w*.294,Y=y-h*.255
        face([A,Y,fz],[B,Y+.29,fz],[B,y+h*.172,fz],[A,y+h*.253,fz],C.ochre)
        face([A+(.07*k),Y+.20,fz-.061],[B,Y+.49,fz-.061],[B,Y+.68,fz-.061],[A+(.07*k),Y+.39,fz-.061],C.shell)
        inkstripe(x+k*fw*.25,y-h*.13,fz-.207,fw*.43,h*.039,C.fog)
      }
    }
    const front=fz-(prominence?.19:0)
    inkstripe(x,y-.02,front,fw,h*.23,C.ink)
    for(let j=-2;j<=2;j++)inkstripe(x+j*fw*.184,y+.19,front-.021,fw*.138,h*.149,j===0?C.biscuit:C.gloss)
    inkstripe(x,y+h*.34,fz-.042,w*.31,.19,C.ochre)
    const r=prominence?3.58:2.7
    annulus(x+k*(w*.41),y+.32,-5.46,r,.49,.85,.58,TAU-1.15,10,C.chrome)
    if(prominence){
      panel(x+k*3.5,y-h*.20,3.84,k,12.3,7.4,.50)
      plate('HELIOS',x-k*(w*.49),y+h*.45,-5.50,w*.40,1.07)
    }
    g([x-k*fw*.45,y+h*.40,-10.9],C.amber,2.20)
  }
  for(const s of [812,1808])yield* on(s,()=>paintOrbitalTransit(s,edge,{foot,beam,linear,p,q,fan,face}))
  yield* on(1067,()=>dock(1,18,false))
  yield* on(1166,()=>dock(-1,11.8,false))
  yield* on(1304,()=>dock(1,14.8,true))
  yield* on(2217,()=>dock(-1,13.2,true))

  yield* on(2288,()=>{
    lintel(1,17.2)
    const x=-edge-5.50
    linear(foot(x,-1.83,-3.14),[x,13.69,-.87],1.42,.55,C.carbon,C.chrome)
    plate('RETURN',x,9.24,-1.21,12.4,1.83)
    beam([x,13.63,-.88],[x+5.3,15.89,-.62],.32,C.chrome,C.lilac)
    g([x+5.33,15.9,-.66],C.violet,1.79)
  })
  yield* on(2364,()=>{
    for(const k of [-1,1]){
      const x=k*(edge+2.3),y=k>0?5.3:4.85
      linear(foot(x,-.97,-.39),[x,y,.61],.77,.37,C.steel,C.chrome)
      block(x,y,.49,1.28,.48,.95,.16,C.ceramic,C.forged)
      g([x,y+.20,.02],k>0?C.amber:C.violet,1.0)
    }
  })
}
