#!/usr/bin/env python3
"""Two independent typed layout-1 original route projections, no menu/product activation."""
from pathlib import Path
import hashlib,json,re,sys
base,ember,aurora,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
rows=[(6,'Ember','Ember Circuit',ember,'be3558b4823420e2773cb088c35c8fcb1cb359eb6e7c79b491f7fe04d95b99f9','e87ac0cbb35b1844ebdcc6c3511f05a59b2e7704205cba4418c3b31d1e84aef2'),(7,'Aurora','Last Aurora',aurora,'110d15a5aa408bfcba966aa2f0aa2c13a0a2c70cb89a78776353e1f1bdc1eb6c','d6404eee5fa0966e3cb70d14ae6047e5a0ff3b851126de827f1a1c56af8d2590')]
def precise(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def nominal(s,index,name,title):return s.replace('HIGHWAY_NATIVE_ORCHARD','HIGHWAY_NATIVE_'+name.upper()).replace('Cloud Orchard',title).replace('Orchard',name).replace('orchard',name.lower()).replace('ridge5','ridge'+str(index))
new={};session=(base/'GroundedPassSession.swift').read_text();generic=(base/'NativeDownhillPracticeRoute.swift').read_text()
for index,name,title,folder,pin,swiftpin in rows:
 receipt=(folder/'source-receipt.json').read_bytes();assert H(receipt)==pin;r=json.loads(receipt);data=(folder/(name+'RouteData.generated.swift')).read_bytes();assert r['route']['id']=='ridge'+str(index) and r['route']['index']==index and r['probes']==10459 and H(data)==r['generatedSHA256']==swiftpin
 route=nominal((base/'OrchardPassRoute.swift').read_text(),index,name,title)
 for a,b in [('route index 5 / layout 1',f'route index {index} / layout 1'),('    let index = 5',f'    let index = {index}'),('index: Int = 5, layout',f'index: Int = {index}, layout'),('index == 5, layout == 1',f'index == {index}, layout == 1')]:route=precise(route,a,b)
 rail=nominal((base/'OrchardRailContact.swift').read_text(),index,name,title)
 for a,b in [('index: Int = 5, layout',f'index: Int = {index}, layout'),('index == 5, layout == 1',f'index == {index}, layout == 1')]:rail=precise(rail,a,b)
 ride=nominal((base/'GroundedOrchardRide.swift').read_text(),index,name,title)
 for a,b in [('routeIndex:Int=5,',f'routeIndex:Int={index},'),('routeIndex==5,',f'routeIndex=={index},')]:ride=precise(ride,a,b)
 for marker in ['    #if HIGHWAY_NATIVE_ORCHARD_ROUTE\n','    #if HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_ORCHARD_UPRIGHT\n']:
  assert session.count(marker)==1;start=session.index(marker);end=session.index('    #endif',start)+len('    #endif');block=session[start:end];assert block.count('#if')==1 and block.count('#endif')==1;session=session[:end]+'\n'+nominal(block,index,name,title)+session[end:]
 blocks=list(re.finditer(r'(?m)^    +#if HIGHWAY_NATIVE_ORCHARD_ROUTE\n[^#]*?^    +#endif',generic));assert len(blocks)==16,len(blocks)
 for m in reversed(blocks):
  block=nominal(m.group(0),index,name,title).replace('case '+name.lower()+'=5','case '+name.lower()+'='+str(index));generic=generic[:m.end()]+'\n'+block+generic[m.end():]
 new.update({name+'PassRoute.swift':route.encode(),name+'RailContact.swift':rail.encode(),'Grounded'+name+'Ride.swift':ride.encode(),name+'RouteData.generated.swift':data})
new.update({'GroundedPassSession.swift':session.encode(),'NativeDownhillPracticeRoute.swift':generic.encode()});out.mkdir()
for n,raw in new.items():(out/n).write_bytes(raw)
assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
print(json.dumps({'base':H(C(files)),'privateLeaves':{n:H(v)for n,v in new.items()},'productActivation':False},sort_keys=True))
