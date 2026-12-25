// Layout 3: astral excavation route. Separate stone valleys with freestanding
// carved relics, partially buried terraces, fractured crystalline monoliths
// and observation arches. No reused road bridge or fake city facade.
const stone=0x332a50,deep=0x1d1b32,edge=0x726284,ivory=0xd6aa94,crystal=0xb382ff,ice=0x87e1f4,rose=0xef879b
const colors=[crystal,ice,rose]
function clear(profile,s,x,w,d){
  for(let t=s-d*.5-3;t<=s+d*.5+3;t+=3)
    for(const lane of profile(t))if(x+w*.5+2>lane.min&&x-w*.5-2<lane.max)return false
  return true
}
export function* paintAstralSteps(first,end,api,pause){
  const {anchor,p,tri,quad,block,prism,glow,profile,isSeparated,terrain}=api
  function ring(x,y,z,w,d,n,paint,phase=0){
    return Array.from({length:n},(_,i)=>p(x+w*Math.cos((i+phase)*Math.PI*2/n),y,z+d*Math.sin((i+phase)*Math.PI*2/n),paint,.69+.13*(i%4)))
  }
  function join(a,b){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(a[i],a[j],b[j],b[i])}}
  function cap(a){for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  function relic(s,x,w,h,d,n){
    anchor(s)
    const y=terrain(s,x),c=colors[n%3]
    // Polygonal foundation follows the hillside; terraces expose darker
    // rock strata rather than floating a slab over the abyss.
    prism(x,y-.8,0,w+3,2.3,d+3,.65,deep,stone)
    const a=ring(x,y+.45,0,w*.5,d*.5,4,stone,.5)
    const b=ring(x,y+.45+h*.15,0,w*.44,d*.44,4,edge,.5)
    const mid=ring(x,y+.45+h*.65,0,w*.19,d*.19,4,stone,.5)
    const top=ring(x,y+.45+h*.85,0,w*.10,d*.10,4,edge,.5)
    join(a,b);join(b,mid);join(mid,top);cap(top)
    // Inlaid stepped stone blocks, vertical gilded seams, visible relic cap.
    for(let i=1;i<=5;i++){
      const yy=y+h*(.12+i*.11),r=w*.44*(1-i*.13),z=d*.44*(1-i*.13)
      const l=ring(x,yy,0,r,z,4,ivory,.5),u=ring(x,yy+.075,0,r,z,4,ivory,.5)
      join(l,u)
    }
    const base=ring(x,y+h*.89,0,w*.13,d*.13,6,c)
    const tip=p(x,y+h*1.17,0,c,1.3)
    const foot=p(x,y+h*.79,0,edge)
    for(let i=0;i<6;i++){tri(base[i],base[(i+1)%6],tip);tri(base[(i+1)%6],base[i],foot)}
    glow(x,y+h*.98,0,c,3.6)
  }
  function crystalCluster(s,x,n){
    anchor(s)
    const y=terrain(s,x),base=colors[n%3]
    prism(x,y-.1,0,8.5,2.0,12.5,.7,deep,edge)
    for(let i=0;i<5;i++){
      const t=i*Math.PI*2/5, X=x+Math.sin(t)*2.6,Z=Math.cos(t)*4.0,r=.6+i*.22,h=6.5+(i*7+n)%9
      const a=ring(X,y+.1,Z,r,r,5,deep),b=ring(X+(i%2?.4:-.3),y+h*.73,Z,r*.78,r*.78,5,base),tip=p(X+(i%2?1.1:-.8),y+h,Z+.7,base,1.4)
      join(a,b);for(let j=0;j<5;j++)tri(b[j],b[(j+1)%5],tip)
    }
    glow(x,y+5.0,0,base,2.8)
  }
  function obelisk(s,x,n){
    anchor(s);const y=terrain(s,x),h=10+(n%4)*2.1,c=colors[n%3]
    prism(x,y+.15,0,4.2,1.6,6,.45,deep,edge)
    const a=ring(x,y+.90,0,1.32,1.45,4,stone,.5),b=ring(x,y+h*.80,0,.81,.94,4,edge,.5)
    join(a,b)
    const tip=p(x,y+h,0,ivory,1.22)
    for(let i=0;i<4;i++)tri(b[i],b[(i+1)%4],tip)
    block(x,y+h*.48,-1.2,.18,h*.62,.12,c)
    block(x,y+h*.48,1.2,.18,h*.62,.12,c)
    glow(x,y+h*.9,0,c,2.0)
  }
  for(let s=Math.floor(first/30)*30+23;s<end;s+=30){
    if(s<first||!isSeparated(s,2))continue
    const lane=profile(s)[2],part=Math.floor(s/30),half=(lane.max-lane.min)*.5
    for(const side of [-1,1]){
      const massive=(part+side)%5===0,cl=(part+side)%3===0
      const w=massive?22:cl?9:5,d=massive?23:cl?13:7
      const x=lane.center+side*(half+w*.5+5+(part%3)*2)
      if(!clear(profile,s,x,w+3,d+3))continue
      if(massive)relic(s,x,w,19+(part%5)*3.9,d,part+(side>0?1:0))
      else if(cl)crystalCluster(s,x,part)
      else obelisk(s,x,part)
      if(pause?.())yield
    }
  }
  // Monumental incomplete ring arches, with their columns embedded in the
  // road's adjoining terrain and >=8.4m true opening over the carriageway.
  for(const s of [525,710,1675,1870]){
    if(s<first||s>=end||!isSeparated(s,2))continue
    const lane=profile(s)[2],half=(lane.max-lane.min)*.5,x=lane.center
    anchor(s)
    for(const k of [-1,1]){
      const X=x+k*(half+2.0)
      if(clear(profile,s,X,1.5,2.5))prism(X,4.1,0,1.5,8.5,2.1,.24,deep,edge)
    }
    const r=half+2.0,h=8.7
    let prev=null
    for(let j=0;j<=18;j++){
      const a=Math.PI*j/18,C=Math.cos(a),S=Math.sin(a)
      const q=[p(x+r*C,h+r*.70*S,-.65,stone),p(x+r*C,h+r*.70*S,.65,edge),
        p(x+(r+.38)*C,h+(r*.70+.38)*S,.72,ivory),p(x+(r+.38)*C,h+(r*.70+.38)*S,-.72,crystal)]
      if(prev)join(prev,q)
      prev=q
    }
    glow(x,h+r*.70+.4,0,crystal,4.4)
    if(pause?.())yield
  }
}
