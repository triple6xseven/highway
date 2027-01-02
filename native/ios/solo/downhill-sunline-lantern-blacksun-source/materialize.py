#!/usr/bin/env python3
"""Private routes11–13 typed overlay of exact 471-leaf Kestrel/Vesper graph; no arithmetic or runtime rewrite."""
from pathlib import Path
import hashlib,json,re,sys
parentDir,src,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
parent={f.name:H(f.read_bytes()) for f in parentDir.glob('*.swift')}
assert len(parent)==471 and H(C(parent))=='4fa7da982edecab1bbcde31ff8cd3a7e32327d154235ec07b3c8b0fcd795947e'
specs=[
 ('Sunline',11,'Sunline FM',10405,'3834a54ba99e9837404de69695a69787dcbfce1c0359113cba4ca47cafc0370b','8545b7730e6fba953f8eb7c4df56f9c4636fcdd8913563f2e3046143eebe811c','sunline','SUNLINE','sunline',8.9,43.2),
 ('LanternRest',12,'Lantern Rest',10450,'42547eb80baea10fe8bc037479f3897ff3f81c83a89742a7c766e4666d5cd78e','6125ccf0005bc7a281dfd5d3e2c28fd278e21d9c11a56bb2aa6cded336ec98e2','lantern-rest','LANTERN_REST','lanternRest',6.4,111),
 ('BlackSun',13,'Black Sun',10435,'593a9402dbfc28632aa951ec48f01d3cfe202ed2f88b1660015f7039f057362d','401328e4c28f485551614effeab26900a29acecbc2aa8daf38e760342ed5650c','black-sun','BLACK_SUN','blackSun',5.3,155),
]
files={}
for name,index,title,count,receiptSHA,dataSHA,slug,flag,cname,width,drop in specs:
    d=src/slug/'geometry'; receipt=(d/'source-receipt.json').read_bytes(); r=json.loads(receipt); data=(d/(name+'RouteData.generated.swift')).read_bytes()
    assert H(receipt)==receiptSHA and H(data)==dataSHA==r['generatedSHA256']
    assert r['route']['id']=='ridge'+str(index) and r['route']['index']==index and r['route']['name']==title and r['route']['layout']==2 and r['probes']==count and not r['route']['banked'] and not r['route']['divided'] and r['route']['halfWidth']==width and r['authoredVertical']['drop']==drop and r['tableRows']==4801
    files[name+'RouteData.generated.swift']=data
shared='#if HIGHWAY_NATIVE_EMBER_ROUTE || HIGHWAY_NATIVE_SALTGLASS_ROUTE || HIGHWAY_NATIVE_KESTREL_ROUTE || HIGHWAY_NATIVE_VESPER_ROUTE'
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
        s=R(s,'if !configuration.practice && (event=="attack" || event=="slide")','if Spec.layout == 1 && !configuration.practice && (event=="attack" || event=="slide")')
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
# Existing Trial observer/replay owns its own authority; do not make a layout2
# Practice grid an accidental Trial admission in mixed-flag builds.
trial=(parentDir/'NativeDownhillTrialRun.swift').read_text()
assert parent['NativeDownhillTrialRun.swift']=='e137e44570418895de610afba1149e1447fd8121b629502f6768e8e62d053366'
trial=R(trial,'guard objective != .practice, initial.ground.vehicleID==31','guard route.layout == 1, objective != .practice, initial.ground.vehicleID==31')
trial=R(trial,'guard tape.profile.variant==31,tape.ruleset==GroundedPassConfiguration.ruleset','guard route.layout == 1,tape.profile.variant==31,tape.ruleset==GroundedPassConfiguration.ruleset')
files['NativeDownhillTrialRun.swift']=trial.encode()
out.mkdir();
for fn,b in files.items():(out/fn).write_bytes(b)
leaves={fn:H(b) for fn,b in files.items()}; candidate=parent|leaves; assert len(candidate)==474
report={'parent':'4fa7da982edecab1bbcde31ff8cd3a7e32327d154235ec07b3c8b0fcd795947e','parentLeaves':471,'candidate':H(C(candidate)),'candidateLeaves':len(candidate),'privateLeaves':leaves,'changedParentLeaves':{fn:parent[fn] for fn in leaves if fn in parent},'sourceReceipts':{x[0]:x[4] for x in specs},'productActivation':False,'arithmeticChange':False,'layout2TrialAdmission':False}
print(json.dumps(report,indent=2,sort_keys=True))
