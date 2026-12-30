#!/usr/bin/env python3
"""Original X41 moving City paired CPU population witness, no native activation.
Reuse exact already-qualified stock camera/pose and original input tape. Only
change projection/extent; execute original source visibility and Three lists.
"""
import argparse,gzip,hashlib,json,os,re,subprocess,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TAPE='3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'
DYNAMIC='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7'
PRODUCER='69ecaed9bd7e657cde08e4180527b7cb979be3f00af36106f1b87861de275076'
OPTICS='7e310f3d6c1ac3d1d34207f19dd2279f0ccfffa84cdc2910567cfb2bc79b01ec'
PROFILES={'reference':(896,414,0),'actual-off':(985,455,0),'actual-wide70':(985,455,70),'actual-wide100':(985,455,100)}
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def read_pinned(p,d):
 b=p.read_bytes();need(sha(b)==d,'source drift '+str(p));return b
def change(s,old,new):
 need(s.count(old)==1,'exact source seam drift '+old[:100]);return s.replace(old,new,1)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('tape',type=Path);p.add_argument('out',type=Path);p.add_argument('profile',choices=PROFILES);a=p.parse_args()
 owner=a.owner.resolve();out=a.out.resolve();need(not out.exists() and owner not in out.parents and ROOT not in out.parents,'fresh isolated output')
 need(subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER,'owner pin')
 frame=owner/'native/ios/city-lab/frame';original=frame/'advanced-city-population-source-x34/generate-population-source.mjs'
 s=read_pinned(original,PRODUCER).decode();tape=read_pinned(a.tape,TAPE)
 raw=gzip.decompress((frame/'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz').read_bytes());need(sha(raw)==DYNAMIC,'original dynamic witness drift');dyn=json.loads(raw)
 need(dyn['pin']==PIN and dyn['tapeSHA']==TAPE and len(dyn['rows'])==1202,'source identity')
 lens=ROOT/'src/lens-optics.js';read_pinned(lens,OPTICS);read_pinned(ROOT/'src/title-tape.js','418c736715d341514c737f1996071ac29d03cbc9d1d32ddb1fa7247ca9dd4db3')
 w,h,strength=PROFILES[a.profile]
 # The previously sealed camera stream is input to visibility only, never
 # to City.step. The original source full snapshot is re-compared each tick.
 with tempfile.TemporaryDirectory(prefix='hwy-wide-population-') as name:
  temp=Path(name);poses=temp/'poses.json';script=temp/'population.mjs'
  traces=[]
  for trace in ('helios134','helios135'):
   rows=[]
   for r in dyn['rows']:
    if r['trace']!=trace:continue
    q={k:v for k,v in r.items() if k not in ('population','trace')};q.update(supported=True,width=w,height=h,phase=r['population']['phase'],actionIndex=r['population']['actionIndex']);rows.append(q)
   need([r['tick'] for r in rows]==list(range(601)),'trace order');traces.append({'name':trace,'rows':rows})
  wire=json.dumps({'pin':PIN,'traces':traces},separators=(',',':'),ensure_ascii=False).encode();poses.write_bytes(wire)
  s=re.sub(r"from '(\.\./[^']+)'",lambda m:"from '"+(original.parent/m[1]).resolve().as_uri()+"'",s)
  s=change(s,"fileURLToPath(new URL('../../../../../',import.meta.url))",json.dumps(str(owner)+'/'))
  s='import {wideFisheyeFov,wideBarrelCoefficient} from '+json.dumps(lens.as_uri())+'\n'+s
  s=change(s,'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',TAPE)
  s=change(s,'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e',sha(wire))
  s=change(s,'original.length,66157197','original.length,4483223');s=change(s,'advanced.length,14876247','advanced.length,'+str(len(wire)))
  # Same trace starts as qualified X41 adaptation; same City constructor.
  s=change(s,'const {fresh,snapshot}=new Function','const {city,snapshot}=new Function');s=change(s,'return {fresh,snapshot};','return {city,snapshot};')
  s=change(s,'const recovery=createRecoveryWitness',"const fresh=name=>{const id=Number(name.slice(6)),c=blocks.chunks[id];assert([134,135].includes(id));return city({x:c.x-56,z:c.z,azimuth:0})}\n const recovery=createRecoveryWitness")
  s=change(s,'tape.traces.entries()','tape.traces.slice(0,2).entries()');s=change(s,'assert.equal(rows.length,3080)','assert.equal(rows.length,1202)')
  # Check every original stock matrix BEFORE changing only its aperture.
  # Actual drawable dimensions may differ from UIKit points. Near/far and
  # world pose are identical; use Three's actual perspective math.
  s=change(s,'frustum.setFromProjectionMatrix(clip)\n   if(mutation',f'''const strength={strength}/100,capture=wideFisheyeFov(sample.camera.fov,strength),k=wideBarrelCoefficient(sample.camera.fov,capture,strength)
   assert.equal(sample.camera.fov,53);assert(k>=0&&k<=.7)
   if(strength!==0 || sample.width!==896 || sample.height!==414){{
     camera.fov=capture;camera.aspect=sample.width/sample.height;camera.near=.23;camera.far=915;camera.updateProjectionMatrix();clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     for(const i of [2,3,6,7,10,11,14,15])assert(Math.abs(clip.elements[i]-sample.camera.glClip[i])<1e-8,'unchanged depth / pose')
   }}
   frustum.setFromProjectionMatrix(clip)
   if(mutation''')
  s=change(s,'const detailed=tiles();','''const detailed=tiles();
   const dynamicRanges=readBlocks.shadowCasters().map(m=>{const id=owners.blocks.objects.indexOf(m)-1,{start,count}=m.geometry.drawRange,ix=m.geometry.index.array,tint=m.geometry.attributes.tint.array;let omitted=0;
     for(let i=start;i<start+count;i+=3){const k=tint[4*ix[i]+3];assert(k===tint[4*ix[i+1]+3]&&k===tint[4*ix[i+2]+3]);if(!(k<=23||k===32||(k>=40&&k<=56)))omitted+=3}
     return [id,start,count,omitted,m.material===inner?1:0,m.position.x,m.position.z]});assert.equal(dynamicRanges.length,detailed.length);
   ''')
  # Keep original full row order. For traffic/street use exact row bytes as
  # source witnesses, not invented fleet IDs. For trees/relic/parked actual
  # original stable IDs are already collected by the old producer.
  s=change(s,'rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,time:g.time,trafficClock:g.trafficFlow.clock,palmHits,pineHits,parkedHidden,detailed,distant,instances:typed,moving,glowPoints:points,ordered})','''const batchRecords=(name)=>owners[name].objects.map(m=>{
     const id=label.get(m),drawn=actual.has(id),count=drawn?(m.isInstancedMesh?m.count:m.geometry.isInstancedBufferGeometry?m.geometry.instanceCount:m.geometry.drawRange.count):0;
     assert(Number.isSafeInteger(count)&&count>=0,id+' source row count');
     const hashes=drawn&&m.isInstancedMesh?Array.from({length:count},(_,n)=>hash(readBytes(m.instanceMatrix.array.subarray(n*16,(n+1)*16)))):[];
     const offsets=name==='ground'?Array.from(m.geometry.attributes.tileOrigin.array.subarray(0,count*2)):[];
     return {id,count,hashes,offsets};
   }).filter(r=>r.count>0);
   rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,time:g.time,trafficClock:g.trafficFlow.clock,palmHits,pineHits,parkedHidden,detailed,dynamicRanges,distant,instances:typed,moving,glowPoints:points,ordered,
     street:owners.street.objects.map((m,i)=>[streetNames[i],actual.has('street.'+streetNames[i])?(m.isInstancedMesh?m.count:m.geometry.drawRange.count):0]).filter(r=>r[1]>0),
     streetRows:batchRecords('street'),trafficRows:batchRecords('traffic'),terrainRows:batchRecords('ground'),capture,k,width:sample.width,height:sample.height,eye:sample.camera.eye,glClip:clip.elements.slice()})''')
  s=change(s,'JSON.stringify(combined?{pin,tree,originalSHA,advancedSHA,sourceDigests,threeSource:out.threeSource,profile:out.profile,rows:combinedRows}:out)','JSON.stringify({pin,tree,originalSHA,advancedSHA,sourceDigests,profile:out.profile,coverage,rows})')
  script.write_text(s)
  subprocess.run(['node',script,a.tape.resolve(),poses,out,'combined'],check=True)
 print('ASHLEY_CITY_WIDE_POPULATION_CAPTURE profile='+a.profile+' sha='+sha(out.read_bytes()),flush=True)
if __name__=='__main__':main()
