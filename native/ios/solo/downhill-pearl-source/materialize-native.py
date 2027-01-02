#!/usr/bin/env python3
"""Private route-3 qualification projection of the exact native graph; no product activation."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
base,source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file() and not p.is_symlink() and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==435 and H(C(files))=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
raw=(source/'source-receipt.json').read_bytes(); assert H(raw)=='ab07ca285386c7eef14e2c846ec228fd14ebbe7177cd20f17187693c0fc007a3'
r=json.loads(raw); data=(source/'PearlRouteData.generated.swift').read_bytes()
assert r['route']['id']=='ridge3' and r['route']['index']==3 and r['probes']==10459 and H(data)==r['generatedSHA256']=='062a3392ea30812858242b14d1ba6a08575d055f6fcc607aa271032513e67012'

def nominal(text):
 return text.replace('HIGHWAY_NATIVE_FOXFIRE','HIGHWAY_NATIVE_PEARL').replace('Foxfire Steps','Pearl Viaduct').replace('Foxfire','Pearl').replace('ridge2','ridge3')
def precise(text,a,b):
 assert text.count(a)==1,(a,text.count(a));return text.replace(a,b)
route=nominal((base/'FoxfirePassRoute.swift').read_text())
for a,b in [('route index 2 / layout 1','route index 3 / layout 1'),('    let index = 2','    let index = 3'),('index: Int = 2, layout','index: Int = 3, layout'),('index == 2, layout == 1','index == 3, layout == 1')]:route=precise(route,a,b)
rail=nominal((base/'FoxfireRailContact.swift').read_text())
for a,b in [('index: Int = 2, layout','index: Int = 3, layout'),('index == 2, layout == 1','index == 3, layout == 1')]:rail=precise(rail,a,b)
ride=nominal((base/'GroundedFoxfireRide.swift').read_text())
for a,b in [('routeIndex:Int=2,','routeIndex:Int=3,'),('routeIndex==2,','routeIndex==3,')]:ride=precise(ride,a,b)
# Existing single pass integrator retains its actual state/tire/motion code.
# Add only the route-specific overloads from the existing typed Foxfire seam;
# old source stays byte-exact and no route menu or production flags change.
session=(base/'GroundedPassSession.swift').read_text()
for marker in ['    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE\n','    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_FOXFIRE_UPRIGHT\n']:
 assert session.count(marker)==1
 start=session.index(marker);end=session.index('    #endif',start)+len('    #endif')
 block=session[start:end];assert block.count('#if')==1 and block.count('#endif')==1
 session=session[:end]+'\n'+nominal(block)+session[end:]
new={'PearlPassRoute.swift':route.encode(),'PearlRailContact.swift':rail.encode(),'GroundedPearlRide.swift':ride.encode(),'PearlRouteData.generated.swift':data,'GroundedPassSession.swift':session.encode()}
assert all('Foxfire' not in new[n].decode() and 'ridge2' not in new[n].decode() for n in ('PearlPassRoute.swift','PearlRailContact.swift','GroundedPearlRide.swift'))
out.mkdir()
for n,raw in new.items():(out/n).write_bytes(raw)
assert {p.name:H(p.read_bytes())for p in base.iterdir()}==files
print('PEARL_NATIVE_TYPED_SOURCE_PROJECTION_PASS',json.dumps({'base':H(C(files)),'privateLeaves':{n:H(v) for n,v in new.items()},'productActivation':False},sort_keys=True))
