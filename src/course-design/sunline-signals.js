// Sunline's roadside identity: five original analog signs, cut in the
// normal shoulder batch. No font, texture, display pass or scene objects.
const signs=[[99,1,'fm'],[440,-1,'a'],[900,1,'arcade'],[1538,-1,'live'],[2070,-1,'b']]
const C={ink:0x201c3a,deep:0x291e48,plum:0x4c2856,ceramic:0x743c72,cream:0xffe6ca,
  coral:0xff9a9f,magenta:0xe756a6,cyan:0x7be6ed,seafoam:0xa2decc,steel:0x536d8f,
  shell:0xbd8aae,amber:0xffbf94}

// Square-stroke neon tubes, hand drawn on a small normalized grid. The
// typeset strokes are thin front facets, not extra light points.
const h=(y,a=.07,b=.93)=>[a,y,b,y]
const d=(x,a=.09,b=.91)=>[x,a,x,b]
const glyph={
  A:[[.06,.08,.48,.93],[.48,.93,.91,.08],h(.38,.22,.75)],
  B:[d(.10),[.10,.91,.65,.91],[.65,.91,.84,.76],[.84,.76,.65,.53],h(.53,.10,.65),
    [.65,.53,.90,.34],[.90,.34,.68,.09],h(.09,.10,.68)],
  C:[[.89,.83,.72,.92],h(.92,.26,.72),[.26,.92,.10,.73],d(.10,.27,.73),[.10,.27,.26,.08],h(.08,.26,.72),[.72,.08,.89,.17]],
  D:[d(.10),h(.91,.10,.61),[.61,.91,.87,.70],d(.87,.30,.70),[.87,.30,.61,.09],h(.09,.10,.61)],
  E:[d(.10),h(.91),h(.50,.10,.76),h(.09)],F:[d(.10),h(.91),h(.50,.10,.74)],
  I:[h(.91,.21,.79),d(.5),h(.09,.21,.79)],L:[d(.11),h(.09,.11,.95)],
  M:[d(.09),d(.91),[.09,.91,.50,.42],[.50,.42,.91,.91]],N:[d(.10),d(.90),[.10,.91,.90,.09]],
  O:[h(.91,.26,.74),h(.09,.26,.74),d(.10,.26,.74),d(.90,.26,.74),[.26,.91,.10,.74],
    [.74,.91,.90,.74],[.10,.26,.26,.09],[.90,.26,.74,.09]],
  R:[d(.10),h(.91,.10,.68),[.68,.91,.88,.73],[.88,.73,.68,.52],h(.52,.10,.68),[.50,.52,.94,.10]],
  S:[h(.92,.24,.89),[.24,.92,.09,.72],[.09,.72,.23,.55],[.23,.55,.72,.47],[.72,.47,.91,.28],[.91,.28,.74,.09],h(.09,.10,.74)],
  U:[d(.10,.26,.91),d(.90,.26,.91),[.10,.26,.25,.09],h(.09,.25,.75),[.75,.09,.90,.26]]
}

export function paintSunlineSignals(first,end,width,api){
  const {anchor,box,v,tri,glow,isTunnel}=api
  let X=0,Z=0,tilt=0,cos=1,lift=0
  const p=(x,y,z,c,t=1)=>v((X+x*cos-z*tilt)/width,y+lift,Z+x*tilt+z*cos,c,t)
  const block=(x,y,z,w,H,D,c)=>box(x/width,y,z,w/width,H,D,c)
  const lamp=(x,y,z,c,r)=>glow((X+x*cos-z*tilt)/width,y+lift,Z+x*tilt+z*cos,c,r)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(points,z,c,t=1)=>points.map(([x,y])=>p(x,y,z,c,t))
  function polygon(points,z,c,t){
    const a=face(points,z,c,t)
    for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])
    return a
  }
  function rect(left,bottom,right,top,z,c,t){q(...face([[left,bottom],[right,bottom],[right,top],[left,top]],z,c,t))}
  function bar(x,y,u,w,weight,z,c){
    const dx=u-x,dy=w-y,k=weight*.50/Math.hypot(dx,dy),a=-dy*k,b=dx*k
    q(...face([[x+a,y+b],[x-a,y-b],[u-a,w-b],[u+a,w+b]],z,c))
  }
  function text(word,y,cap,z,c,center=0){
    const w=cap*.67,gap=cap*.15,space=cap*.42
    const advance=k=>k===' '?space:w+gap
    const total=[...word].reduce((n,k)=>n+advance(k),-gap)
    let x=center-total*.5
    for(const k of word){
      if(k!==' ')for(const [a,b,d,e] of glyph[k])bar(x+a*w,y+b*cap,x+d*w,y+e*cap,cap*.106,z,c)
      x+=advance(k)
    }
  }
  function housing(w,y,H,z,cut,light){
    const a=-w*.5,b=w*.5,Y=y+H
    const path=[[a+cut,y],[b-cut,y],[b,y+cut],[b,Y-cut],[b-cut,Y],[a+cut,Y],[a,Y-cut],[a,y+cut]]
    const front=polygon(path,z,C.ink),rear=polygon(path,z+.68,C.deep)
    for(let i=0;i<8;i++){const j=(i+1)%8;q(front[i],rear[i],rear[j],front[j])}
    for(const i of [1,2,3,4,5,6]){
      const [x0,y0]=path[i],[x1,y1]=path[(i+1)%8]
      bar(x0,y0,x1,y1,.083,z-.022,light)
    }
    rect(a+cut*.55,y+.15,b-cut*.55,y+.28,z-.019,C.plum)
  }
  function plinth(k,length=4){
    // Attach every display to the edge of the causeway with a separate
    // cantilever. Its near edge is 10.42 m out from the running surface.
    const edge=10.42,outer=Math.abs(X)+length*.5
    block(k*(edge+outer)*.5,-.47,Z,outer-edge,.82,4.4,C.deep)
    block(k*(edge+outer)*.5,-.01,Z,outer-edge,.11,4.08,C.ceramic)
    block(k*(edge+.68),-1.10,Z,.76,1.35,3.8,C.plum)
  }
  function dial(x,y,r,z,c){
    const border=[],inner=[]
    for(let i=0;i<10;i++){
      const t=i*Math.PI/5
      border.push(p(x+Math.cos(t)*r,y+Math.sin(t)*r,z,c,.98))
      inner.push(p(x+Math.cos(t)*r*.77,y+Math.sin(t)*r*.77,z-.015,C.ink))
    }
    for(let i=0;i<10;i++){const j=(i+1)%10;q(border[i],border[j],inner[j],inner[i])}
    bar(x,y,x+r*.40,y+r*.48,.065,z-.034,c)
  }
  function fm(){
    plinth(1,9)
    // Elevate the dial above Prism Gate; the ground-level version is
    // completely occluded from the start by the arch and capsule hotel.
    for(const x of [-4.48,4.48]){
      block(X+x,.51,Z,1.33,1.05,1.57,C.plum)
      block(X+x,7.88,Z,.46,15.77,.84,C.deep)
      bar(x-.19,1.07,x-.19,15.63,.115,-.29,C.ceramic)
    }
    for(let i=0;i<3;i++){
      const a=3.0+i*4.2,b=a+3.62
      bar(-4.52,a,4.52,a,.16,-.17,C.plum)
      bar(i%2?-4.44:4.44,a,i%2?4.44:-4.44,b,.20,-.16,C.ceramic)
    }
    lift=14
    housing(12.4,1.62,3.48,-.25,.48,C.coral)
    text('SUNLINE FM',3.08,1.43,-.29,C.cream)
    dial(-4.83,2.38,.36,-.29,C.cyan)
    rect(-4.22,2.26,4.83,2.52,-.30,C.deep)
    for(let i=0;i<18;i++){
      const x=-4.06+i*.515,weight=i%4===0?.12:.07
      rect(x,2.285,x+weight,i%4===0?2.54:2.43,-.33,i===11?C.coral:C.steel)
    }
    rect(1.61,2.20,1.67,2.61,-.36,C.cream)
    // Three unequal, swept radiator blades leave the title silhouette free.
    for(let i=0;i<3;i++){
      const x=-3.6+3.45*i,y=6.9+i*.62
      polygon([[x-.69,5.24],[x+.33,5.24],[x+1.23,y],[x+.72,y]],.02,C.ceramic)
      bar(x+.24,5.34,x+1.04,y-.13,.11,-.03,i===1?C.cyan:C.coral)
    }
    lamp(-5.4,4.98,-.31,C.coral,1.65);lamp(5.4,4.98,-.31,C.cyan,1.31)
    lift=0
  }
  function side(k,which){
    const a=which==='A',ink=a?C.magenta:C.seafoam
    plinth(k,9)
    block(X-3.35,1.25,Z,.39,2.5,.71,C.plum);block(X+3.35,1.25,Z,.42,2.5,.71,C.deep)
    housing(10.3,2.20,2.74,-.35,a?.72:.58,ink)
    text('SIDE '+which,3.02,1.40,-.41,C.cream,a?.33:-.36)
    if(a){
      polygon([[-3.97,3.20],[-3.97,4.20],[-3.16,3.70]],-.41,ink)
      for(let i=0;i<5;i++)rect(-2.87+i*.24,2.68,-2.74+i*.24,2.77,-.411,i<3?C.shell:ink)
    }else{
      for(let i=0;i<5;i++){
        const x=2.90+i*.25,y=3.12+[.52,.88,.62,.40,.71][i]
        rect(x,3.12,x+.10,y,-.42,ink)
      }
      bar(-3.2,2.76,3.78,2.76,.057,-.41,C.amber)
    }
    lamp(a?-4.37:4.41,4.62,-.43,ink,1.19)
  }
  function arcade(){
    plinth(1,13)
    housing(12.8,.31,5.35,-.64,.70,C.cyan)
    rect(-5.94,.97,5.94,3.27,-.666,C.steel)
    for(let i=0;i<4;i++){
      const x=-4.15+2.76*i
      rect(x-1.1,1.05,x+1.10,3.17,-.68,i%2?C.deep:C.plum)
      polygon([[x-.63,1.13],[x+.58,1.13],[x+.58,2.73],[x+.31,3.02],[x-.58,3.02],
        [x-.69,2.53]],-.70,C.ink)
      rect(x-.40,2.15,x+.39,2.54,-.74,i%2?C.coral:C.cyan,.67)
      rect(x-.42,1.77,x+.41,1.86,-.74,C.ceramic)
      bar(x+1.33,1.04,x+1.33,3.28,.074,-.74,C.cyan)
    }
    bar(-5.76,3.40,5.76,3.40,.11,-.74,C.cyan)
    text('ARCADE',3.91,1.18,-.76,C.cream)
    for(const x of [-4.95,4.95])lamp(x,3.39,-.78,C.cyan,1.32)
  }
  function live(){
    plinth(-1,9)
    block(X-2.52,3.31,Z,.74,6.65,1.14,C.ceramic)
    block(X+2.43,2.04,Z,.75,4.09,.92,C.deep)
    housing(8.43,2.43,2.59,-.34,.32,C.coral)
    text('ON AIR',3.04,1.31,-.40,C.cream)
    for(let i=0;i<3;i++)rect(-3.32,2.84+i*.16,-2.89,2.90+i*.16,-.42,C.coral)
    polygon([[-3.69,5.54],[-1.42,5.54],[-2.25,8.52],[-2.48,8.52]],-.14,C.plum)
    bar(-2.28,5.59,-2.35,8.45,.117,-.18,C.coral)
    for(let i=0;i<3;i++){
      const y=5.52+i*.81,w=1.42-i*.34
      bar(-2.36-w,y,-2.36+w,y,.109,-.20,C.ceramic)
    }
    lamp(-2.35,8.50,-.21,C.magenta,1.05);lamp(3.43,4.81,-.44,C.coral,1.12)
  }
  for(const [s,k,role] of signs){
    if(s<first||s>=end||isTunnel?.(s))continue
    anchor(s)
    X=k*(role==='arcade'?20.8:role==='fm'?21.5:18.9)
    Z=0;tilt=-k*.28;cos=Math.sqrt(1-tilt*tilt)
    if(role==='fm')fm()
    else if(role==='arcade')arcade()
    else if(role==='live')live()
    else side(k,role.toUpperCase())
  }
}
