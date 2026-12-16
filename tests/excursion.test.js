import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {passes,tougeLength} from '../src/touge-track.js'

test('Either driver can start all eight round trips without replacing the city connection',()=>{
  const queue=[]
  const link=seat=>({seat,send:packet=>queue.push({seat,packet})})
  const pair=[0,1].map(i=>new CityMatch(7,{},i===0,{},0,link(i),new Map(),true))
  const parked=pair.map(m=>m.remote)
  const deliver=()=>{while(queue.length){
    const {seat,packet}=queue.shift()
    pair[1-seat].receiveCity(packet,seat,{})
  }}
  for(const m of pair)m.onLeg=()=>{}
  const tick=(i,s)=>pair[i].update({player:{s}},.016,performance.now())
  for(let i=0;i<passes.length;i++){
    pair[i%2].trip.request(i)
    deliver()
    for(const dir of [-1,1]){
      for(const m of pair){
        assert.equal(m.trip.pass,i)
        assert.equal(m.trip.direction,dir)
      }
      pair[0].trip.arrived=true
      tick(0,tougeLength)
      deliver()
      assert.equal(pair[1].previous.car.s,tougeLength)
      assert.equal(pair[0].trip.direction,dir)
      pair[1].trip.arrived=true
      tick(1,tougeLength)
      const late=queue[0].packet
      deliver()
      tick(0,tougeLength)
      deliver()
      pair[0].receiveCity(late,1,{})
      assert.equal(pair[0].previous,null)
    }
    pair.forEach((m,j)=>{
      assert.equal(m.trip.direction,0)
      assert.equal(m.remote,parked[j])
    })
  }
})
