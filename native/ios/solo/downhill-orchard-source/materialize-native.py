#!/usr/bin/env python3
"""Private route-5 qualification projection of the exact native graph; no product activation."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
base,source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file() and not p.is_symlink() and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==453 and H(C(files))=='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
raw=(source/'source-receipt.json').read_bytes(); assert H(raw)=='8decd1ffd3d604b22b3a13213ee1d99469e8555bd22a6282a38be2bcdc3a14da'
r=json.loads(raw); data=(source/'OrchardRouteData.generated.swift').read_bytes()
assert r['route']['id']=='ridge5' and r['route']['index']==5 and r['probes']==10459 and H(data)==r['generatedSHA256']=='d8a01611511c21fac5d3752abf8a3569d0a24f9a9b2f63666532f0894342b3ae'

def nominal(text):
 return text.replace('HIGHWAY_NATIVE_VIOLET','HIGHWAY_NATIVE_ORCHARD').replace('Violet Fang','Cloud Orchard').replace('Violet','Orchard').replace('ridge4','ridge5')
def precise(text,a,b):
 assert text.count(a)==1,(a,text.count(a));return text.replace(a,b)
route=nominal((base/'VioletPassRoute.swift').read_text())
for a,b in [('route index 4 / layout 1','route index 5 / layout 1'),('    let index = 4','    let index = 5'),('index: Int = 4, layout','index: Int = 5, layout'),('index == 4, layout == 1','index == 5, layout == 1')]:route=precise(route,a,b)
rail=nominal((base/'VioletRailContact.swift').read_text())
for a,b in [('index: Int = 4, layout','index: Int = 5, layout'),('index == 4, layout == 1','index == 5, layout == 1')]:rail=precise(rail,a,b)
ride=nominal((base/'GroundedVioletRide.swift').read_text())
for a,b in [('routeIndex:Int=4,','routeIndex:Int=5,'),('routeIndex==4,','routeIndex==5,')]:ride=precise(ride,a,b)
session=(base/'GroundedPassSession.swift').read_text()
for marker in ['    #if HIGHWAY_NATIVE_VIOLET_ROUTE\n','    #if HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_VIOLET_UPRIGHT\n']:
 assert session.count(marker)==1
 start=session.index(marker);end=session.index('    #endif',start)+len('    #endif')
 block=session[start:end];assert block.count('#if')==1 and block.count('#endif')==1
 session=session[:end]+'\n'+nominal(block)+session[end:]
import re
generic=(base/'NativeDownhillPracticeRoute.swift').read_text()
blocks=list(re.finditer(r'(?m)^    +#if HIGHWAY_NATIVE_VIOLET_ROUTE\n[^#]*?^    +#endif',generic))
assert len(blocks)==16,len(blocks)
for match in reversed(blocks):
 block=match.group(0);translated=nominal(block).replace('violet','orchard').replace('case orchard=4','case orchard=5')
 generic=generic[:match.end()]+'\n'+translated+generic[match.end():]
new={'OrchardPassRoute.swift':route.encode(),'OrchardRailContact.swift':rail.encode(),'GroundedOrchardRide.swift':ride.encode(),'OrchardRouteData.generated.swift':data,'GroundedPassSession.swift':session.encode(),'NativeDownhillPracticeRoute.swift':generic.encode()}
assert all('Violet' not in new[n].decode() and 'ridge4' not in new[n].decode() for n in ('OrchardPassRoute.swift','OrchardRailContact.swift','GroundedOrchardRide.swift'))
out.mkdir()
for n,raw in new.items():(out/n).write_bytes(raw)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('ORCHARD_NATIVE_TYPED_SOURCE_PROJECTION_PASS',json.dumps({'base':H(C(files)),'privateLeaves':{n:H(v) for n,v in new.items()},'productActivation':False},sort_keys=True))
