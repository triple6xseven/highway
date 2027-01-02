#!/usr/bin/env python3
"""Private route-4 qualification projection of the exact native graph; no product activation."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
base,source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file() and not p.is_symlink() and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==443 and H(C(files))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
raw=(source/'source-receipt.json').read_bytes(); assert H(raw)=='f5c26cb7e8fbfe851dfce379b8a471830f7d4034437324f038837676cc2727e3'
r=json.loads(raw); data=(source/'VioletRouteData.generated.swift').read_bytes()
assert r['route']['id']=='ridge4' and r['route']['index']==4 and r['probes']==10459 and H(data)==r['generatedSHA256']=='210ba6f646976b36a8eeaba9d19c9bbcc10220267b13a9c7a5a323e324832403'

def nominal(text):
 return text.replace('HIGHWAY_NATIVE_PEARL','HIGHWAY_NATIVE_VIOLET').replace('Pearl Viaduct','Violet Fang').replace('Pearl','Violet').replace('ridge3','ridge4')
def precise(text,a,b):
 assert text.count(a)==1,(a,text.count(a));return text.replace(a,b)
route=nominal((base/'PearlPassRoute.swift').read_text())
for a,b in [('route index 3 / layout 1','route index 4 / layout 1'),('    let index = 3','    let index = 4'),('index: Int = 3, layout','index: Int = 4, layout'),('index == 3, layout == 1','index == 4, layout == 1')]:route=precise(route,a,b)
rail=nominal((base/'PearlRailContact.swift').read_text())
for a,b in [('index: Int = 3, layout','index: Int = 4, layout'),('index == 3, layout == 1','index == 4, layout == 1')]:rail=precise(rail,a,b)
ride=nominal((base/'GroundedPearlRide.swift').read_text())
for a,b in [('routeIndex:Int=3,','routeIndex:Int=4,'),('routeIndex==3,','routeIndex==4,')]:ride=precise(ride,a,b)
# Existing single pass integrator retains its actual state/tire/motion code.
# Add only the route-specific overloads from the existing typed Pearl seam;
# old source stays byte-exact and no route menu or production flags change.
session=(base/'GroundedPassSession.swift').read_text()
for marker in ['    #if HIGHWAY_NATIVE_PEARL_ROUTE\n','    #if HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_PEARL_UPRIGHT\n']:
 assert session.count(marker)==1
 start=session.index(marker);end=session.index('    #endif',start)+len('    #endif')
 block=session[start:end];assert block.count('#if')==1 and block.count('#endif')==1
 session=session[:end]+'\n'+nominal(block)+session[end:]
new={'VioletPassRoute.swift':route.encode(),'VioletRailContact.swift':rail.encode(),'GroundedVioletRide.swift':ride.encode(),'VioletRouteData.generated.swift':data,'GroundedPassSession.swift':session.encode()}
assert all('Pearl' not in new[n].decode() and 'ridge3' not in new[n].decode() for n in ('VioletPassRoute.swift','VioletRailContact.swift','GroundedVioletRide.swift'))
out.mkdir()
for n,raw in new.items():(out/n).write_bytes(raw)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('VIOLET_NATIVE_TYPED_SOURCE_PROJECTION_PASS',json.dumps({'base':H(C(files)),'privateLeaves':{n:H(v) for n,v in new.items()},'productActivation':False},sort_keys=True))
