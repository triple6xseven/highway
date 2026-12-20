import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeSkid} from '../src/skid.js'

// In this straight fixture z starts at the axle and increases with distance
// behind the moving car, independently of the odometer used for the pattern.
test('tyre tread stays continuous across kilometre and phase boundaries',()=>{
  const pitch=2*Math.PI/62
  for(const start of [504,1016,8*pitch*512-8,10000000]){
    const scene=new Scene()
    const update=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
    const {geometry}=scene.children[0]
    const {position,trace}=geometry.attributes
    const p={s:start,x:0,yaw:0,slip:.5,v:27,impact:0}
    const dt=1/60
    for(let i=0;i<180;i++){
      p.s+=p.v*dt
      update(p,dt,0,true,false,false)
      const n=geometry.drawRange.count/12
      for(let j=1;j<=n;j++)for(let wheel=0;wheel<2;wheel++){
        const a=4*(j-1)+2*wheel,b=4*j+2*wheel
        const za=position.getZ(a),zb=position.getZ(b)
        const ta=trace.getY(a),tb=trace.getY(b)
        assert(Math.abs((ta-tb)-(zb-za))<.00006,'a triangle spans a fictitious stretch of tread')
        // Test a point inside the interpolated segment, not just its end vertices.
        const f=.37,dist=p.s-(za+(zb-za)*f-1.38)
        const fn=phase=>Math.cos(62*phase+3.1)
        assert(Math.abs(fn(ta+(tb-ta)*f)-fn(dist))<.002,'wear pattern slips relative to the asphalt')
      }
    }
  }
})
