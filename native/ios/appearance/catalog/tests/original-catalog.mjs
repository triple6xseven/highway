import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {models,carTitle,stockFinish,streetBench,rims} from '../../../../../src/garage.js'
import {profiles,getSetup,selectPreset} from '../../../../../src/physics/profiles.js'
import {builds} from '../../../../../src/arcade.js'
import {familyOf,ramanchikId} from '../../../../../src/collection.js'
import {paintOf} from '../../../../../src/paint.js'
const nativeFile=new URL('../GarageCatalogData.generated.swift',import.meta.url)
assert.equal(models.length,33)
assert.equal(profiles.length,models.length)
assert.equal(builds.length,models.length)
assert.equal(streetBench.length,models.length)
assert.equal(models[31][0],'ZXC mobile')
assert.equal(carTitle(ramanchikId),'TAXI RAMANCHIK')
// Only the source-only parts of the card are generated. The Swift card joins
// these rows to the existing native tuning and finish registries by verified ID.
const cards=models.map((model,id)=>{
  const p=getSetup(id,selectPreset(null,'street')), b=streetBench[id], c=builds[id], f=stockFinish(id)
  assert.equal(model[0],p.name);assert.equal(b.name,p.name)
  assert.equal(model[1],p.description+' · '+p.drive)
  return {id,name:p.name,title:carTitle(id),drive:p.drive,description:p.description,
    style:p.style,drift:p.drift,familyID:familyOf(id),
    secondsTo100:b.secondsTo100,peakKmh:b.peakKmh,stopMetres:b.stopMetres,
    classicTopKmh:Math.round(c.top*3.6),classicPowerPercent:Math.round(c.power*100),
    classicGrip:c.grip,classicSlideDegrees:Math.round(c.loose*180/Math.PI),
    mass:p.mass,hp:p.hp,torque:p.torque,grip:p.grip,driveFront:p.driveFront,
    wheelbase:p.wheelbase,frontWeight:p.frontWeight,finalDrive:p.finalDrive,gears:p.gears,
    paintRGB:paintOf(f),rimRGB:rims[f.rim][1]}
})
const src='// Generated from the original garage/bench/collection/Classic rows. Do not edit by hand.\n'+
  'extension GarageCatalogSourceRow {\n    static let original: [Self] = [\n'+
  cards.map(x=>'        .init('+['id','name','title','familyID','secondsTo100','peakKmh','stopMetres',
    'classicTopKmh','classicPowerPercent','classicGrip','classicSlideDegrees'].map(k=>k+': '+JSON.stringify(x[k])).join(', ')+')').join(',\n')+'\n    ]\n}\n'
if(process.argv[2]==='--write')writeFileSync(nativeFile,src)
else {
  assert.equal(readFileSync(nativeFile,'utf8'),src,'native garage rows drifted; regenerate deliberately')
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(cards))
}
console.log('GARAGE_CATALOG_ORIGINAL_PASS rows='+cards.length+' drives='+new Set(cards.map(x=>x.drive)).size)
