import {elevation} from './atlas.js'
import {cityPockets,pocketWeight} from './pockets.js'

// These irregular lines stitch the pocket silhouettes to the neighboring
// ground. Their coordinates are curated vacant shoulders, not tile edges.
const fringes=[
  {tile:[780,-1020],pocket:'windglass',shape:[.72,1.58,.81],stone:[0x688682,0xa0aaa1,0x597781,0x435f68],
    edge:0x394251,blade:0x829c91,turn:.05,points:[[822,-1042.25],[821.45,-1046.25],[820.8,-1050.5],[821.2,-1054],[822.3,-1057]]},
  {tile:[900,300],pocket:'copper',shape:[.93,2.1,.42],stone:[0x626454,0x9a6f50,0x736047,0x4c4946],
    edge:0x3e3742,blade:0xaa8452,turn:1.55,points:[[864.5,337],[870.5,338.7],[877,338.9],[883,339.7],[889,338.8],[896,339.1]]},
  {tile:[660,540],pocket:'moonchalk',shape:[.66,1.68,.64],stone:[0x92969c,0xc0bbad,0x7e8898,0x687186],
    edge:0x454451,blade:0x9babb0,turn:.31,points:[[702,568],[702.4,563.8],[701.8,559.6],[698.5,555.3],[694,552],[688,549.4]]}
]
const chosen=fringes.map(f=>({...f,biome:cityPockets.find(b=>b.id===f.pocket)}))
const outline=[[-.12,-.97],[.79,-.56],[.95,.32],[.03,.96],[-.81,.69],[-.91,-.28]]
const slope=[[-.33,.16],[-.13,-.1],[.12,.06],[.24,-.05],[-.27,.1],[.11,-.16]]

function tint(base,art,t){
  let out=0
  for(const s of [16,8,0]){
    const value=(base>>s)&255,finish=(art>>s)&255
    out|=Math.round(value+(finish-value)*t)<<s
  }
  return out
}
function fold(mesh,x,z,turn,scale,fade,weight,f){
  const [width,length,h]=f.shape,sn=Math.sin(turn),cs=Math.cos(turn)
  const at=(u,v,rise)=>{
    const a=width*u*scale,b=length*v*scale
    const X=x+a*cs+b*sn,Z=z-a*sn+b*cs
    return [X,elevation(X,Z)+rise*scale,Z]
  }
  const skirt=outline.map(([u,v])=>at(u,v,-.033))
  const a=at(.12,-.33,h*.88),b=at(-.18,.39,h*.68)
  const [p,q,r,s,t,u]=skirt
  const quads=[[p,q,r,a],[r,s,b,a],[s,t,u,b],[u,p,a,b]]
  for(let i=0;i<quads.length;i++)mesh.quad(...quads[i],tint(f.edge,f.stone[i],fade))
  // Only the denser inner fringe carries the upturned, double-fold detail.
  // Its root is in the bank and its broad edges stay readable at a distance.
  if(weight>.30){
    const l=at(-.32,.19,.04),v=at(.07,.08,.08),tip=at(.34,-.53,h*1.35)
    mesh.quad(l,v,at(.21,-.18,h*1.02),tip,tint(f.edge,f.blade,fade))
    if(f.pocket==='copper')mesh.quad(v,at(.52,.25,.04),at(.49,-.19,h*.88),tip,tint(f.edge,0x8e6d4a,fade))
  }
}

export function paintBiomeTransitions(mesh,tile){
  for(const f of chosen){
    if(tile.x!==f.tile[0]||tile.z!==f.tile[1]||!f.biome)continue
    let built=false
    for(let i=0;i<f.points.length;i++){
      const [x,z]=f.points[i],w=pocketWeight(x,z,f.biome)
      if(w<.055||w>.48)continue
      const t=Math.min(1,(w-.055)/.39),ease=t*t*(3-2*t)
      const [turn,v]=slope[i],scale=(.29+.71*Math.sqrt(ease))*(1+v*.45)
      fold(mesh,x,z,f.turn+turn,scale,.17+.71*ease,w,f)
      built=true
    }
    return built
  }
  return false
}
