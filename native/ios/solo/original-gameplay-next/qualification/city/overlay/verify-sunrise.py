#!/usr/bin/env python3
"""Independent actual Sunrise named-route/shared-scene evidence verifier.
The original mesh's authenticated kind3 index ordinals are decoded directly;
no source draw count or color claim follows from a host-only route receipt.
No claim of isolated per-pixel ramp ownership or physical iPhone rendering.
"""
from pathlib import Path
import hashlib,json,math,struct,sys,array,argparse
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
SOURCE='61a53b52680ecf348212c2052364157a89366713c30fbe6d25a1634bf329fb51'
CHECKPOINTS='568d4d57529f394ae14830255151cc368851bad75dc4ad05c667ecea26c43220'
TICKS=[0,462,500,539,540,760,995,996,1116]

def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert H(b)==h,(p,H(b),h);return b

def inputs(resources,tapes):
 pins=json.loads((D/'CityResourceProjection.json').read_text());root=resources/'CityPopulationAssetsV1/Buildings';mp='CityPopulationAssetsV1/Buildings/buildings.v1.json';bp='CityPopulationAssetsV1/Buildings/BuildingTiles.native.bin'
 m=json.loads(pinned(resources/mp,pins[mp]));raw=pinned(resources/bp,pins[bp]);r=next(q for q in m['rows'] if q['id']==153)
 assert r['packed'] is True and (r['vertices'],r['indices'],r['vertexOffset'],r['indexOffset'],r['indexStride'])==(1378,3462,1605148,1627196,2) and r['kinds']['3']==108
 assert H(raw[r['vertexOffset']:r['indexOffset']])==r['vertexSHA256'] and H(raw[r['indexOffset']:r['indexOffset']+r['indices']*2])==r['indexSHA256']
 ids=set();triangles=0
 for j in range(0,r['indices'],3):
  ix=struct.unpack_from('<3H',raw,r['indexOffset']+j*2);k=[raw[r['vertexOffset']+16*i+15] for i in ix];assert len(set(k))==1 and max(ix)<r['vertices']
  if k[0]==3:ids.update(range(j,j+3));triangles+=1
 assert len(ids)==108 and triangles==36
 tape=json.loads(pinned(tapes/'sunrise.json',SOURCE));checks=json.loads(pinned(tapes/'sunrise-checkpoints.json',CHECKPOINTS));assert len(tape['rows'])==len(checks)==1116 and tape['spawn']==[6,-189,math.pi] and tape['initialWarp']==1 and tape['firstRamp']==462
 assert [q['tick'] for q in tape['changes']]==[540,996] and sum(q['airborne'] for q in tape['rows'])==456
 return ids,tape

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--check-source',action='store_true');p.add_argument('--expected-graph',help='exact current composed and source-verified graph');p.add_argument('actual',type=Path);p.add_argument('resources',type=Path);p.add_argument('tapes',type=Path);p.add_argument('out',type=Path);a=p.parse_args();ids,tape=inputs(a.resources,a.tapes)
 if a.check_source:print('SUNRISE_SOURCE_INPUT_PASS exact original 36 triangles and1116 route/checkpoint rows, actualApple=false');return
 root=a.actual;receipt=json.loads((root/'ACTUAL-AGGREGATE-RECEIPT.json').read_text());assert receipt['actualApple'] is True and receipt['oneExistingSharedPass'] is True and receipt['physicalIPhone'] is False and receipt['productActivated'] is False
 assert len(receipt['routes'])==10 and a.expected_graph is not None and len(a.expected_graph)==64 and receipt['sourceGraph']==a.expected_graph
 s=receipt['sunrise'];assert s['namedArrival']==[6,-189,math.pi] and s['namedArrivalSamePhysicalOwner'] and s['matchedHalo']==[134,135,152,153,170,171,188,189] and (s['ticks'],s['rampEntry'],s['takeoff'],s['landing'],s['airborneTicks'],s['postLandingTicks'])==(1116,462,540,996,456,120)
 assert s['authoredRampIndices']==len(ids) and s['sourceCheckpointSHA']==CHECKPOINTS
 rr=next(q for q in receipt['routes'] if q['route']=='sunrise');assert rr['tapeSHA']==SOURCE and rr['ticks']==1116 and rr['sourceCallbacks']==1117
 draws=s['actualSharedSceneDraws'];assert [q['tick'] for q in draws]==TICKS
 actual=[];colorDigests=set();depthDigests=set();maxVisual=0.;rampDraws=[];rawFiles=set()
 for q in draws:
  t=q['tick'];x=q['source'];planes=q['planes'];w,h=planes['width'],planes['height'];assert (w,h)==(986,455)
  for n in ('color','depth'):
   assert planes[n]==f'sunrise-{t}-{n}.bin' and planes[n] not in rawFiles;rawFiles.add(planes[n])
  color=pinned(root/planes['color'],planes['colorSHA']);depth=pinned(root/planes['depth'],planes['depthSHA']);assert len(color)==len(depth)==w*h*4
  colorDigests.add(H(color));depthDigests.add(H(depth));z=array.array('f');z.frombytes(depth)
  if sys.byteorder!='little':z.byteswap()
  assert all(math.isfinite(f) and 0<=f<=1 for f in z) and any(f<1 for f in z) and any(color[3::4]),'actual nonempty covered shared render'
  assert q['packet']==f'sunrise-{t}-packet.json' and q['packet'] not in rawFiles;rawFiles.add(q['packet']);packet=json.loads(pinned(root/q['packet'],q['packetSHA']));assert packet['tick']==t and packet['owner']==q['owner'] and packet['counts']==q['drawCounts'] and 0<len(packet['physics'])<=4 and len(packet['counts'])==31
  runs=x['selectedRampRuns'];assert all(0<=a<b<=3462 and a%3==b%3==0 for a,b in runs) and all(a[1]<=b[0] for a,b in zip(runs,runs[1:]));selected=sum(i in ids for a,b in runs for i in range(a,b));assert selected==x['selectedRampIndices'] and selected%3==0 and selected<=108
  if 462<=t<=539 and selected:rampDraws.append(t)
  if t:
   r=tape['rows'][t-1];v=r['visual'];want=v['model']+[v['sceneDirection'],v['cameraBase'],v['frontSpin'],v['rearSpin']];assert len(want)==len(x['pose'])==20
   e=max(abs(a-b) for a,b in zip(x['pose'],want));assert e<1e-8;maxVisual=max(maxVisual,e)
   assert x['airborne']==r['airborne'] and x['groundRampID']==r['rampID'] and q['owner']==r['owner'] and abs(packet['x']-r['pose'][0])<=2e-10 and abs(packet['z']-r['pose'][1])<=max(2e-10,abs(r['pose'][1])*2e-12) and abs(packet['bodyAltitude']-r['pose'][2])<=max(2e-10,abs(r['pose'][2])*2e-12)
  else:assert packet['x']==6 and packet['z']==-189 and not x['airborne'] and x['groundRampID'] is None
  actual.append({'tick':t,'owner':q['owner'],'rampIndicesInActualSelectedDrawRanges':selected,'coveredDepthPixels':sum(f<1 for f in z),'colorSHA':H(color),'depthSHA':H(depth)})
 assert len(colorDigests)>=6 and len(depthDigests)>=6 and rampDraws and maxVisual==s['maxVisualResidual']
 result={'schema':1,'productGraph':receipt['sourceGraph'],'sourceTapeSHA':SOURCE,'sourceCheckpointSHA':CHECKPOINTS,'physicalTicks':1116,'actualAppleSharedScene':True,'actualNamedArrival':True,'matchedOriginalRampIndices':108,'actualSourceRampDrawSamplesBeforeLaunch':rampDraws,'actualFrames':actual,'sourceBodyVisualMaxResidual':maxVisual,'perPixelRampPrimitiveAttribution':False,'physicalIPhone':False,'automaticProductFlagGrant':False}
 a.out.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('SUNRISE_ACTUAL_APPLE_SHARED_SCENE_PASS',len(actual),'sourceRampSamples',rampDraws,'product=false physicalIPhone=false')
if __name__=='__main__':main()
