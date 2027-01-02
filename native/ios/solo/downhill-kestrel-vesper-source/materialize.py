#!/usr/bin/env python3
"""Private route9/10 typed overlay from frozen unbanked Saltglass solver; no physics rewrite."""
from pathlib import Path
import hashlib,json,re,sys
salt,src,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
parent={f.name:H(f.read_bytes()) for f in salt.glob('*.swift')}
assert len(parent)==469 and H(C(parent))=='7e612926631837f1860708512f05634aa1f86b2f8a0e58741cc87b8c53e0f90f'
specs=[('Kestrel',9,'Kestrel Shelf',10465,'4010e5791b4847e9af67538d58d4574b2778b1b84af89c0862d68d21eb16a2cd','b084088d337847ea0f1c7ef41b4e0585968dac959ba91dbc000e91e12a8c8dd9'),('Vesper',10,'Vesper Relay',10456,'484182f263f367f2f67139956c94241735153510948624678b3f45fd6ce66e49','bc33bb7f6f9615bf8bbfd33d88894663741390fa6a825a57edd87f2889968efc')]
files={}
for name,index,title,count,receiptSHA,dataSHA in specs:
    d=src/(name.lower()+'-geometry'); receipt=(d/'source-receipt.json').read_bytes(); r=json.loads(receipt); data=(d/(name+'RouteData.generated.swift')).read_bytes(); assert H(receipt)==receiptSHA and H(data)==dataSHA==r['generatedSHA256']; assert r['route']['id']=='ridge'+str(index) and r['route']['index']==index and r['route']['name']==title and r['route']['layout']==2 and r['probes']==count and not r['route']['banked'] and not r['route']['divided']; files[name+'RouteData.generated.swift']=data
shared='#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE'; extended=shared+' || HIGHWAY_NATIVE_KESTREL_ROUTE || HIGHWAY_NATIVE_VESPER_ROUTE'
def R(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
route=R((salt/'EmberPassRoute.swift').read_text(),shared,extended)
# Preserve exact original checks and each existing type. Independent flags need closed typed admission, never arbitrary protocol conformance.
allow=''
for name,index,title,*_ in specs:
    allow+=f'        #if HIGHWAY_NATIVE_{name.upper()}_ROUTE\n        if type==ObjectIdentifier({name}RouteData.self){{return true}}\n        #endif\n'
route=R(route,'        return false\n    }',allow+'        return false\n    }')
conform=''
for name,index,title,*_ in specs:
    conform+=f'''#if HIGHWAY_NATIVE_{name.upper()}_ROUTE
extension {name}RouteData:NativeUnbankedCorridorSpec {{
    static let index={index}
    static let id="ridge{index}",name="{title}"
    static let centerlineRows=decodeCenterline(centerlineBase64)
    static let authoredBase:Double? = -drop/length
    static let authoredBands=harmonics.map{{NativeCorridorBand($0.0,$0.1,2*Double.pi/length)}}
}}
#endif
'''
route=R(route,'\nenum EmberRouteError', '\n'+conform+'\nenum EmberRouteError')
for name,index,title,*_ in specs:
    route=route[:route.rindex('#endif')]+f'''#if HIGHWAY_NATIVE_{name.upper()}_ROUTE
typealias {name}PassRoute=NativeUnbankedCorridorRoute<{name}RouteData>
#endif
#endif
'''
files['EmberPassRoute.swift']=route.encode()
for fn,alias,basealias in [('EmberRailContact.swift','{name}RailContact','NativeUnbankedCorridorRail'),('GroundedEmberRide.swift','Grounded{name}Ride','GroundedUnbankedCorridorRide')]:
    s=R((salt/fn).read_text(),shared,extended)
    for name,index,title,*_ in specs:
        s=s[:s.rindex('#endif')]+f'#if HIGHWAY_NATIVE_{name.upper()}_ROUTE\ntypealias {alias.format(name=name)}={basealias}<{name}RouteData>\n#endif\n#endif\n'
    files[fn]=s.encode()
files['GroundedPassSession.swift']=R((salt/'GroundedPassSession.swift').read_text(),shared,extended).encode()
# Extend exact route selection plus existing unified switches; do not touch product offer/Stage bindings. Duplicate ONLY Saltglass case wiring with route-specific concrete owner, not arithmetic.
selection=(salt/'NativeDownhillPracticeRoute.swift').read_text()
pattern=r'(?m)^([ \t]*)#if HIGHWAY_NATIVE_SALTGLASS_ROUTE\n(.*?)^\1#endif\n'; found=list(re.finditer(pattern,selection,re.S|re.M));assert len(found)==17,len(found)
def add(m):
    oldblock=m.group(0);addition=''
    for name,index,title,*_ in specs:
        new=oldblock.replace('HIGHWAY_NATIVE_SALTGLASS_ROUTE',f'HIGHWAY_NATIVE_{name.upper()}_ROUTE').replace('Saltglass Causeway',title).replace('Saltglass',name).replace('saltglass',name.lower()).replace('=8',f'={index}').replace('ridge8',f'ridge{index}')
        assert new!=oldblock and 'Saltglass' not in new and 'saltglass' not in new
        addition+=new
    return oldblock+addition
selection=re.sub(pattern,add,selection,flags=re.S|re.M)
assert selection.count('case kestrel=9')==selection.count('case vesper=10')==1
files['NativeDownhillPracticeRoute.swift']=selection.encode()
out.mkdir();
for fn,b in files.items():(out/fn).write_bytes(b)
leaves={fn:H(b) for fn,b in files.items()}; candidate=parent|leaves; assert len(candidate)==471
report={'parent':'7e612926631837f1860708512f05634aa1f86b2f8a0e58741cc87b8c53e0f90f','parentLeaves':469,'candidate':H(C(candidate)),'candidateLeaves':len(candidate),'privateLeaves':leaves,'changedParentLeaves':{fn:parent[fn] for fn in leaves if fn in parent},'sourceReceipts':{name:r for name,_,_,_,r,_ in specs},'productActivation':False,'arithmeticChange':False}
print(json.dumps(report,indent=2,sort_keys=True))
