import {elevation,hash,oceanDepth,region} from './atlas.js'

// Reassign the two existing airborne skyline accents beside Siren Dunes
// to the actual valley floor. Every ground face follows the terrain mesh;
// the wind sails sit over existing solid roofs, not on the drivable dunes.
const scenes={
  420:{beds:[[141,411],[204,405]],sail:1,turn:1},
  540:{beds:[[144,534],[204,504]],sail:-1,turn:-1}
}
const sand=[0xb28779,0xc39e88,0xe5bd93]
const crest=[0,0,1,2,2,1]
const canvas=[0xd4a48a,0xf1d5a4,0xffddb5,0xe9a495,0xaf786e]
const sailFrame=0x594354

function rippleField(mesh,x,z,turn,side){
  const at=(u,v)=>[u,elevation(u,v)+.027,v]
  for(let row=0;row<crest.length;row++){
    const j=turn>0?row:crest.length-1-row
    const off=side>0?crest[j]:3-crest[j]
    const b=z+3*row
    for(let i=0;i<3;i++){
      const a=x+3*(off+i)
      // Same anti-diagonal as elevation() and the terrain buffer, even
      // where the rally crest steepens. There is no separate floor shape.
      mesh.quad(at(a+3,b),at(a+3,b+3),at(a,b+3),at(a,b),sand[side>0?i:2-i],4)
    }
  }
}

function sail(mesh,house,turn){
  const {x,z,w,d,h,top}=house
  const y=top+.28*h,span=Math.min(w*.33,3.8),depth=Math.min(d*.22,1.8)
  const point=(u,v)=>[x+span*u,y+2.55+.97*turn*u+.74*v+.60*u*u,z+depth*v+.64*u]
  for(const u of [-1,1]){
    const [X,Y,Z]=point(u,-1)
    mesh.box(X,y,Z,.14,Y-y,.15,sailFrame)
  }
  for(let i=0;i<canvas.length;i++){
    const a=2*i/canvas.length-1,b=2*(i+1)/canvas.length-1
    mesh.quad(point(a,-1),point(b,-1),point(b,1),point(a,1),canvas[i],4)
    mesh.quad(point(a,.86),point(b,.86),point(b,1.04),point(a,1.04),0x92b0a7)
  }
}

export function paintSirenDunes(mesh,tile){
  const {x,z,seed}=tile
  const scene=x===180&&scenes[z]
  if(!scene||region(x,z)!==7||oceanDepth(x,z)>.5||hash(seed*83+11)<.39)return false
  const roof=tile.solids.find(b=>b.kind==='house'&&Math.sign(b.x-x)===scene.sail)
  if(!roof)return false
  for(let i=0;i<scene.beds.length;i++)rippleField(mesh,...scene.beds[i],scene.turn,i?1:-1)
  sail(mesh,roof,scene.turn)
  return true
}
