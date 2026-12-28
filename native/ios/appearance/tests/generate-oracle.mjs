// Run actual original JS functions; no translated formula in this oracle.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {kitValue,partAt,fitPart,signatureKit} from '../../../../src/body-kit-code.js'
import {toggleBodyStock,equipBodyKit,spareBodyKit} from '../../../../src/garage-body-stock.js'
import {profiles} from '../../../../src/physics/profiles.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
const pinned={
 'src/body-kit-code.js':'717808a58cca52d3c9e5218090f6e780adc0cb13a6ef95ec82eb5618575aa106',
 'src/garage-body-stock.js':'5da9a94355387afd3b062d50fb2e89e5e0420e909d566d698d9684b9eeaea7ae',
 'src/body-kit.js':'1b283dbb6672d5d485510eb938ae732deeba582a2fc79983143dac3da0781ac1',
 'src/physics/profiles.js':'6fa56b36b0a4fface6f469557068ac8f19d9500afe4c7e6c4f95c0b9dd715d26'
}
for(const [path,digest] of Object.entries(pinned))assert.equal(createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex'),digest,`Pinned source changed: ${path}`)
assert.equal(profiles.length,33)
const slots=[0,1,2,3,4], values=[-1,0,1,2,3,4,5,6]
const accepted=[]
for(let raw=0; raw<0x100000; raw++)if(kitValue(raw)===raw)accepted.push(raw)
assert.equal(accepted.length,5400)
const cases=accepted.map(raw=>({raw,parts:slots.map(slot=>partAt(raw,slot)),signature:signatureKit(raw),fits:slots.flatMap(slot=>values.map(part=>fitPart(raw,slot,part)))}))
const edge=[-1,0x100000,0x20000,0x800,0xd00,0x1001,0x10900,0x40001,0x41000,0x80040,2**32+4096,2**53-1]
const inputs=edge.map(raw=>({raw,normalized:kitValue(raw),parts:[-1,...slots,5].map(slot=>partAt(raw,slot)),fits:[-1,...slots,5].flatMap(slot=>values.map(part=>fitPart(raw,slot,part)))}))
// 5,400 independent state machines; use actual preference implementation and
// alternate cars. Assert the unrelated paint/rim/tuning records never change.
const stock=accepted.map((raw,i)=>{
 const car=i%profiles.length, other=(car+1)%profiles.length
 const saved={variant:car,tunes:Array.from({length:profiles.length},(_,v)=>({kit:v===car?raw:v===other?3:0,paint:v%7,rim:v%5})),tuning:{mode:'Sport'}}
 const unrelated=JSON.stringify(saved.tuning)
 const untouched=JSON.stringify(saved.tunes.map(({kit,...rest})=>rest))
 const state=()=>[saved.tunes[car].kit,spareBodyKit(saved)]
 const transitions=[]
 const toggle=()=>transitions.push({kind:'toggle',changed:toggleBodyStock(saved),state:state()})
 const equip=kit=>{const before=state();equipBodyKit(saved,kit);const after=state();transitions.push({kind:'equip',kit,changed:before[0]!==after[0]||before[1]!==after[1],state:after})}
 toggle(); equip(0); toggle(); toggle(); equip(raw===1?2:1); toggle(); toggle()
 assert.equal(saved.tunes[other].kit,3)
 assert.equal(JSON.stringify(saved.tuning),unrelated)
 assert.equal(JSON.stringify(saved.tunes.map(({kit,...rest})=>rest)),untouched)
 return {raw,car,other,transitions}
})
const result={source:'e903161bb5eac7ffd39669eca4eea086f7ddf944',vehicleCount:profiles.length,accepted,cases,inputs,stock}
const json=JSON.stringify(result)
const file=process.argv[2];if(!file)throw Error('pass an output file')
writeFileSync(file,json)
console.log(`Appearance original oracle: ${accepted.length} canonical codes of 1048576; ${cases.length*slots.length*values.length} exact fitting transitions; ${stock.length*7} stock/undo transitions; ${inputs.length} malformed integer inputs; SHA256 ${createHash('sha256').update(json).digest('hex')}`)
