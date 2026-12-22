// node tests/bench-fleet-identity.mjs [checkout=.]
// Compare stock bodies at the same scale, no wheels, paint colour, lights or HUD.
// A deterministic coarse projection, not a frame-time or human visibility score.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const width=104,height=96,pixelsPerMetre=20,empty=-128
const cameras=[[0,0],[Math.PI,0],[Math.PI/2,0],[.55,.22],[2.59,.22]]

// Project actual indexed surfaces, not vertices or hidden decorations. The game
// renders both sides. Unchanged surfaces can be retessellated without changing
// this signature; changing body paint alone cannot increase the distance.
export function bodyViews(g){
  const pos=g.getAttribute('position'),finish=g.getAttribute('finish'),indices=g.index.array
  const projected=new Float64Array(3*pos.count)
  return cameras.map(([yaw,pitch])=>{
    const sx=Math.sin(yaw),cx=Math.cos(yaw),sy=Math.sin(pitch),cy=Math.cos(pitch)
    const mask=new Int8Array(width*height).fill(empty),depth=new Float64Array(mask.length).fill(-Infinity)
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),away=cx*z-sx*x
      projected[3*i]=width/2+(cx*x+sx*z)*pixelsPerMetre
      projected[3*i+1]=height/2-(cy*(y-.88)-sy*away)*pixelsPerMetre
      projected[3*i+2]=sy*y+cy*away
    }
    for(let i=0;i<indices.length;i+=3){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
      const x=projected[a],y=projected[a+1],z=projected[a+2]
      const bx=projected[b]-x,by=projected[b+1]-y,bz=projected[b+2]-z
      const cx=projected[c]-x,cy=projected[c+1]-y,cz=projected[c+2]-z
      const area=bx*cy-cx*by
      if(Math.abs(area)<1e-6)continue
      const x0=Math.max(0,Math.ceil(x+Math.min(0,bx,cx)-.5))
      const x1=Math.min(width-1,Math.floor(x+Math.max(0,bx,cx)-.5))
      const y0=Math.max(0,Math.ceil(y+Math.min(0,by,cy)-.5))
      const y1=Math.min(height-1,Math.floor(y+Math.max(0,by,cy)-.5))
      // Compare only the packed finish classes (body, trim, lamp etc.), not RGB.
      const tag=Math.floor(finish.getW(indices[i])+.001)
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const dx=col+.5-x,dy=row+.5-y,u=(dx*cy-dy*cx)/area,v=(bx*dy-by*dx)/area
        if(u<0||v<0||u+v>1)continue
        const d=z+bz*u+cz*v,j=row*width+col
        if(d>depth[j]){depth[j]=d;mask[j]=tag}
      }
    }
    return mask
  })
}

export function difference(left,right){
  let union=0,outline=0,finish=0
  for(let k=0;k<left.length;k++)for(let i=0;i<left[k].length;i++){
    const a=left[k][i],b=right[k][i]
    if(a===empty&&b===empty)continue
    union++
    if(a===empty||b===empty)outline++
    else if(a!==b)finish++
  }
  if(!union)throw new Error('Empty vehicle projections')
  return {outline:outline/union,visible:(outline+finish)/union}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const src=resolve(process.argv[2]||'.','src')
  const {makeCar}=await import(pathToFileURL(resolve(src,'cars.js')).href)
  const {models}=await import(pathToFileURL(resolve(src,'garage.js')).href)
  const fleet=models.map(([name],id)=>{
    const car=makeCar(0xffffff,'hero',id)
    try{
      const g=car.children[0].children[0].geometry
      return {id,name,views:bodyViews(g),triangles:g.index.count/3}
    }finally{car.userData.release()}
  })
  const pairs=[]
  for(const a of fleet)for(const b of fleet)if(a.id<b.id){
    pairs.push({ids:[a.id,b.id],names:[a.name,b.name],...difference(a.views,b.views)})
  }
  pairs.sort((a,b)=>a.visible-b.visible)
  console.log(JSON.stringify({fleet:fleet.map(({id,name,triangles})=>({id,name,triangles})),pairs},null,2))
}
