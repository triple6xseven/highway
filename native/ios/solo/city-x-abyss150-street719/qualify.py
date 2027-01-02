#!/usr/bin/env python3
"""Actual unmodified City150 refusal on first original wet sector urn contact.
This test deliberately does not grant 719, or change any runtime leaf."""
from pathlib import Path
import json,sys,subprocess,os
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-abyss150'))
import abyss150 as a
n=a.n
require=n.require;exact=n.exact
TAPE=n.TAPES['abyss43-wet-negative']
TAIL='b6e6c81887d13ff45d928b7de885f00c02e1ff00a1476fd614f00da41c6908c9'
GRAPH='2df995810fb6d70d13614f2ea924922c45c42627c0026c9a0cd3ac69a697f73a'
def build_tape(tapes,tail,out):
    base=json.loads(n.pinned(tapes/'abyss43-wet-negative.json',TAPE));t=json.loads(n.pinned(tail,TAIL))
    require(t['sourceRevision']==base['sourceRevision'] and t['sourceTree']==base['sourceTree'] and t['sourceNoTravel'] and t['sourceTapeSHA']==TAPE and t['prefixTicks']==13380 and t['ticks']==13764 and len(t['rows'])==384 and t['contact']['serial']==719 and t['contact']['geometry']['candidates']==[719] and t['contact']['geometry']['touch'] and t['contact']['event']['seq']==1,'exact source witness')
    rows=base['rows'][:13380]+t['rows'];owners=[189]
    for r in rows:
        if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
    require(rows[-2]['state']['streetTotal']==0 and rows[-1]['state']['streetTotal']==1 and rows[-1]['state']['streetActive']==[719] and rows[-1]['sourceFootprint']==[43],'original first street contact')
    result={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label='abyss43-urn719',ticks=13764,owners=owners,rows=rows,contact=None,tower=719,first149=None,recovery=base['recovery'],recoveryOwner=43,recoveryHalo=base['recoveryHalo'],recoveryDelta=0)
    out.write_bytes(n.C(result))
    print('ABYSS150_URN719_COMBINED',n.H(out.read_bytes()),flush=True)
def harness():
    s=a.host_harness()
    start=s.index('        let routes:');end=s.index('        for (domain,file,label,ticks,tower)',start)
    s=s[:start]+'''        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[
            (abyss,args[2],"abyss43-urn719",13764,719)]
'''+s[end:]
    s=exact(s,'args.count==7,"three exact original tapes and two negative tower tapes"','args.count==3,"one exact wet source tape"')
    s=exact(s,'let bound:Witness.Boundary?=domain==abyss&&label=="abyss43-wet-negative" ? nil : domain==old ? w.first147:w.first149','let bound:Witness.Boundary?=nil')
    s=exact(s,'fault.stage == .physics&&fault.cause.contains("unsupportedCollider")&&fault.cause.contains(String(id))&&fp.missing.isEmpty,"new ordinary tower contact still refused"','''id==719&&fault.stage == .physics&&(fault.cause.contains("unsupportedStreetContact(719)")||fault.cause.contains("unsupportedSite(719)"))&&fp.missing.isEmpty&&fp.required==[43]&&fp.resident==[43,44,61,62]&&prior.streetHistory.total==0&&prior.streetHistory.active.isEmpty&&prior.trafficHistory?.destroyed==3,"exact original street contact 719 still atomic"''')
    s=exact(s,'CITY150_ATOMIC_REFUSAL','CITY150_URN719_ATOMIC_REFUSAL')
    return s
def host(graph,resources,tapes,tail,out):
    require(n.H(n.C(n.roster(graph)))==GRAPH,'exact qualified wet150 physical graph')
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for leaf,h in [*n.ARCHIVES.values(),(a.WET,a.e.PIN150)]:n.pinned(paths/leaf,h)
    names=json.loads((n.SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((n.SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',n.FLAG,a.FLAG]
    physical=json.loads(n.pinned(paths/a.WET,a.e.PIN150));source=json.loads(n.pinned(tail,TAIL));site=source['contact']['site']
    urn=[r for r in physical['streetRecords'] if r['id']==719]
    require(len(urn)==1 and 719 in next(t for t in physical['tiles'] if t['id']==43)['streetOwned'] and all(urn[0][k]==site[k] for k in ('id','kind','x','y','z','yaw','w','d','h','radius','mass','sound','sn','cs','gx','gz')),'authenticated original street geometry')
    out.mkdir();build_tape(tapes,tail,out/'combined.json');require(n.H((out/'combined.json').read_bytes())=='10d88066d72a4ab0db4537b5db679fdd19a1980b33e250faecd5e91a3307822c','exact combined source tape')
    ext=(n.SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'Urn719Checks.swift';h.write_text(harness());src=[out/name if (out/name).exists() else graph/name for name in names];require(all(p.is_file() for p in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in flags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,out/'combined.json'],stdout=log,stderr=subprocess.STDOUT)
    receipt=(out/'STAGE-RESULTS.txt').read_text();print(receipt,flush=True)
    require(result.returncode==0 and 'CITY150_URN719_ATOMIC_REFUSAL scope=150 route=abyss43-urn719 callback=13764 committed=13763' in receipt,'actual exact original 719 refusal')
    require(n.H(n.C(n.roster(graph)))==GRAPH,'no source graph mutation')
if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test': print('URN719_HARNESS_TRANSFORMS_PASS',len(harness()))
    elif cmd=='tape':build_tape(*map(Path,sys.argv[2:]))
    elif cmd=='host':host(*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
