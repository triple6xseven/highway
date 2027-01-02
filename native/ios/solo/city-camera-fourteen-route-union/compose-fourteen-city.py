#!/usr/bin/env python3
"""Deterministic three-way source union: #85 eight routes, #103 City, #112 fourteen routes."""
import pathlib,hashlib,json,sys,shutil
base,city,downhill,out=map(pathlib.Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda m:(json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(p):
 m={f.name:H(f.read_bytes())for f in p.glob('*.swift')if f.is_file()and not f.is_symlink()};assert len(m)==len(list(p.iterdir()));return m
b,c,d=map(scan,[base,city,downhill]);assert len(b)==len(c)==474 and len(d)==483 and H(C(b))=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78' and H(C(c))=='681772341a43fbbcfe4b307ed351f7df5f3e747de2670d58be98d2b5d78a0a12' and H(C(d))=='881ab91bdad68a3e2950751790ee788c7900e0ec2b1694838d6506a07bb8a394';assert set(b)==set(c) and set(b)<=set(d)
cd={n:h for n,h in c.items()if b[n]!=h};dd={n:h for n,h in d.items()if b.get(n)!=h};assert len(cd)==8 and len(dd)==25 and not cd.keys()&dd.keys() and set(cd)=={'CityAdvancedChaseCamera.swift','CityAdvancedSkyGeometry.swift','CityAsterionProductController.swift','CityChaseCamera.swift','CityPracticeStage.swift','CitySkylineSelection.swift','NativeOriginalStageChrome.swift','NativeOriginalStageHUDGeometry.swift'};result=d|cd;assert H(C(result))=='7d5d65f968c30d6590c9b79cb2e424af5311f69c3975dfff400c18dcba3870dc';out.mkdir()
for n in result:shutil.copyfile((city if n in cd else downhill)/n,out/n)
assert scan(out)==result and scan(base)==b and scan(city)==c and scan(downhill)==d
print(json.dumps({'base':'e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78','city103':'681772341a43fbbcfe4b307ed351f7df5f3e747de2670d58be98d2b5d78a0a12','downhill112':'881ab91bdad68a3e2950751790ee788c7900e0ec2b1694838d6506a07bb8a394','candidate':'7d5d65f968c30d6590c9b79cb2e424af5311f69c3975dfff400c18dcba3870dc','sourceCount':483,'cityOverlays':cd,'downhillChanges':dd,'noOverlap':True,'publicActivation':False},indent=2,sort_keys=True))
