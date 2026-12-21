// Original Sunline forms. The opaque vertices and sparse point lamps go
// into the normal 120 m roadside batches: no scene objects, texture fetches,
// reflection pass or GPU allocations specific to any landmark.
export const sunlineStyle={
  theme:'sunline',accent:0xff9b8b,shelf:[0x4e285c,0x552452],cliff:[0x452550,0x381d4d,0x211c4b],
  bridge:[0x87556e,0x291e46,0xffa0ab],bank:-3,
  // This route owns shoulders, deck fascia and guard pylons. The existing
  // road renderer still owns pavement, lane marks and car collision.
  standaloneShoulders:true
}

const plum=0x291b47,ceramic=0x6e3a79,gem=0xb44690,coral=0xf0739c
const blush=0xffb8b4,cyan=0x84e8ec,deep=0x171b42,pool=0x1d254e
const sea=-49,seaRows=[-110,-78,-50,-29,-14,14,29,50,78,110]
const horizonPaint=[0x302353,0x40265c,0x4b2a62,0x552e62,0x69365e,0x67335f,0x582f62,0x4a2d61,0x3e285c,0x302555]

export function paintSunline(first,end,width,api){
  const {anchor,band,box,v,tri,glow,routePoint,tougeGrade}=api
  const p=(x,y,z,c,m=1)=>v(x/width,y,z,c,m)
  const block=(x,y,z,w,h,d,c)=>box(x/width,y,z,w/width,h,d,c)
  const lamp=(x,y,z,c,r)=>glow(x/width,y,z,c,r)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const here={}
  const strip=(a,b,x,y,X,Y,c,C=c)=>band(a,b,x/width,y,X/width,Y,c,C)
  const at=s=>{anchor(s);routePoint(s,0,here)}
  const dryPedestal=(x,z,y,w,d)=>block(x,y-1.6,z,w,3.2,d,plum)

  // Water is strictly level, including where the sampled road goes
  // uphill. Larger lateral offsets would fold across the tightest
  // centres; the cap stays inside the geometric radius of this pass.
  let previous
  for(let s=first;s<=end;s+=8){
    at(s)
    const line=seaRows.map((x,i)=>p(x,sea-here.y,0,horizonPaint[i],.91+.09*Math.sin(s*.024+i*.73)))
    if(previous)for(let i=0;i<line.length-1;i++)q(previous[i],line[i],line[i+1],previous[i+1])
    previous=line
  }

  for(const k of [-1,1]){
    // Road UVs place the visual wall toward the inside of the physical
    // envelope; capped racing-width shoulder paint extends it in 3D.
    const edge=5.2*width
    strip(first,end,k*(edge-.02),-.10,k*(edge+.86),-.18,plum,ceramic)
    strip(first,end,k*(edge+.86),-.18,k*(edge+2.55),-.29,ceramic,plum)
    strip(first,end,k*(edge+2.55),-.29,k*(edge+3.45),-1.72,plum,deep)
    strip(first,end,k*(edge+.90),-.155,k*(edge+1.00),-.162,k<0?coral:cyan)
    for(let s=first;s<end;s+=24){
      at(s)
      block(k*(edge+1.48),.17,0,.39,.61,.52,ceramic)
      block(k*(edge+1.47),.507,0,.53,.095,.34,k<0?blush:cyan)
      if(s%48===0)lamp(k*(edge+1.48),.56,0,k<0?coral:cyan,1.47)
      if((s>=816&&s<1064||s>=1680&&s<1896)&&s%48===0){
        const h=here.y-sea,base=-h
        block(k*(edge+1.8),base*.50,0,1.41,h,3.1,plum)
        block(k*(edge+1.8),-1.4,0,1.91,.73,3.8,ceramic)
        block(k*(edge+1.8),base+.76,0,3.4,1.52,4.24,deep)
      }
    }
  }

  // Irregular opaque dashes from the same warm palette as the sun.
  // Brightness changes in clipped groups, not perpetual full screen lines.
  for(let s=first+4;s<end;s+=16){
    at(s)
    const g=tougeGrade(s),wakeY=sea-here.y+.08
    for(const k of [-1,1]){
      const x=k*(36+14*Math.sin(.014*s+k)+8*Math.cos(s*.043))
      const weight=.52+.48*Math.sin(.0105*s+k*.85)**2
      const length=(2+3.7*weight)*(1+Math.abs(x)*.027)
      const z=4*Math.sin(s*.071+k)
      const c=k<0?coral:0x9861a6
      const pt=(a,b,m)=>p(a,wakeY-b*g,b,c,m*weight)
      // Thin in station direction to make waves read perpendicular to flow.
      q(pt(x-length,z,.40),pt(x+length,z,.69),pt(x+length*.78,z+1.4,.78),pt(x-length*.82,z+1.1,.49))
    }
  }

  // A pair of offset trapezoid railings with a deliberate dark opening in
  // the center. All overhead faces clear the loaded fleet at roof camera.
  function aperture(s,hero){
    at(s)
    const legs=hero?[
      [[-18,-1],[-13,1],[-10,9],[-14,21],[-20,19]],
      [[18,-1],[13,1],[10,9],[14,21],[20,19]]
    ]:[
      [[-16,-1],[-12,0],[-10,6],[-14,10],[-18,8]],
      [[16,-1],[12,0],[10,6],[14,10],[18,8]]
    ]
    const z=hero?2.36:1.75,h=hero?20.5:9.55
    for(const [i,outline] of legs.entries()){
      const tint=i?cyan:coral
      const front=outline.map(([x,y],j)=>p(x,y,-z,j===3?gem:ceramic,.75+.055*j))
      const back=outline.map(([x,y],j)=>p(x,y,z,j===3?gem:plum,.78+.055*j))
      for(let j=1;j<front.length-1;j++){tri(front[0],front[j],front[j+1]);tri(back[0],back[j+1],back[j])}
      for(let j=0;j<outline.length;j++){const a=(j+1)%outline.length;q(front[j],back[j],back[a],front[a])}
      const k=i?1:-1
      dryPedestal(k*(hero?16:14.5),0,1.2,hero?8.2:6.5,z*3.1)
      for(const side of [-1,1]){
        const face=side*(z+.028)
        q(p(k*12.56,.40,face,tint,.50),p(k*12.31,.42,face,tint,.50),
          p(k*10.48,hero?8.97:5.79,face,tint),p(k*10.71,hero?9.01:6.05,face,tint))
      }
      lamp(k*(hero?14:13.9),h,z,tint,hero?5:3)
    }
    const lintel=hero?31:29
    block(0,h,0,lintel,1.22,z*2,plum)
    for(const side of [-1,1]){
      const f=side*(z+.037)
      q(p(-lintel*.51,h+.06,f,blush),p(lintel*.51,h+.06,f,blush),
        p(lintel*.46,h+.27,f,coral),p(-lintel*.46,h+.27,f,coral))
      block(0,h-.51,f*.99,lintel*.75,.13,.11,cyan)
    }
  }

  // Sloped ceramic fins suggest a cassette heat sink, not the cones,
  // buildings or rock scattering of the legacy mountains.
  function fin(s,k,i){
    at(s)
    const x=k*(19+(i%3)*3.5),h=7.6+i%4*1.35,d=4+i%3,t=k*(2.5+i%2),a=2.2
    const front=[p(x-k*3,-.65,-d,deep),p(x+k*5,-.4,-d,plum),p(x+t,h,-a,gem),p(x+t-k*1.12,h-.28,-a,coral)]
    const back=[p(x-k*3,-.65,d,deep),p(x+k*5,-.4,d,plum),p(x+t,h,a,gem),p(x+t-k*1.12,h-.28,a,coral)]
    q(...front);q(...back)
    for(let n=0;n<4;n++){const j=(n+1)%4;q(front[n],back[n],back[j],front[j])}
    q(p(x+t-k*1.35,h-.27,-a-.04,blush),p(x+t-k*.91,h-.27,-a-.04,coral),
      p(x+t-k*.91,h-.27,a+.04,coral),p(x+t-k*1.35,h-.27,a+.04,blush))
  }

  // Each lock is an open triangulated frame rising from the sea, with
  // cyan glass side fins. Arcade line stays clear of every foot.
  function mirrorLock(s,k,i){
    at(s)
    const x=k*(29+2.5*i),floor=sea-here.y,h=11+4.5*i-floor,z=(i-1)*3.1
    const face=z+1.96,b=x+k*7,t=x-k*3
    block(x,floor+1.11,z,18,2.4,6.2,deep)
    const base=p(x-k*7,floor,z,plum)
    const crown=p(t,floor+h,face,blush)
    const outer=p(b,floor+1.29,face,gem)
    const inner=p(x+k*2.7,floor+2.1,face,ceramic)
    const notch=p(t+k*1.0,floor+h*.69,face,coral)
    q(base,inner,notch,crown);q(crown,notch,inner,outer)
    const rear=c=>p(c===0?b:c===1?t:x-k*7,c===1?floor+h:floor+1.29,z-2.0,c===1?gem:plum)
    q(base,crown,rear(1),rear(2));q(crown,outer,rear(0),rear(1))
    const y=floor+h*.39
    q(p(x+k*8,floor+1.05,face,deep),p(x+k*11,floor+1.05,face,pool),
      p(x+k*1.75,y,face,cyan),p(x+k*1.13,y,face,cyan))
    lamp(t,.02+floor+h,face,blush,2.7)
  }

  // A terminal skyline built as asymmetric stepped glass superstructures;
  // warm windows are horizontal facade strips rather than point sparkle.
  function arcade(s,k,i){
    at(s)
    const x=k*(29+9.4*i),d=5.3+i*1.5,z=5-i*3.4,y=sea-here.y
    const h=-y+5.0+3.4*i,w=9.8+i*1.5
    block(x,y+h*.38,z,w,h*.76,d*2,plum)
    block(x-k*1.9,y+h*.69,z,w*.79,h*.62,d*1.77,ceramic)
    block(x-k*3.2,y+h*.95,z,w*.59,h*.13,d*1.54,gem)
    block(x-k*3.4,y+h*1.037,z,w*.64,.21,d*1.58,coral)
    for(const side of [-1,1])for(let n=1;n<=5;n++){
      const vv=y+h*(.12+n*.123),zz=z+side*(d+.034)
      const win=n%2?0xa574ad:0xcf7f96
      const xx=x+w*(.39-n*.025)
      q(p(x-w*.37,vv,zz,win),p(xx,vv,zz,win),
        p(xx,vv+.11,zz,blush),p(x-w*.37,vv+.11,zz,win))
    }
    lamp(x-k*3.4,y+h*1.066,z,blush,4)
  }

  for(const [s,hero] of [[74,false],[1718,true],[2264,false]])if(s>=first&&s<end)aperture(s,hero)
  for(const [from,to,k] of [[224,420,1],[419,532,-1],[1178,1370,1],[1962,2098,-1]]){
    let i=0
    for(let s=from;s<to;s+=24,i++)if(s>=first&&s<end)fin(s,k,i)
  }
  for(const [s,k,i] of [[571,-1,0],[607,-1,1],[646,-1,2],[728,1,1],[802,1,2],[945,-1,1],[997,1,0],
    [1495,-1,0],[1548,-1,1],[1607,-1,2],[1800,1,0],[1912,1,1]])if(s>=first&&s<end)mirrorLock(s,k,i)
  for(const [s,k,i] of [[1044,1,0],[1091,1,1],[1118,1,2],[1574,1,0],[1641,1,1],[2128,-1,1],
    [2176,-1,2],[2192,1,0],[2238,-1,0],[2264,1,2],[2315,1,1],[2365,-1,0]])if(s>=first&&s<end)arcade(s,k,i)
}
