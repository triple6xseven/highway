#!/usr/bin/env python3
import hashlib,json,pathlib,re,subprocess,sys
assert __debug__ and len(sys.argv)==6
root,ember,aurora,log,out=map(lambda p:pathlib.Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
raw=(root/'MANIFEST.json').read_bytes();assert H(raw)=='f020bf79c2dcab4908a882caf4c9bca3320e5b04a8b8755cb6cf3859efa47bfc'
r=json.loads(raw);assert r['sourceRevision']=='2bb35b1ea71b80acae63d5effbf8e616adc08274' and r['sourceTree']=='bdbde5d7dbbece7035d350a02891de8e59e17daf' and r['sourceOnly'] and [p['index']for p in r['routes']]==[6,7]
lines=[];expected=[(12320,0,12320,279),(12086,1,12326,45),(12406,0,12406,58),(12112,0,12112,0)];observed=[];pins={}
for route,source in zip(r['routes'],(ember,aurora)):
 target=source/f'route{route["index"]}-attack-clean-pulse100.attack.json';assert H(target.read_bytes())==route['sourceTargetSHA256'];assert route['reverse'] is None and all(x['format'] and x['qualified']==(route['targetCorrected'] if x['index']==route['index']else None)for x in route['crossRoute'])
 for c in route['cases']:
  assert c['finish'] and not c['invalid'] and c['sourceTwinExactTicks']==c['tick'] and not c['air'] and c['groupBytes']==5*c['groups'] and c['consumedBytes']==5*c['tick']
  for ext,key in (('.bin','groupSHA256'),('.attack.json','tapeSHA256')):
   p=root/(c['id']+ext);assert H(p.read_bytes())==c[key];pins[p.name]=c[key]
  count=len(c['visible'])+int(c['seamBefore']is not None)+int(c['seamAfter']is not None)
  lines.append(f'EIGHT_ROUTE_REAL_DIGITAL_PAIR_PASS {c["id"]} {c["tick"]} {c["hits"]} {c["corrected"]} {c["tailTicks"]} {count} actualGPU false');observed.append((c['tick'],c['hits'],c['corrected'],c['tailTicks']))
assert observed==expected and sum(t[0]for t in observed)==48924
lines.append('EIGHT_ROUTE_DIGITAL_PAIRS_HOST_PASS 48924 no Apple GPU');assert log.read_text().splitlines()==lines,log.read_text()
rev=subprocess.check_output(['git','-C',str(pathlib.Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',rev)
out.write_bytes(C({'sourceRevision':rev,'sourceGraph':'e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78','originalPairSHA256':H(raw),'originalPairTicks':48924,'actualNativeDigitalPhysicalTwin':True,'actualNativeGhostSampleAndFreeze':True,'exactOriginalPressureAndTape':True,'actualAppleGPU':False,'actualUIKit':False,'physicalIPhone':False,'rawHostSHA256':H(log.read_bytes()),'fixturePins':pins}))
print('EIGHT_ROUTE_EXACT_NATIVE_PAIRED_HOST_RECEIPT_PASS',48924,rev)
