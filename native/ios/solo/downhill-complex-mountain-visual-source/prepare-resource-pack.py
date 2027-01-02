#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
source,rough,earth,credits,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest()
files={
'OrbitalSourceScene.json':(source/'orbital-scene/OrbitalSourceScene.json','a74f4e54a089828cc682aa1e4efbe3d2feaec1d95761e1c21b73e7ac54c86966'),
'OrbitalSourceScene.bin':(source/'orbital-scene/OrbitalSourceScene.bin','b31240fed15c186db47bb5684bc5ff9bde531b03143c18bab213e30970448875'),
'OrbitalSourceAppearance.json':(source/'orbital-road/OrbitalSourceAppearance.json','cddf5c785ee213e36fefbc542dc9b6f11a5d58cb3b8e1e44f5102ee5ad999509'),
'EclipseSourceScene.json':(source/'eclipse-scene/EclipseSourceScene.json','83b6d502c07123549adffa296f2f91d1d48465d88927400c5d14ef9bca5f2ed0'),
'EclipseSourceScene.bin':(source/'eclipse-scene/EclipseSourceScene.bin','7b7aacf2fb1297b4f451435a77dad06729db9de3c761143e8c98bbb5f637f467'),
'EclipseSourceAppearance.json':(source/'eclipse-road/EclipseSourceAppearance.json','abd7d9935dbff176b6cfa0ec805e31d8159818b93cd1d8382456bac1ca8d313a'),
'SaffronRough.rgba':(rough,'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3'),
'orbital-earth-full-source-flipped.rgba':(earth,'4db8e87a7fbfcc0d56e897b22d0cdfe70597ffc15dacf844a8613180f52846b1'),
'orbital-earth-credits.txt':(credits,'5155fe060fb91a867a4ffb157bc0814a2543743c721d641e9e138c6564789fef')}
result={}
for n,(p,h) in files.items():
 b=p.read_bytes();assert H(b)==h,n;(out/n).write_bytes(b);result[n]={'sha256':h,'bytes':len(b)}
(out/'RESOURCE-PINS.json').write_text(json.dumps({'sourceRevision':'2bb35b1ea71b80acae63d5effbf8e616adc08274','files':result,'sourceOnly':True,'productActivation':False},sort_keys=True,indent=2)+'\n');print('COMPLEX_TYPED_VISUAL_RESOURCE_PACK_PASS files=9 bytes='+str(sum(v['bytes'] for v in result.values()))+' productActivation=false')
