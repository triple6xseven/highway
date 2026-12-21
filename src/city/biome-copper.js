import {copperTrees,copperSapling} from './copper-stems.js'
import {elevation} from './atlas.js'

// Four open pockets between the older Little Giant Wood trunks and spires.
// The city tile baker owns every face: no new material, shadow or light pass.
const copper=0xd88a52,bronze=0xb36a45,rust=0xa55242,wine=0x673545
const bark=0x523644,stone=0x59464c,seat=0x996149

function limb(m,a,b,lo,hi,turn,color){
  const ring=(p,r,i)=>[p[0]+r*Math.cos(turn+i*Math.PI/2),p[1],p[2]+r*Math.sin(turn+i*Math.PI/2)]
  const root=Array.from({length:4},(_,i)=>ring(a,lo,i)),tip=Array.from({length:4},(_,i)=>ring(b,hi,i))
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    m.quad(root[i],root[j],tip[j],tip[i],color,4)
  }
}

const lobe=[-.09,.09,-.04,.15,-.06,.08,-.13]
const under=[0x75483a,0x684039,0x815341,0x6e463d]
function soften(color,shade,t){
  let out=0
  for(const s of [16,8,0]){
    const a=color>>s&255,b=shade>>s&255
    out|=Math.round(a+(b-a)*t)<<s
  }
  return out
}

// Keep the old crown's horizontal reach. Break the single umbrella crease
// into an uneven shoulder, four broad lobes and a visibly darker underside.
function crown(m,x,y,z,r,turn,tint){
  const ring=Array.from({length:7},(_,i)=>{
    const a=turn+i*Math.PI*2/7,s=r*(i%2?.79:1)
    return [x+s*Math.cos(a),y+lobe[i]*r,z+s*.73*Math.sin(a)]
  })
  const a=ring[4],b=ring[5]
  ring.splice(5,0,[x+(.52*(a[0]-x)+.48*(b[0]-x))*.94,y-r*.155,z+(.52*(a[2]-z)+.48*(b[2]-z))*.94])
  const below=[x-.19*r,y-.395*r,z+.10*r]
  const shoulder=[.39,.52,.45,.58].map((h,i)=>{
    const [u,,v]=ring[i*2]
    return [x+(u-x)*.64+.055*r,y+(h+.04*Math.sin(turn+i*2.7))*r,z+(v-z)*.64-.045*r]
  })
  for(let i=0;i<4;i++){
    const j=i*2,next=(i+1)%4,left=ring[j],middle=ring[j+1],right=ring[(j+2)%8]
    // The thin silhouettes use the same material; color separates leaf
    // masses at sunset without subpixel edges or emissive strokes.
    m.quad(below,right,middle,left,soften(under[i],tint,.21))
    const L=shoulder[i],R=shoulder[next]
    m.quad(left,middle,R,L,soften(tint,i%2?0x8c4a3e:0xe9a766,.27))
    m.quad(middle,right,R,R,soften(tint,i%2?0xe0a26a:0x9b543e,.21))
  }
  m.quad(...shoulder,soften(tint,0xe6a367,.22))
}

function tree(m,{x,y,z,side,h,turn,muted,lower}){
  const join=lower.b
  limb(m,lower.a,join,lower.base,lower.tip,turn,bark)
  limb(m,join,[x-side*2.7,y+.86*h,z-2.84],.52,.23,turn+.11,bark)
  limb(m,join,[x+side*2.38,y+.72*h,z+2.87],.44,.19,turn-.09,0x68434a)
  crown(m,x-side*2.46,y+.88*h,z-2.98,5.6,turn,muted?rust:copper)
  crown(m,x+side*2.23,y+.75*h,z+2.91,5,turn+.28,muted?bronze:rust)
  crown(m,x-side*.55,y+h,z-.2,4.35,turn-.4,muted?copper:0xdc9859)
}

const leafbed=[[-3.2,-.3],[-2.2,-1.8],[-.4,-2.9],[1.58,-2],[3.55,-.55],[3.32,1.4],[1.08,2.95],[-1.7,1.96]]
function sapling(m){
  const {a,b:join,base:lo,tip:hi,turn}=copperSapling
  const [x,,z]=a,y=elevation(x,z)
  limb(m,a,join,lo,hi,turn,bark)
  limb(m,join,[x-.64,y+4.57,z+.49],.24,.12,.19,bark)
  limb(m,join,[x+1.12,y+3.89,z-.6],.23,.10,.53,0x68434a)
  crown(m,x-.68,y+4.63,z+.55,2.48,-.41,bronze)
  const tip=[x+1.32,y+4.59,z-.69],base=[x+1.16,y+3.62,z-.49]
  const skirt=[[x+.57,y+4.04,z+.26],[x+2.43,y+4.21,z-.19],
    [x+2.18,y+3.97,z-1.6],[x+.83,y+4.09,z-1.65]]
  for(let i=0;i<4;i++)m.quad(skirt[i],base,skirt[(i+1)%4],tip,i%2?rust:bronze)
  const point=([a,b])=>[x+a,elevation(x+a,z+b)+.032,z+b]
  const ground=leafbed.map(point),center=point([.24,-.11])
  for(let i=0;i<ground.length;i+=2)
    m.quad(center,ground[(i+2)%8],ground[i+1],ground[i],i%4?0x634f43:0x745a42)
}

function terrace(m,x,z,side,broad){
  // Three low stone ledges around a planted hollow, all behind the curb.
  // Fold each tier into two sections with caps and closed edges, avoiding
  // the buried underside of a full cuboid.
  const tiers=broad?3:2
  const extent=broad?6.4:5
  for(let j=0;j<tiers;j++)for(let i=0;i<2;i++){
    const a=-1.24+i*1.24,b=a+1.24,height=.29+.21*j
    const at=(theta,inset,rise)=>{
      const X=x+side*(2.14+j*.76-.89*Math.cos(theta)+inset),Z=z+extent*Math.sin(theta)
      return [X,elevation(X,Z)+rise,Z]
    }
    const wall=j===0?stone:wine
    for(const rim of [0,.68])m.quad(at(a,rim,-.045),at(b,rim,-.045),at(b,rim,height),at(a,rim,height),wall,4)
    m.quad(at(a,0,height),at(b,0,height),at(b,.68,height),at(a,.68,height),j===tiers-1?seat:stone,4)
    const end=i===0?a:b
    m.quad(at(end,0,-.045),at(end,.68,-.045),at(end,.68,height),at(end,0,height),wall,4)
  }
}

export function paintCopperCanopy(m,c){
  if((c.x!==780&&c.x!==900)||(c.z!==180&&c.z!==300))return
  const north=c.z===180,row=copperTrees[(north?0:2)+(c.x===780?0:1)]
  const {x,z,side}=row
  tree(m,row)
  terrace(m,x+side*3.2,z+side*(north?3.5:2.1),side,north===(side>0))
  if(c.x===900&&c.z===300)sapling(m)
}
