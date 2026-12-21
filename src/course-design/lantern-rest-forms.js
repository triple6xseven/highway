import {lanternTarn} from './lantern-rest.js'

export const lanternRestStyle=Object.freeze({
  theme:'lanternRest',accent:0xffbd76,bank:-3.6,
  shelf:[0x45535e,0x344752],cliff:[0x4c5c60,0x394751,0x24343f],
  bridge:[0x6a5a50,0x344450,0xe8a45f]
})

// Match the ordinary non-bridge shoulder seam samples in touge-scenery.
// Roots and footings bury themselves in that slope instead of floating above it.
export function lanternSlopeY(x,width){
  const side=Math.abs(x)/width,bank=lanternRestStyle.bank
  if(side<=7.23)return -.33
  if(side<=13)return -.33+(bank+.33)*(side-7.23)/(13-7.23)
  return bank-Math.min(16,16*(side-13)/8)
}

const {from,to,height}=lanternTarn
const skiffMarks=[1564,1646,1752]
const waterInk=[0x253c53,0x293f57,0x273c51]
const shoreInk=0x5c737d,coolPaper=0x84a4a4,reedInk=0x557174
const ash=0x31343d,cedar=0x6b5750,amber=0xffc079
// The outline is smooth in station space rather than jumping at tile seams.
const edge=s=>15.4+5.25*Math.sin((s-from)*.012)**2

export function paintLanternRest(first,end,width,api){
  const {anchor,v,tri,box,glow,routePoint,isTunnel}=api
  const origin={}
  // Each rectangle closes inside its owner chunk. Its last two vertices
  // match the next rectangle's first edge, including the world-water Y.
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  function at(s){
    anchor(s)
    routePoint(s,0,origin)
  }
  function worldWater(s,offset,depth,col){
    at(s)
    return v((edge(s)+offset)/width,height+depth-origin.y,0,col)
  }
  // The hillside pulls away from the lamps before the cut and opens all
  // the way at the tarn. Split asymmetric flat faces make the stands read
  // as paper silhouettes without reusing the default downhill grove.
  function pine(s,k,i){
    at(s)
    const x=k*(17.05+1.55*(i%3)),z=(i%2?.9:-.85)
    const base=lanternSlopeY(x,width)-.47,h=11.3+3.1*Math.sin(i*.77)
    box(x/width,base+h*.23,z,.51/width,h*.56,.49,0x353c3d)
    for(let tier=0;tier<3;tier++){
      const radius=[3.03,2.52,1.71][tier],height=base+h*(.29+tier*.21)
      const lean=k*(.4+tier*.17)*Math.sin(i*.85+.6)
      const at=(i,y,scale,c,shade)=>{
        const pitch=i*Math.PI/3+.12
        return v((x+lean+scale*(Math.cos(pitch)*radius))/width,y,z+scale*Math.sin(pitch)*radius*.76,c,shade)
      }
      const top=v((x+lean+k*.49)/width,height+h*.36,z+.34,0x49625d,.91)
      for(let j=0;j<6;j++){
        const color=j%3===0?0x647676:j%2===0?0x344c50:0x425b5b
        const a=at(j,height,.98+j%2*.18,color,.79),b=at(j+1,height,1.14-j%2*.16,color,.54)
        const wind=at(j+.54,height+h*.084,.74,color,1.04)
        tri(a,b,wind);tri(b,top,wind);tri(top,a,wind)
      }
    }
  }
  for(const [a,b,k] of [[76,332,-1],[249,350,1],[522,689,1],[1117,1268,-1],[1937,2114,-1]])
    for(let s=a,i=0;s<b;s+=39,i++)if(first<=s&&s<end&&!isTunnel(s))pine(s,k,i)
  for(const s of [54,123,220])if(first<=s&&s<end){
    at(s)
    const x=-9.2/width
    box(x,.75,0,.24/width,2.86,.26,cedar)
    box(x,2.19,0,.67/width,.18,.64,ash)
    box(x,1.98,0,.42/width,.27,.39,amber)
    glow(x,1.98,0,amber,.85)
  }

  const start=Math.max(first,from),stop=Math.min(end,to)
  for(let s=start;s<stop;s+=16){
    const t=Math.min(s+16,stop)
    const col=waterInk[Math.floor((s-from)/16)%waterInk.length]
    quad(worldWater(s,0,0,shoreInk),worldWater(s,69,0,col),
      worldWater(t,69,0,col),worldWater(t,0,0,shoreInk))
    // Thin irregular reflections, composed of opaque faces on the basin.
    // They never touch road geometry or animate at a distracting frequency.
    const u=s+(t-s)*.37,w=s+(t-s)*.58
    const a=19+6*Math.cos(s*.043)
    quad(worldWater(u,a,.027,shoreInk),worldWater(u,a+9,.027,col),
      worldWater(w,a+13,.027,col),worldWater(w,a+3,.027,shoreInk))
  }
  function paperReeds(s){
    at(s)
    for(let i=0;i<5;i++){
      const side=edge(s)+3.6+i*.48
      const z=(i-2)*.79
      const base=height-origin.y+.11
      const sheet=base+1.5+1.21*Math.sin((s+i)*.766)**2
      const a=v((side-.08)/width,base,z,reedInk,.64)
      const b=v((side+.09)/width,base,z+.23,reedInk,.78)
      const c=v((side+.24)/width,sheet-.46,z+.10,coolPaper,.81)
      const d=v((side+.46)/width,sheet,z+.63,coolPaper,1.22)
      quad(a,b,c,d)
      // A folded edge catches the cool light as the car passes the reed.
      tri(a,d,v((side+.22)/width,sheet-.35,z-.13,coolPaper,.56))
    }
  }
  for(let s=1495;s<1830;s+=26)if(first<=s&&s<end&&!isTunnel(s))paperReeds(s)
  function skiff(s){
    at(s)
    const side=edge(s)+8.7,y=height-origin.y+.3
    const p=(x,z,h,c)=>v((side+x)/width,y+h,z,c)
    const a=p(-.93,-1.69,0,cedar),b=p(.93,-1.69,0,cedar),
      c=p(.71,1.29,0,cedar),d=p(-.71,1.29,0,cedar)
    quad(a,b,c,d)
    const bow=p(0,2.38,.35,cedar),stern=p(0,-2.36,.26,cedar),hull=p(0,-.12,-.36,ash)
    for(const [x,z] of [[a,b],[b,stern],[stern,a],[d,c],[c,bow],[bow,d],[d,a],[b,c]])tri(x,z,hull)
    box(side/width,y+.23,-.52,1.42/width,.18,.42,ash)
    box((side+.35)/width,y+.50,-1.03,.22/width,.69,.22,cedar)
    box((side+.35)/width,y+.91,-1.03,.27/width,.32,.27,amber)
    glow((side+.35)/width,y+.92,-1.03,amber,.68)
  }
  for(const s of skiffMarks)if(first<=s&&s<end&&!isTunnel(s))skiff(s)
}
