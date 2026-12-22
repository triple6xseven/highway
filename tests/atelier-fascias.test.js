import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {collection} from '../src/collection.js'
import {optics} from '../src/illumination.js'

// Project actual brake-circuit faces into a coarse mask in metres, relative to
// each car's own lamp socket. A paint swap or vertically moving the same lamp
// cannot make two otherwise identical silhouettes pass this check.
function brakeMask(g,y){
  const pos=g.attributes.position,finish=g.attributes.finish,indices=g.index.array
  const cells=new Set(),cols=80,rows=32,pitch=.0125
  for(let i=0;i<indices.length;i+=3){
    const t=[indices[i],indices[i+1],indices[i+2]]
    if(t.some(k=>pos.getZ(k)<2.21||pos.getX(k)<0||finish.getW(k)!==2))continue
    const points=t.map(k=>[pos.getX(k)/pitch,(pos.getY(k)-y)/pitch+rows/2])
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const edge=(a,b,x,h)=>(b[0]-a[0])*(h-a[1])-(b[1]-a[1])*(x-a[0])
    if(Math.abs(edge(points[0],points[1],...points[2]))<.001)continue
    for(let r=Math.max(0,Math.floor(Math.min(...ys)));r<Math.min(rows,Math.ceil(Math.max(...ys)));r++)
      for(let c=Math.max(0,Math.floor(Math.min(...xs)));c<Math.min(cols,Math.ceil(Math.max(...xs)));c++){
        const side=points.map((a,j)=>edge(a,points[(j+1)%3],c+.5,r+.5))
        if(side.every(n=>n>=0)||side.every(n=>n<=0))cells.add(r*cols+c)
      }
  }
  return cells
}

test('related atelier models differ in actual brake-lamp outline within the original drawing budget',()=>{
  const models=[['Solstice','Vela',3898],['Mistral','Kestrel',4114],['Nocturne','Carmine',3842],
    ['Xiphos','Parallax',3698],['Koi','Tsubaki',4742],['Alcyon','Nacre',3686],['Seraph','Requiem',3790]]
  for(const [oldName,name,limit] of models){
    const shapes=[oldName,name].map(n=>7+collection.findIndex(c=>c.name===n))
    const cars=shapes.map(i=>makeCar(0x9a76ff,'hero',i))
    try{
      const bodies=cars.map(car=>car.children[0].children[0].geometry)
      const [old,mask]=bodies.map((g,i)=>brakeMask(g,optics[shapes[i]][0][1]))
      const common=[...old].filter(cell=>mask.has(cell)).length
      assert.ok(mask.size>=15&&old.size>=15,name+' has visible brake lamps')
      assert.ok(common/new Set([...old,...mask]).size<.74,name+' needs its own lens footprint')
      assert.ok(bodies[1].index.count/3<=limit,name+' exceeded its previous geometry budget')
      const draws=cars.map(car=>{let count=0;car.traverse(o=>{if(o.isMesh)count++});return count})
      assert.equal(draws[1],draws[0],name+' added a draw')
    }finally{cars.forEach(car=>car.userData.release())}
  }
})
