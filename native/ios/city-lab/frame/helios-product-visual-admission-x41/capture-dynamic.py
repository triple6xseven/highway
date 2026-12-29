#!/usr/bin/env python3
"""Replay original X38 raw inputs through exact source X32/X34 producers.
Only disposable script adaptations; authenticate source and same full snapshots.
"""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import json, os, re, subprocess, sys, gzip
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
FRAME=HERE.parent
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TAPE='3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'

def digest(b):return sha256(b).hexdigest()
def source(name,expected):
 p=FRAME/name
 raw=p.read_bytes();assert digest(raw)==expected
 s=raw.decode()
 # Resolve original script-relative imports/root for disposable copy.
 s=re.sub(r"from '(\.\./[^']+)'",lambda m:"from '"+(p.parent/m[1]).resolve().as_uri()+"'",s)
 s=s.replace("fileURLToPath(new URL('../../../../../',import.meta.url))",json.dumps(str(ROOT)+'/'))
 return s

def change(s,old,new):
 assert s.count(old)==1,old
 return s.replace(old,new)

def helio(s):
 s=change(s,'const {fresh,snapshot}=new Function','const {city,snapshot}=new Function')
 s=change(s,'return {fresh,snapshot};','return {city,snapshot};')
 # Reuse actual X38 named source travel coordinates, not arbitrary restore.
 marker='const recovery=createRecoveryWitness'
 s=change(s,marker,"const fresh=name=>{const id=Number(name.slice(6)),c=blocks.chunks[id];assert([134,135].includes(id));return city({x:c.x-56,z:c.z,azimuth:0})}\n "+marker)
 return s

def advanced(out,oracle,height):
 s=source('advanced-original-source-x32/generate-advanced-source.mjs','771ec6241820b139c2cac303bb28da52ef30a2884e602d27e012c17d01e68e64')
 s=change(s,'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',TAPE)
 s=change(s,'baseBytes.length,66157197','baseBytes.length,4483223')
 s=change(s,'const supportedOwners=[169,170,171,187,188,189]','const supportedOwners=[133,134,135,136,151,154,169,170,171,187,188,189,190]')
 s=helio(s)
 s=change(s,'for(const trace of tape.traces){','for(const trace of tape.traces.slice(0,2)){trace.recoveries=[];')
 s=change(s,'const schedule=[1,3,2,5,4,6]','const schedule=[1]')
 s=change(s,'const [w,h]=frameIndex%29<17?[896,414]:[414,896];','const [w,h]=[896,414];')
 s=change(s,"if(!doRecover){capture(tick,'step',row.expected);if(tick%11===0)capture(tick,'repeat',row.expected)}","if(!doRecover){capture(tick,'step',row.expected)}")
 s=change(s,";assert.deepEqual(plain(recovery.selection(g)),trace.initialRecovery,trace.name+' original initial recovery query')",'')
 s=change(s,'assert(coverage.actualTicks>8000&&coverage.actualRecoveries===13&&coverage.blocked===4&&coverage.westRows>0&&coverage.reverseRows>0&&coverage.variableSpins>0&&coverage.outsideSixPatches>0&&coverage.negativeZeroRecover===1)','assert(coverage.actualTicks===1200&&coverage.rows===1202&&coverage.poseRows===1202&&coverage.reverseRows>0&&coverage.variableSpins>0&&coverage.outsideSixPatches>0)')
 # Authentic original X37 source uniform computation, but use the actual
 # sprung/car pose and clock derived by original source X32 rather than
 # evaluating the controlled stationary stand-in.
 s=change(s,"'src/physics/burnout.js']","'src/physics/burnout.js','src/city/air.js','src/graphics.js','src/rain.js']")
 s=change(s,'surface,burnout]=await','surface,burnout,air,graphics,rain]=await')
 s=change(s,'const glToMetal=new T.Matrix4()', '''const worldText=await readFile(join(temp,'src/world.js'),'utf8'),tideText=await readFile(join(temp,'src/city/tide.js'),'utf8')
 const exact=(text,line)=>{assert(text.includes(line),line);return line}
 const updateRaw=new Function('u','p','g','dt','visibility',[exact(view,'u.clock.value+=dt'),exact(view,'u.reach.value=visibility.city'),exact(view,'u.horizonRange.value=Math.min(680,visibility.skyline)'),exact(view,'u.lift.value=p.airY'),exact(view,'u.carEye.value.set(p.brake,0,0)')].join('\\n'))
 const graphicsApply=new Function('u','pressure','plan','quality','e',[exact(worldText,"u.detail.value=pressure||plan.eco?0:quality==='ultra'?2:quality==='high'||(quality==='auto'&&plan.scale>=1.8)?1:0"),exact(worldText,'u.fullMirror.value=pressure||plan.simple?0:1'),exact(worldText,"u.shadowRange.value=plan.shadows==='off'?0:pressure||plan.eco||plan.shadows==='near'?38:116"),exact(worldText,'u.playerShadow.value=+e.playerShadow')].join('\\n'))
 const tide=new Function('u','g','reduced',exact(view,'u.tideTime.value=g.time*(reduced ? .31 : 1)'))
 const dryTide=new Function('u','sonar',exact(tideText,'u.choirChord.value=0\\n    sonar.w=0'));assert(tideText.includes('if(!group.visible)return'))
 const plan=graphics.renderPlan({ios:true,android:false,tier:'standard'},'eco',graphics.normalizeGraphics({adaptiveQuality:false,experimental:{fisheyeMode:'off',playerShadow:false}}))
 const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
 function matOwner(){const u={clock:scalar(0),flow:scalar(0),tideTime:scalar(0),abyss:scalar(0),magic:scalar(0),submerged:scalar(0),groundTint:vec3(),horizonColor:vec3(),fullMirror:scalar(1),detail:scalar(0),lampOrigin:vec4(),lampSpread:vec3(),carEye:vec3(),sonar:vec4(),choirChord:scalar(0),lift:scalar(0),courtPulse:scalar(0),shadowRange:scalar(116),playerShadow:scalar(0),resolution:scalar(new T.Vector2(896,414))};const scene=new T.Scene(),sky=air.makeAtmosphere(scene,u),r=rain.rainCurtain(u,{storm:()=>{}},true);graphicsApply(u,0,plan,'eco',plan.experimental);return {u,scene,sky,r}}
 const row4=v=>v.toArray().concat(0,0,0,0).slice(0,4)
 const glToMetal=new T.Matrix4()''')
 s=change(s,'const rows=[]\n  function exact','const rows=[],mat=matOwner()\n  function exact')
 s=change(s,'row.terrain={reach:vis.city,bins}', '''row.terrain={reach:vis.city,bins}
   const {u:mu,scene:ms,sky,r}=mat;updateRaw(mu,p,g,dt,vis);hero.userData.lamps(mu.lampOrigin.value,mu.lampSpread.value);r.apply(ms,g,true,true,dt);tide(mu,g,true);sky(p,camera,true);assert.equal(mu.abyss.value,0);dryTide(mu,mu.sonar.value)
   row.material=[row4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>row4(mu[n].value)),[mu.clock.value,mu.tideTime.value,mu.submerged.value,mu.abyss.value],[mu.reach.value,mu.horizonRange.value,mu.twilight.value,mu.detail.value],[mu.fullMirror.value,mu.lift.value,mu.courtPulse.value,mu.shadowRange.value],[mu.playerShadow.value,mu.choirChord.value,0,0]].map(v=>v.map(Math.fround));assert(row.material.flat().every(Number.isFinite))''')
 with TemporaryDirectory(prefix='x41-advanced-src-') as name:
  p=Path(name)/'replay.mjs';p.write_text(s)
  subprocess.run(['node',p,oracle,height,out],check=True)

def population(out,oracle,advanced_path):
 s=source('advanced-city-population-source-x34/generate-population-source.mjs','69ecaed9bd7e657cde08e4180527b7cb979be3f00af36106f1b87861de275076')
 s=change(s,'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',TAPE)
 raw=advanced_path.read_bytes();s=change(s,'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e',digest(raw))
 s=change(s,'original.length,66157197','original.length,4483223');s=change(s,'advanced.length,14876247','advanced.length,'+str(len(raw)))
 s=helio(s);s=change(s,'tape.traces.entries()','tape.traces.slice(0,2).entries()')
 s=change(s,'assert.equal(rows.length,3080)','assert.equal(rows.length,1202)')
 s=change(s,'const detailed=tiles();','''const detailed=tiles();
   const dynamicRanges=readBlocks.shadowCasters().map(m=>{const id=owners.blocks.objects.indexOf(m)-1,{start,count}=m.geometry.drawRange,ix=m.geometry.index.array,tint=m.geometry.attributes.tint.array;let omitted=0;
     for(let i=start;i<start+count;i+=3){const k=tint[4*ix[i]+3];assert(k===tint[4*ix[i+1]+3]&&k===tint[4*ix[i+2]+3]);if(!(k<=23||k===32||(k>=40&&k<=56)))omitted+=3}
     return [id,start,count,omitted,m.material===inner?1:0,m.position.x,m.position.z]});assert.equal(dynamicRanges.length,detailed.length);
   ''')
 # Actual visible Three list, including independent unsupported layers. No
 # aggregated 'total objects' as a substitute for missing material triangles.
 s=change(s,'rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,time:g.time,trafficClock:g.trafficFlow.clock,palmHits,pineHits,parkedHidden,detailed,distant,instances:typed,moving,glowPoints:points,ordered})','''rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,time:g.time,trafficClock:g.trafficFlow.clock,palmHits,pineHits,parkedHidden,detailed,dynamicRanges,distant,instances:typed,moving,glowPoints:points,ordered,
     street:owners.street.objects.map((m,i)=>[streetNames[i],actual.has('street.'+streetNames[i])?(m.isInstancedMesh?m.count:m.geometry.drawRange.count):0]).filter(r=>r[1]>0)})''')
 s=change(s,'JSON.stringify(combined?{pin,tree,originalSHA,advancedSHA,sourceDigests,threeSource:out.threeSource,profile:out.profile,rows:combinedRows}:out)','JSON.stringify({pin,tree,originalSHA,advancedSHA,sourceDigests,profile:out.profile,coverage,rows})')
 with TemporaryDirectory(prefix='x41-population-src-') as name:
  p=Path(name)/'replay.mjs';p.write_text(s)
  subprocess.run(['node',p,oracle,advanced_path,out,'combined'],check=True)

def main():
 assert len(sys.argv)==4,'capture-dynamic.py ORACLE HEIGHTFIELD FRESH_OUTPUT_DIRECTORY'
 oracle,height,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert digest(oracle.read_bytes())==TAPE
 out.mkdir(parents=True,exist_ok=False)
 advanced(out/'advanced.json',oracle,height)
 population(out/'population.json',oracle,out/'advanced.json')
 a=(out/'advanced.json').read_bytes();b=(out/'population.json').read_bytes()
 aa=json.loads(a);bb=json.loads(b);print('X41_DYNAMIC_CAPTURE',len(a),digest(a),len(b),digest(b))
 flat=[(t['name'],r) for t in aa['traces'] for r in t['rows']]
 assert len(flat)==len(bb['rows'])==1202
 rows=[]
 for (trace,v),p in zip(flat,bb['rows']):
  assert (trace,v['tick'])==(p['trace'],p['tick']) and v['supported']
  # Compact immutable witness contains source values for native coverage
  # compare, not source pose injection. Retain the full originals separately.
  rows.append(dict(trace=trace,tick=v['tick'],warp=v['warp'],dt=v['dt'],reset=v['reset'],time=v['time'],state=v['state'],camera=v['camera'],pose=v['pose'],terrain=v['terrain'],material=v['material'],population=p))
 wire=(json.dumps(dict(schema=1,pin=PIN,tree=aa['tree'],tapeSHA=TAPE,advancedSHA=digest(a),populationSHA=digest(b),rows=rows),separators=(',',':'),ensure_ascii=False)+'\n').encode()
 (out/'SourceDynamic.v1.json.gz').write_bytes(gzip.compress(wire,compresslevel=9,mtime=0))
 print('X41_DYNAMIC_FIXTURE',len(wire),digest(wire),'compressed',digest((out/'SourceDynamic.v1.json.gz').read_bytes()))
if __name__=='__main__':main()
