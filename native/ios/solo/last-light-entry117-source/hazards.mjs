import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [repo,sourcePins,collision]=process.argv.slice(2),pins=JSON.parse(fs.readFileSync(sourcePins))
const sha=b=>createHash('sha256').update(b).digest('hex')
for(const [p,,hash] of pins.rows)assert.equal(sha(fs.readFileSync(path.join(repo,p))),hash,p)
const c=fs.readFileSync(collision);assert.equal(sha(c),'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
const source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {City,floorAt}=await source('src/city/drive.js'),{chunkIndex,insideSolid,obstacles}=await source('src/city/blocks.js')
const {elevation,street,reefBoundary,oceanDepth}=await source('src/city/atlas.js'),{rampBlocksStop}=await source('src/city/ramp-walls.js')
const {setWeather,sampleWeather}=await source('src/conditions.js')
const ids=[273,274,275,699,700,707,708,1274,1275,1276,1277,1278,1279]
const manifest=JSON.parse(c)
for(const i of ids){const q=obstacles[i],r=manifest.staticRecords[i];for(const k of Object.keys(r))assert.equal(q[k],r[k])}
const probes=[[-3,-231.08366295174125,0],[-3,-241,0],[3,-241,0],[-3,-290,0],[-3,-300,0],[3,-300,0],[-12.7,-290,0.5],[12.7,-290,0.5],...ids.slice(0,3).map(i=>[obstacles[i].x,obstacles[i].z,obstacles[i].top])]
const output=probes.map(([x,z,a])=>{const f=floorAt(x,z,a);return {x,z,altitude:a,owner:chunkIndex(x,z),base:elevation(x,z),floor:f.y,gx:f.gx,gz:f.gz,ramp:f.ramp?.name??null,structure:f.structure?.kind??null,fixture:f.structure?.districtFixture??null,street:street(x,z),reefBoundary:reefBoundary(x,z),oceanDepth:oceanDepth(x,z),stop:rampBlocksStop(x,z,f.y),solid:insideSolid(x,f.y+.7,z,2.5)}})
assert.equal(output[0].owner,134);assert.equal(output[0].floor,0);assert.equal(output[0].oceanDepth,0)
assert.equal(output[1].owner,116);assert.equal(output[2].owner,117);assert.equal(output[1].floor,0)
assert(output[4].oceanDepth>0);assert(output[5].oceanDepth>0)
assert(output[6].fixture==='reef-lock');assert(output[7].fixture==='reef-lock')
assert(output.slice(8).every(p=>p.structure==='rock' && p.floor>p.base))
const g=new City(123,31,'sport');setWeather(g,'rain')
const grip=sampleWeather(g.weather,0);assert.equal(g.weather.wet,1);assert.equal(grip,0.795)
console.log(JSON.stringify({probes:output,originalRainGrip:grip,nativeRainAdmitted:false,rockSolverAdmitted:false,reefLockAdmitted:false,nativeCentersAdmitted:false},null,2))
