import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {getSetup} from '../src/physics/profiles.js'

function withZxc(fn){
  const car=makeCar(0xc2cbd8,'hero',31,{closeCarDetail:true},true)
  try {
    car.updateMatrixWorld(true)
    fn(car,car.children[0].children[0],car.children.find(o=>o.isInstancedMesh))
  }finally{car.userData.release()}
}

test('the ZXC crash beam turns progressively into both front fenders, not a flat nose with painted edges',()=>{
  withZxc((_,body)=>{
    // Trace an actual horizontal section of the bumper between the grille and
    // splitter. Ignore lenses, grille colours and texture contrast entirely.
    const ray=new Raycaster(),front=(x,y)=>{
      ray.ray.origin.set(x,y,-4);ray.ray.direction.set(0,0,1)
      const hit=ray.intersectObject(body,false)[0]
      assert(hit&&hit.point.z< -1.80,'beam must join the fender without a hole')
      return hit.point.z
    }
    const xs=[0,.25,.5,.69,.83,.9],y=.535
    const centre=front(0,y)
    for(const s of [-1,1]){
      const z=xs.map(x=>front(s*x,y)-centre)
      assert(z[2]>.021&&z[3]>.055&&z[4]>.100,'round the middle and shoulder, not only the outer tips')
      const slopes=z.slice(1).map((v,i)=>(v-z[i])/(xs[i+1]-xs[i]))
      for(let i=1;i<slopes.length;i++){
        assert(slopes[i]>=slopes[i-1]-.06,'shoulder should not kink forward')
        assert(slopes[i]-slopes[i-1]<1.05,'no single chamfer masquerading as a curved return')
      }
      assert(slopes[0]<slopes[2]-.10&&slopes[2]<slopes.at(-1)-.12,'curvature must extend past the grille')
      for(let i=1;i<xs.length;i++)assert(Math.abs(front(-s*xs[i],y)-centre-z[i])<.003)
      const flank=[.90,.925,.94,.96,1].map(x=>front(s*x,y))
      for(let i=1;i<flank.length;i++)assert(flank[i]>=flank[i-1]-.008&&flank[i]-flank[i-1]<.075,
        'the rounded bumper return must meet the side skin, not expose the wheel well')
      const top=(x,z)=>{
        ray.ray.origin.set(s*x,2,z);ray.ray.direction.set(0,-1,0)
        return ray.intersectObject(body,false)[0]?.point.y
      }
      for(const z of [-1.60,-1.38,-1.27]){
        // The wider period GTR flare has its crown farther outboard.
        // Test the rolled shape at both intermediate shoulders, not the
        // old narrower body's hard-coded peak or an isolated raised lip.
        const shoulder=top(.97,z),inner=top(.71,z),mid=top(.85,z),outer=top(1.08,z)
        assert(Number.isFinite(outer)&&shoulder>inner+.045&&shoulder>outer+.04,
          'the broad front fender should swell above the hood then roll down outside the wheel')
        assert(mid>inner+.022&&shoulder>mid+.006&&top(1.04,z)>outer+.004,
          'both sides of the rolled flare have intermediate curved sections')
      }
    }
  })
})

test('the front tyre crowns clear the real arch and cockpit floor at steering centre, half and full lock',()=>{
  withZxc((car,body,wheels)=>{
    const up=new Vector3(0,1,0),down=new Vector3(0,-1,0),matrix=new Matrix4()
    const above=new Raycaster(),below=new Raycaster()
    const lock=getSetup(31).lock
    for(const kit of [0,0xcff]){
      car.userData.customize(0xc2cbd8,false,0xffffff,'ZXC',kit)
      for(const rack of [-lock,-lock*.5,0,lock*.5,lock]){
        car.userData.drive(rack);car.updateMatrixWorld(true)
        for(let wheel=0;wheel<2;wheel++){
          wheels.getMatrixAt(wheel,matrix)
          for(const dz of [-.20,0,.20])for(const offset of [-.055,0,.055]){
            // Probe in the actual turned/offset tyre frame (including kit
            // stance). Top of tread from above; first physical body surface
            // from hub height upward, which catches hidden cabin-floor overlap.
            const p=new Vector3(offset,0,dz).applyMatrix4(matrix)
            below.set(p,up);above.set(new Vector3(p.x,2,p.z),down)
            const fender=below.intersectObject(body,false)[0]
            const tyre=above.intersectObject(wheels,false).find(hit=>hit.instanceId===wheel)
            assert(tyre,'probe must hit the intended instanced front tyre')
            if(!offset&&!dz)assert(fender,'the tyre crown needs a real wheel well above it')
            if(fender)assert(fender.point.y>tyre.point.y+.02,
              `front tread clips body at kit ${kit}, wheel ${wheel}, lock ${rack}, x ${offset}, z ${dz}`)
          }
        }
      }
    }
  })
})

test('rounded ZXC stock and full-kit shells retain packed 16-bit streams and the four-draw budget',()=>{
  withZxc((car,body)=>{
    for(const kit of [0,255,0xcff]){
      car.userData.customize(0xc2cbd8,false,0xffdb4d,'ZXC',kit)
      const g=body.geometry,{position,finish,normal}=g.attributes
      assert.equal(g.groups.length,0);assert(g.index.array instanceof Uint16Array)
      assert.equal(position.count,finish.count);assert.equal(position.count,normal.count)
      assert(g.index.array.every(i=>i<position.count))
      let triangles=0,draws=0
      car.traverse(o=>{if(o.isMesh){
        draws++;triangles+=(o.isInstancedMesh?o.count:1)*o.geometry.index.count/3
      }})
      assert.equal(draws,4)
      assert(triangles<22000,'high-detail E46 includes the wheels and complete kit in its bounded triangle budget')
    }
  })
})
