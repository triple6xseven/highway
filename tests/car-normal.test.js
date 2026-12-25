import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar,vehicleParts} from '../src/cars.js'
import {models} from '../src/garage.js'

function assertNormals(geometry,label){
  const {position,normal}=geometry.attributes,index=geometry.index
  const p=i=>[position.getX(i),position.getY(i),position.getZ(i)]
  const valid=i=>Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.98
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    if(valid(a)&&valid(b)&&valid(c))continue
    const xyz=p(a),u=p(b).map((v,j)=>v-xyz[j]),v=p(c).map((v,j)=>v-xyz[j])
    const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
    // Degenerate triangles are never rasterized. The surviving triangle
    // of a collapsed quad or circular fan MUST have usable corner normals.
    if(area>1e-6)assert.fail(label+': degenerate normal on nondegenerate triangle '+i/3)
  }
}

test('collapsed rail and collapsed quad retain their visible face normals',()=>{
  const {Panels,paint}=vehicleParts,p=new Panels()
  p.sweep([[[0,0,0],[1,0,0]],[[0,0,0],[0,1,0]],[[0,0,0],[-1,0,0]]],[paint()])
  p.quad(paint(),[0,0,0],[0,0,0],[1,0,0],[0,1,0])
  const g=p.geometry()
  try{assertNormals(g,'fan and quad')}finally{g.dispose()}
})

test('all close hero wheel and body triangles that rasterize have unit normals',()=>{
  for(let shape=0;shape<models.length;shape++){
    const car=makeCar(0xfafaff,'hero',shape,{closeCarDetail:true},true)
    try{
      assertNormals(car.children[0].children[0].geometry,'body '+shape)
      assertNormals(car.children.find(o=>o.isInstancedMesh).geometry,'wheels '+shape)
    }finally{car.userData.release()}
  }
})
