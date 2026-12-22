import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'
import {wingNames} from '../src/coachwork-wing.js'

function topAt(g,x,z){
  const pos=g.attributes.position,q=g.index.array
  let top=-Infinity
  for(let i=0;i<q.length;i+=3){
    const a=q[i],b=q[i+1],c=q[i+2],ax=pos.getX(a),bx=pos.getX(b),cx=pos.getX(c)
    const az=pos.getZ(a),bz=pos.getZ(b),cz=pos.getZ(c),den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
    if(Math.abs(den)<1e-8)continue
    const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den
    if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,u*pos.getY(a)+v*pos.getY(b)+(1-u-v)*pos.getY(c))
  }
  return top
}

test('all signature spoilers fit both sides of their actual stripped hero, keep one body draw and restore stock',t=>{
  assert.equal(wingNames.length,33)
  assert.equal(new Set(wingNames).size,33)
  const faces=[],heights=[],forms=new Set()
  for(let id=0;id<33;id++){
    const car=makeCar(0xff4021,'hero',id),mesh=car.children[0].children[0]
    const parts=car.children[0].children.length,stock=mesh.geometry,material=mesh.material
    const install=part=>car.userData.customize(0xff4021,false,0xffffff,'',fitPart(0,4,part))
    try{
      install(1);const stripped=mesh.geometry,first=stripped.attributes.position.count
      install(5);const g=mesh.geometry,p=g.attributes.position
      assert.equal(mesh.material,material);assert.equal(car.children[0].children.length,parts)
      assert.equal(g.groups.length,0);assert.equal(car.userData.tallWing,false)
      assert.equal(g.attributes.normal.count,p.count);assert.equal(g.attributes.finish.count,p.count)
      const tris=(g.index.count-stripped.index.count)/3
      assert.ok(tris>=32&&tris<=300,id+' triangles '+tris);faces.push(tris)
      const mounted=[false,false],xz=new Map()
      let highest=0,visible=0,insideRail=0,outer=0
      for(let j=first;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
        assert.ok(Math.abs(x)<1.07&&z>1.1&&z<2.49&&y>.5&&y<1.66,id+' accessory envelope')
        highest=Math.max(highest,y);outer=Math.max(outer,Math.abs(x))
        const k=x+':'+z
        if(!xz.has(k))xz.set(k,topAt(stripped,x,z))
        const lifted=y-xz.get(k)
        if(Math.abs(x)>.2&&Math.abs(lifted)<.061)mounted[+(x>0)]=true
        if(Number.isFinite(lifted)&&lifted>.045){visible++;if(Math.abs(x)<.31)insideRail++}
      }
      assert.deepEqual(mounted,[true,true],id+' floating feet')
      assert.ok(visible>=4,id+' no outer dyed surfaces above the deck')
      assert.ok(outer>.68&&outer<=1.05,id+' folded wing span')
      forms.add(tris+':'+outer.toFixed(3)+':'+highest.toFixed(3)+':'+insideRail)
      heights.push(highest);install(0);assert.equal(mesh.geometry,stock,id+' restored stock')
    }finally{car.userData.release()}
  }
  assert.equal(forms.size,33)
  t.diagnostic('wing deltas '+Math.min(...faces)+'–'+Math.max(...faces)+' triangles; highest point '+Math.max(...heights).toFixed(3)+'m')
})
