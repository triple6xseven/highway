import {elevation} from './atlas.js'

// Three stops along the Sunset Flight approach and landing. The fold reads
// as a low summer awning, rather than another tower or a copy of the club's
// cassette marquee. Put the shades behind the curb, not over the runway.
const shelters=[
  {tileX:-60,tileZ:660,x:-24,z:628,roof:0xb96b74,band:0xf2a682},
  {tileX:60,tileZ:540,x:24,z:575,roof:0x498988,band:0x91c6ae},
  {tileX:-60,tileZ:420,x:-24,z:405,roof:0xb97954,band:0xffbd83}
]
const profile=[[-1,0],[-.87,.44],[-.5,.83],[0,1],[.5,.83],[.87,.44],[1,0]]
const cream=0xf5caaa,plum=0x5c3c4f,foot=0x7d5963

export function paintTapeBeach(mesh,tile){
  if(Math.abs(tile.x)!==60||tile.z<420||tile.z>660)return false
  const shade=shelters.find(s=>s.tileX===tile.x&&s.tileZ===tile.z)
  if(!shade)return false
  const {x,z,roof,band}=shade,side=Math.sign(x),y=elevation(x,z)
  const px=d=>x+side*d
  const edge=(i,front,drop)=>{
    const [u,h]=profile[i]
    return [px(front?-3.62-.64*h:2.86),y+3.1+2.02*h-drop,z+6.05*u]
  }
  for(let i=0;i<profile.length-1;i++){
    mesh.quad(edge(i,true,0),edge(i+1,true,0),edge(i+1,false,0),edge(i,false,0),i===2||i===3?band:roof,4)
    mesh.quad(edge(i,false,0),edge(i+1,false,0),edge(i+1,false,.24),edge(i,false,.24),plum,4)
    mesh.quad(edge(i,true,0),edge(i+1,true,0),edge(i+1,true,.24),edge(i,true,.24),cream,2)
  }
  for(const i of [2,4]){
    const [,roofY,at]=edge(i,false,0),base=elevation(px(2.31),at)-.12
    const post=(u,v,top)=>{
      const [,Y,Z]=edge(i+v,false,0)
      return [px(2.31+u*.32),top?roofY+v*.24*(Y-roofY)/(Z-at):base,at+v*.24]
    }
    const rim=[[-1,-1],[-1,1],[1,1],[1,-1]]
    for(let n=0;n<rim.length;n++){
      const a=rim[n],b=rim[(n+1)%rim.length]
      mesh.quad(post(...a,false),post(...b,false),post(...b,true),post(...a,true),plum,4)
    }
  }
  mesh.box(px(1.63),y-.07,z,.62,.49,6.42,foot,4)
  mesh.box(px(1.54),y+.42,z,1.08,.14,6.78,band,4)

  // Strips of terrazzo at foot level, independent of the driving surface.
  const paving=(l,r,a,b,color)=>{
    const p=(u,v)=>[px(u),elevation(px(u),z+v)+.074,z+v]
    mesh.quad(p(l,a),p(l,b),p(r,b),p(r,a),color,4)
  }
  for(let i=-2;i<2;i++){
    paving(-2.91,2.95,i*3.2,(i+1)*3.2,i%2?foot:plum)
    paving(-3.2,-2.91,i*3.2,(i+1)*3.2,cream)
  }
  return true
}
