#!/usr/bin/env python3
"""Private route16 grounded-only typed overlay of exact 474-leaf #91 graph; no arithmetic, flight, or runtime rewrite."""
from pathlib import Path
import hashlib,json,re,sys
parentDir,src,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
parent={f.name:H(f.read_bytes()) for f in parentDir.glob('*.swift')}
assert len(parent)==474 and H(C(parent))=='a2b753a1131cadef4526d7d03e968f15f63da0aa6d29a8c9d2dbb91d00432f44'
specs=[('Bassline',16,'Bassline Highway',10399,'9fcdd69f6194661b20687984bf3376c7ddd57ffeba63f0fb2aec13c4d3a59a9d','be9317d6d9bce66265df0b4cecc4f1e81637080ecebdea10649089e3b93a1601','bassline-highway','BASSLINE','bassline',12.4,104.8)]
files={}
for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
    d=src/'geometry'; receipt=(d/'source-receipt.json').read_bytes(); r=json.loads(receipt); data=(d/(name+'RouteData.generated.swift')).read_bytes()
    assert H(receipt)==receiptSHA and H(data)==dataSHA==r['generatedSHA256']
    assert r['route']['id']=='ridge'+str(index) and r['route']['index']==index and r['route']['name']==title and r['route']['layout']==2 and r['probes']==count and not r['route']['banked'] and not r['route']['divided'] and r['route']['halfWidth']==width and r['authoredVertical']['drop']==drop and r['tableRows']==4801
    files[name+'RouteData.generated.swift']=data
shared='#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE || HIGHWAY_NATIVE_KESTREL_ROUTE || HIGHWAY_NATIVE_VESPER_ROUTE || HIGHWAY_NATIVE_SUNLINE_ROUTE || HIGHWAY_NATIVE_LANTERN_REST_ROUTE || HIGHWAY_NATIVE_BLACK_SUN_ROUTE'
extended=shared+''.join(' || HIGHWAY_NATIVE_'+x[7]+'_ROUTE' for x in specs)
def R(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
route=R((parentDir/'EmberPassRoute.swift').read_text(),shared,extended)
# Preserve exact original checks and each existing type. Independent flags need closed typed admission, never arbitrary protocol conformance.
allow=''
for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
    allow+=f'        #if HIGHWAY_NATIVE_{flag}_ROUTE\n        if type==ObjectIdentifier({name}RouteData.self){{return true}}\n        #endif\n'
route=R(route,'        return false\n    }',allow+'        return false\n    }')
conform=''
for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
    conform+=f'''#if HIGHWAY_NATIVE_{flag}_ROUTE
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
for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
    route=route[:route.rindex('#endif')]+f'''#if HIGHWAY_NATIVE_{flag}_ROUTE
typealias {name}PassRoute=NativeUnbankedCorridorRoute<{name}RouteData>
#endif
#endif
'''
files['EmberPassRoute.swift']=route.encode()
for fn,alias,basealias in [('EmberRailContact.swift','{name}RailContact','NativeUnbankedCorridorRail'),('GroundedEmberRide.swift','Grounded{name}Ride','GroundedUnbankedCorridorRide')]:
    s=R((parentDir/fn).read_text(),shared,extended)
    for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
        s=s[:s.rindex('#endif')]+f'#if HIGHWAY_NATIVE_{flag}_ROUTE\ntypealias {alias.format(name=name)}={basealias}<{name}RouteData>\n#endif\n#endif\n'
    if fn=='GroundedEmberRide.swift':
        assert 'if Spec.layout == 1 && !configuration.practice && (event=="attack" || event=="slide")' in s
        assert 'if Spec.layout != 1 {guard !allowsPracticeBacking,!allowsPracticeFlight,!allowsPracticePureRoll' in s
    files[fn]=s.encode()
files['GroundedPassSession.swift']=R((parentDir/'GroundedPassSession.swift').read_text(),shared,extended).encode()
# Extend exact route selection plus existing unified switches; do not touch product offer/Stage bindings. Duplicate ONLY Saltglass case wiring with route-specific concrete owner, not arithmetic.
selection=(parentDir/'NativeDownhillPracticeRoute.swift').read_text()
pattern=r'(?m)^([ \t]*)#if HIGHWAY_NATIVE_SALTGLASS_ROUTE\n(.*?)^\1#endif\n'; found=list(re.finditer(pattern,selection,re.S|re.M));assert len(found)==17,len(found)
def add(m):
    oldblock=m.group(0);addition=''
    for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
        new=oldblock.replace('HIGHWAY_NATIVE_SALTGLASS_ROUTE',f'HIGHWAY_NATIVE_{flag}_ROUTE').replace('Saltglass Causeway',title).replace('Saltglass',name).replace('saltglass',cname).replace('=8',f'={index}').replace('ridge8',f'ridge{index}')
        assert new!=oldblock and 'Saltglass' not in new and 'saltglass' not in new
        addition+=new
    return oldblock+addition
selection=re.sub(pattern,add,selection,flags=re.S|re.M)
assert all(selection.count('case '+cname+'='+str(index))==1 for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs)
assert selection.count('case kestrel=9')==selection.count('case vesper=10')==1
files['NativeDownhillPracticeRoute.swift']=selection.encode()
# Exact already-qualified #91 existing Trial/PB gate remains byte-for-byte unchanged.
trial=(parentDir/'NativeDownhillTrialRun.swift').read_bytes()
assert H(trial)==parent['NativeDownhillTrialRun.swift']=='3fb16bb8563f32f5e185f35de8383edced868ddfb5fa6c665435da6d7be314c5'
assert b'guard route.layout == 1, objective != .practice' in trial and b'guard route.layout == 1,tape.profile.variant==31' in trial
assert b'guard route.layout==1,route.direction==1' in (parentDir/'NativePracticePBOwner.swift').read_bytes()
# Freeze actual ramp/flight source boundary but never grant support based on its existence.
ramp=(src/'geometry/ramp-oracle.json').read_bytes();assert H(ramp)=='da0545b24c697d131a36d0fcfd6eed1c5387cede8237d0ae36bcfd0ca0a8ac89'
boundary=(src/'AERIAL-RAMP-BOUNDARY.json').read_bytes();assert H(boundary)=='a4a7675900c653e93cf00621c0a6529170055d1bd472acd619260d1693d8a81e'
r=json.loads(ramp);b=json.loads(boundary);assert r['sourceRampRows']==[[770,24,1.2],[1460,22,1]] and b['actualSourceFirstAirborneTick']==2532 and b['sourcePrefixGroundedTicks']==2531
out.mkdir();
for fn,b in files.items():(out/fn).write_bytes(b)
leaves={fn:H(b) for fn,b in files.items()}; candidate=parent|leaves; assert len(candidate)==475
report={'parent':'a2b753a1131cadef4526d7d03e968f15f63da0aa6d29a8c9d2dbb91d00432f44','parentLeaves':474,'candidate':H(C(candidate)),'candidateLeaves':len(candidate),'privateLeaves':leaves,'changedParentLeaves':{fn:parent[fn] for fn in leaves if fn in parent},'sourceReceipts':{x[0]:x[4] for x in specs},'productActivation':False,'arithmeticChange':False,'layout2TrialAdmission':False,'layout2FlightAdmission':False,'rampOracleSHA256':H(ramp),'sourceAerialBoundarySHA256':H(boundary),'preservedTrialGuardSHA256':H(trial)}
print(json.dumps(report,indent=2,sort_keys=True))
