import test from 'node:test'
import assert from 'node:assert/strict'
import {cityPockets,localPocket,pocketEntry,pocketWeight} from '../src/city/pockets.js'
import {half} from '../src/city/grid.js'
import {vistaEntryTransform,vistaMapMarkup} from '../src/city/vista-map.js'

test('city vista fields have three contours and three separately focusable named badges',()=>{
  const svg=vistaMapMarkup()
  for(const p of cityPockets){
    for(const kind of ['field','entry','pin'])assert.equal((svg.match(new RegExp('data-vista-'+kind+'="'+p.id+'"','g'))??[]).length,1)
    assert(svg.includes('aria-label="'+p.title+'"'))
  }
  assert.equal((svg.match(/<ellipse class="vistaRegionFill"/g)??[]).length,3)
  assert.equal((svg.match(/aria-pressed="false"/g)??[]).length,3)
  assert(!svg.includes('<image'))
})

test('mapped contours match both the actual terrain fade and the driving HUD’s named boundary',()=>{
  const svg=vistaMapMarkup()
  for(const p of cityPockets){
    const group=svg.split('data-vista-field="'+p.id+'"')[1].split('data-vista-entry=')[0]
    const axes=kind=>{
      const match=group.match(new RegExp('<ellipse class="'+kind+'" cx="([\\d.]+)" cy="([\\d.]+)" rx="([\\d.]+)" ry="([\\d.]+)"'))
      assert(match,'Missing '+kind+' on '+p.id)
      return match.slice(1).map(Number)
    }
    const [ox,oz,rx,rz]=axes('vistaRegionFill')
    assert.deepEqual([ox,oz,rx,rz],[p.x+half,p.z+half,p.rx,p.rz])
    const [cx,cz,ix,iz]=axes('vistaContour')
    assert.deepEqual([cx,cz],[ox,oz])
    for(let i=0;i<32;i++){
      const sin=Math.sin(i*Math.PI/16),cos=Math.cos(i*Math.PI/16)
      const point=(a,b,k)=>[p.x+a*cos*k,p.z+b*sin*k]
      assert.equal(localPocket(...point(ix,iz,.998)),p)
      assert.notEqual(localPocket(...point(ix,iz,1.002)),p)
      assert(pocketWeight(...point(rx,rz,.998),p)>0)
      assert.equal(pocketWeight(...point(rx,rz,1.002),p),0)
    }
  }
})

test('vista arrival markers point down real mapped pavement, without connecting a guessed route',()=>{
  assert.equal(vistaEntryTransform(cityPockets[0]),'translate(1926 159) rotate(0)')
  assert.equal(vistaEntryTransform(cityPockets[1]),'translate(1917 1336) rotate(180)')
  assert.equal(vistaEntryTransform(cityPockets[2]),'translate(1797 1823) rotate(180)')
  for(const v of cityPockets)for(let seat=0;seat<4;seat++){
    const p=pocketEntry(v,seat)
    assert(vistaEntryTransform(v,seat).startsWith('translate('+(p.x+half)+' '+(p.z+half)+')'))
  }
})
