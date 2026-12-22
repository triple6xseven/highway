import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityMatch,cityAdmission,cityProtocol,introduction,snapshot} from '../src/city/session.js'
import {cityVersion,cityScoring} from '../src/city/record-format.js'

const previous='cg4-a34'
test('the updated City world accepts normal current peers but rejects the previous collision revision',()=>{
  const id=91,host=new City(1),guest=new City(2)
  const hosts=introduction(id,host),guests=introduction(id,guest)
  assert.equal(cityProtocol,'cg4-a35')
  assert.equal(cityVersion,4)
  assert.equal(cityScoring,1)
  for(const packet of [hosts,guests]){
    assert(cityAdmission(packet,id))
    assert(!cityAdmission({...packet,version:previous},id))
  }
})

test('in-ride City pose admission applies exactly the same world revision',()=>{
  const id=97
  for(const host of [false,true]){
    const race=new City(1),peer={send:()=>true}
    const session=race.match=new CityMatch(id,{},host,{nick:'Driver'},0,peer,new Map(),true)
    const car=snapshot(new City(2).player),from=host?1:0
    const pose={type:'cityPose',id,seq:1,warp:1,car}
    session.receiveCity({...pose,version:previous},from,race)
    assert.equal(session.previous,null)
    session.receiveCity({...pose,version:cityProtocol},from,race)
    assert.equal(session.previous?.seq,1)
  }
})
