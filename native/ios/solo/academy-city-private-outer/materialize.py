#!/usr/bin/env python3
"""Reconstruct exact #103 roster from #104 artifact, then actual private source union and simulator-only proof."""
from pathlib import Path
import hashlib,json,shutil,tempfile,sys
here=Path(__file__).resolve().parent;m=json.loads((here/'GRAPH.json').read_bytes());u=json.loads((here/'OUTER-GRAPH.json').read_bytes());p=json.loads((here/'PRIOR-GRAPHS.json').read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();J=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(root,count,digest):
 parts=list(root.iterdir());assert len(parts)==count and all(x.is_file()and not x.is_symlink()and x.suffix=='.swift' for x in parts);r={x.name:H(x.read_bytes())for x in parts};assert H(J(r))==digest;return r
assert not m['productActivation'] and not u['productActivation'] and u['devicePrivateGraph']==m['candidateGraph'] and u['deviceFlags']==m['flags'] and len(m['flags'])==87 and len(u['simulatorOuterWitnessFlags'])==90
if sys.argv[1]=='--verify':
 kind,root=sys.argv[2:];assert kind in ('device','simulator');scan(Path(root).resolve(),479,m['candidateGraph']if kind=='device'else u['simulatorOuterWitnessGraph']);print('PRIVATE_ACADEMY_CITY_EXACT_GRAPH_PASS',kind);sys.exit()
academy,device,simulator=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not device.exists() and not simulator.exists() and academy not in device.parents and academy not in simulator.parents
r=scan(academy,479,m['academyGraph'])
def reverse(roster,changes,expected):
 result=roster.copy()
 for n,item in changes.items():
  assert result[n]==item['after']
  if item['before'] is None:del result[n]
  else:result[n]=item['before']
 assert H(J(result))==expected
 return result
base102=reverse(r,p['prior104']['changes'],p['prior104']['base']);common=reverse(base102,p['prior102']['changed'],m['commonGraph']);assert len(common)==474
city=common|p['prior103']['cameraNetOverlays'];assert len(city)==474 and H(J(city))==m['baseGraph'] and p['prior103']['candidate']==m['baseGraph'];assert all(city[n]==h for n,h in m['preservedCityCameraLeaves'].items())
chrome=m['soleMergedChrome'];assert common[chrome['name']]==chrome['common'] and city[chrome['name']]==chrome['city'] and r[chrome['name']]==chrome['academy']
changes={f.name:f for f in (here/'city-overlays').glob('*.swift')};assert set(changes)==set(m['preservedCityCameraLeaves'])|{chrome['name']};assert all(H(f.read_bytes())==(chrome['union'] if n==chrome['name']else city[n])for n,f in changes.items())
for n,h in m['preservedAcademyLeaves'].items():assert r[n]==h
# The first real outer qualification exposed a model-only missing case.
# Prove the old #113 device roster before the sole new model replacement.
priorRoster={**r,**{n:H(f.read_bytes())for n,f in changes.items()}};assert H(J(priorRoster))==m['priorPrivateGraph']==u['priorPrivateDeviceGraph']
repair=m['menuPolicyRepair'];n=repair['name'];assert n=='OriginalNativeMenuModel.swift' and n not in changes and priorRoster[n]==repair['before'];fix=here/'menu-policy-overlay'/n;assert fix.is_file()and not fix.is_symlink() and H(fix.read_bytes())==repair['after'];changes[n]=fix
assert H(J({**priorRoster,n:repair['after']}))==m['candidateGraph']
for target,prior,overlays,digest in ((device,academy,changes,m['candidateGraph']),):
 target.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='.academy-city-device-',dir=target.parent)as tmp:
  selected=Path(tmp)/'selected';selected.mkdir()
  for n in r:shutil.copyfile(overlays.get(n,prior/n),selected/n)
  actual=scan(selected,479,digest);assert all(actual[n]==h for n,h in m['preservedCityCameraLeaves'].items()) and all(actual[n]==h for n,h in m['preservedAcademyLeaves'].items());selected.rename(target)
old=scan(device,479,u['devicePrivateGraph']);overlay={f.name:f for f in (here/'simulator-overlays').glob('*.swift')};assert set(overlay)==set(u['changes']) and all(old[n]==v['before'] and H(overlay[n].read_bytes())==v['after']for n,v in u['changes'].items())
assert H(J({**priorRoster,**{n:v['after']for n,v in u['changes'].items()}}))==u['priorSimulatorOuterWitnessGraph']
simulator.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='.academy-city-simulator-',dir=simulator.parent)as tmp:
 selected=Path(tmp)/'selected';selected.mkdir()
 for n in old:shutil.copyfile(overlay.get(n,device/n),selected/n)
 scan(selected,479,u['simulatorOuterWitnessGraph']);assert scan(device,479,u['devicePrivateGraph'])==old;selected.rename(simulator)
assert scan(academy,479,m['academyGraph'])==r
print('PRIVATE_ACADEMY_CITY_COMPOSITION_PASS',m['candidateGraph'],u['simulatorOuterWitnessGraph'],'actual device graph preserved, not product')
