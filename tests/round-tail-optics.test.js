import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'

test('round rear reflectors shade both existing brake lenses, never their LED bar or headlamps',()=>{
  const car=makeCar(0xffffff,'hero',28)
  try {
    const {position:p,finish:f}=car.children[0].children[0].geometry.attributes
    for(const mirror of [-1,1]){
      const ranges=[[],[]]
      let bar=0
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)*mirror,y=p.getY(i),z=p.getZ(i)
        if(f.getW(i)!==2)continue
        if(z>2.25&&z<2.28&&Math.abs(y-.693)<.07){
          if(x>.53&&x<.654)ranges[0].push(f.getX(i))
          if(x>.67&&x<.811)ranges[1].push(f.getX(i))
        }
        if(x>.28&&x<.50&&y>.67&&z>2.20){
          assert.equal(f.getX(i),1,'the continuous running light stays continuous')
          bar++
        }
      }
      assert.ok(bar>0)
      for(const cuts of ranges){
        assert.ok(Math.max(...cuts)>.9&&Math.min(...cuts)<.42)
        assert.ok(new Set(cuts).size>=4,'a lens needs midtones as well as a light and dark face')
      }
    }
  }finally{car.userData.release()}
})
