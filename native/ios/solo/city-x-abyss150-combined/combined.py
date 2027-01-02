#!/usr/bin/env python3
"""Actual host and Apple Metal qualification of immutable 453-leaf handoff.
No changes to shared source, product flags or packaging."""
from pathlib import Path
import sys,json,subprocess,os
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-urn719-response'))
import response719 as r
sys.path.insert(0,str(SOLO/'city-x-abyss150-visual'))
import visual150 as visual
n=r.n; a=r.a
require=n.require;exact=n.exact
GRAPH='c9fd8140008961616bd66ac6daf331b354914ce0970b5a604b238e2c93ba06eb'
HANDOFF='56b78b6ff13b7c14a6dfa486608f9605e32a76e587111655d9fc45665cb25a5f'
DONOR_FLAGS='1d7c07546004b874e387ba8e12c7fd4b998dd06c154e75d65d2cb61f3646bd20'
ORCHID='HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION'
EXTRA_NAMES=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']
EXTRA_FLAGS=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',n.FLAG,a.FLAG,r.FLAG,ORCHID]
WEST_TAPE='f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f'
WEST_COAST='6e562fcfc919673d30c116ee3be62a14ed17b629a1b89021f58c9f61738b0e23'
WEST_THROTTLE='1df78dddb3307e86aff3e30829e0820549aa687baf6d9ce9b56b2ab2b7b079a8'
PINS={'1166-coast': 'e196ff26d004d5d3801090a0074e95c5529183766cfa72990b9959ed0d43cbc0','1166-throttle':'7774026f47cbebd347e64dd01258510892c106f849084081f50a23376c718152'}
def check_graph(graph,receipt):
    p=json.loads(n.pinned(receipt,HANDOFF));roster=n.roster(graph)
    require(p['combinedPrivateGraph']==GRAPH and p['sourceCount']==len(roster)==453 and n.H(n.C(roster))==GRAPH and p['existingProductFlagsSHA256']==DONOR_FLAGS and p['existingProductSelection']==147 and not p['productActivation'] and not p['actualCombinedLink'] and not p['actualIPhone'] and p['untouchedLeaves']==446 and p['original1166Preserved'],'exact prior handoff receipt')
    return roster
def west_tapes(west,coast,throttle,out):
    base=json.loads(n.pinned(west/'west-other-stem-contact.json',WEST_TAPE))
    for label,tail,pin,ticks,last in [('1166-coast',coast,WEST_COAST,240,11804),('1166-throttle',throttle,WEST_THROTTLE,32,11596)]:
        t=json.loads(n.pinned(tail,pin));require(t['baselineTapeSHA256']==WEST_TAPE and t['sourceRevision']==base['sourceRevision'] and t['sourceTree']==base['sourceTree'] and t['sourceNoTravel'] and t['firstTick']==11565 and t['lastTick']==last and len(t['rows'])==ticks and t['recovery']==base['recovery'],'exact original 1166 continuation')
        b=dict(base);b['rows']=base['rows']+t['rows'];b['ticks']=last
        if label=='1166-throttle':
            require(t['additionalContacts']==9 and [a['tick'] for a in t['pressureRows']]==[11564,11587,11589,11590,11591,11592,11593,11594,11595,11596],'exact repeated contact');b['pressureRows']=t['pressureRows']
        else:require(t['additionalContacts']==0,'no repeat on coast')
        raw=n.C(b);require(n.H(raw)==PINS[label],'exact combined original 1166 tape');(out/(label+'.json')).write_bytes(raw)
def host_harness():
    s=r.harness()
    s=exact(s,'args.count==6,"one positive and three genuine unsupported controls"','args.count==12,"ten real positive and negative original routes"')
    s=exact(s,'(abyss,args[5],"abyss43-railing8515",13913,8515)]','''(abyss,args[5],"abyss43-railing8515",13913,8515),
            (abyss,args[6],"glassline-149",21233,nil),(abyss,args[7],"abyss43-wet-negative",14071,nil),
            (abyss,args[8],"glassline-other-lane",20122,nil),(new,args[9],"abyss43-wet-negative",14071,nil),
            (abyss,args[10],"west-other-stem-contact",11804,nil),(abyss,args[11],"west-other-stem-contact",11596,nil)]''')
    s=exact(s,'let bound:Witness.Boundary?=nil','let bound:Witness.Boundary?=(domain==abyss && label=="abyss43-wet-negative") ? nil:w.first149')
    s=exact(s,'let first147,first149:Boundary?','let first147,first149:Boundary?\n        let pressureRows:[Contact]?')
    s=exact(s,'let stop=tower==nil ? bound.map{$0.tick+1}:ticks','let stop=tower==nil ? bound.map{$0.tick+1}:ticks\n            let isOrchid=label=="west-other-stem-contact",is719=label=="abyss43-urn719-coast"')
    s=exact(s,'w.contact==nil&&w.tower==tower','(w.contact != nil)==isOrchid&&w.tower==tower')
    s=exact(s,'if tower==nil && i+1>=13764 {','if is719 && i+1>=13764 {')
    s=exact(s,'var maxResidual=0.0,owners=[189],peak=4,matched=0,refusedNegative=false','var maxResidual=0.0,owners=[189],peak=4,matched=0,refusedNegative=false,strikes=0')
    s=exact(s,'try require(s.wallStrike==nil,"no admitted wall strike in source corpus prefix")','''let expectedPressure:Witness.Contact?=isOrchid ? (w.pressureRows?.first(where:{$0.tick==i+1}) ?? (i+1==w.contact?.tick ? w.contact:nil)):nil
                try require((s.wallStrike != nil)==(expectedPressure != nil),"no missing/additional actual wall pressure")
                if let strike=s.wallStrike {
                    let witness=try need(expectedPressure,"actual original pressure")
                    let v=try need(witness.pressure.first,"exact original contact normal")
                    try require(witness.tick==i+1&&v.kind=="strike"&&strike.serial==1166&&v.serial==1166&&strike.countedHit==(i+1==11564)&&strike.heightArm==0&&strike.rotMass==0&&s.pose.bankRate==0&&s.pose.endRate==0&&witness.exactCandidates==[1166,1167],"actual original ordered orchid pressure")
                    try numbers([strike.nx,strike.nz,strike.depth],[v.nx,v.nz,v.depth],"original shaped impulse pressure")
                    strikes+=1
                }''')
    s=exact(s,'w.recoveryOwner==44,"positive full route and original traversal"','(isOrchid ? w.recoveryOwner==111 : is719 ? w.recoveryOwner==44 : label=="glassline-149" ? w.recoveryOwner==141:w.recoveryOwner==43),"positive full route and original traversal"')
    s=exact(s,'rec.snapshot.streetHistory.total==1&&rec.snapshot.streetHistory.revision==1','rec.snapshot.streetHistory.total==before.streetHistory.total&&rec.snapshot.streetHistory.revision==before.streetHistory.revision')
    s=exact(s,'try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10,"original Recover44 in warm exact halo")','''if is719 {try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10&&rec.snapshot.streetHistory.total==1,"original Recover44 in warm exact halo")}
            if isOrchid {try require(rec.snapshot.wallHistory.gameHits==before.wallHistory.gameHits&&before.wallHistory.gameHits==1&&strikes==(ticks==11804 ? 1:10),"exact surviving 1166 hit and repeat pressure")}
            if label=="glassline-149" || label=="abyss43-wet-negative" {
                try reject("old147 mask refuses new recovered owner"){_=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:rec.snapshot.ticks,sealed:old.tileIDs,resident:rec.physicsTileIDs,atlas:atlas)}
            }''')
    s=exact(s,'CITY150_URN719_RESPONSE_PASS','COMBINED150_STAGE_PASS');s=exact(s,'CITY150_719_FOREIGN_ATOMIC_REFUSAL','COMBINED150_ATOMIC_REFUSAL')
    s=exact(s,'maxResidual=\\(maxResidual) peakOwners=','maxResidual=\\(maxResidual) strikes=\\(strikes) peakOwners=')
    return s
def host(graph,receipt,resources,tapes,coast,tail_dir,west,westcoast,throttle,out):
    before=check_graph(graph,receipt)
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for leaf,h in [*n.ARCHIVES.values(),(a.WET,a.e.PIN150)]:n.pinned(paths/leaf,h)
    names=json.loads((n.SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes());flags=json.loads((n.SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names+=EXTRA_NAMES;flags+=EXTRA_FLAGS;require(len(names)==len(set(names))==261 and len(flags)==len(set(flags))==63,'combined private host roster')
    out.mkdir();r.tape(tapes,coast,out/'combined.json');r.negative_tapes(tapes,tail_dir,out);west_tapes(west,westcoast,throttle,out)
    for name,pin in n.TAPES.items():n.pinned(tapes/(name+'.json'),pin)
    ext=(n.SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'CombinedCityChecks.swift';h.write_text(host_harness());src=[out/name if (out/name).exists() else graph/name for name in names];require(all(p.is_file() for p in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in flags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    args=[out/'combined.json',*[out/(label+'.json') for label in r.NEGATIVES],tapes/'glassline-149.json',tapes/'abyss43-wet-negative.json',tapes/'glassline-other-lane.json',tapes/'abyss43-wet-negative.json',out/'1166-coast.json',out/'1166-throttle.json']
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,*args],stdout=log,stderr=subprocess.STDOUT)
    log=(out/'STAGE-RESULTS.txt').read_text();print(log,flush=True)
    require(result.returncode==0 and log.count('COMBINED150_STAGE_PASS')==5 and log.count('COMBINED150_ATOMIC_REFUSAL')==5,'five complete routes and five atomic negatives')
    for label,ticks in [('abyss43-urn719-coast',14004),('glassline-149',21233),('abyss43-wet-negative',14071),('west-other-stem-contact',11804),('west-other-stem-contact',11596)]:
        require(f'COMBINED150_STAGE_PASS route={label} committed={ticks}' in log,'actual positive '+label)
    require(n.roster(graph)==before,'exact source graph unchanged')
def gpu_harnesses(graph,scratch):
    visual.harnesses(graph,scratch);p=scratch/'run-apple.py';s=p.read_text()
    s=exact(s,'len(roster)==451','len(roster)==453')
    s=exact(s,"names=sorted(selected)+['NativeRideChaseProfile.swift']","names=sorted(selected)+"+repr(EXTRA_NAMES))
    s=exact(s,'len(names)==len(set(names))==270','len(names)==len(set(names))==272')
    s=exact(s,'len(paths)==272 and len({p.name for p in paths})==272','len(paths)==274 and len({p.name for p in paths})==274')
    s=exact(s,"'HIGHWAY_CITY_X_ABYSS_150_VISUAL_QUALIFICATION']","'HIGHWAY_CITY_X_ABYSS_150_VISUAL_QUALIFICATION',"+repr(r.FLAG)+','+repr(ORCHID)+']')
    s=exact(s,'len(flags)==len(set(flags))==62','len(flags)==len(set(flags))==64')
    p.write_text(s)
def gpu(graph,receipt,owner,resources,qualification,tapes,original,out):
    check_graph(graph,receipt);out.mkdir();scratch=out/'harness';gpu_harnesses(graph,scratch)
    for lane,script,label in [('city-x-glassline149-visual','visual-assets149.py','ASSET149.json'),('city-x-abyss150-visual','visual-assets150.py','ASSET150.json')]:
        n.run(sys.executable,SOLO/lane/script,resources,out/label)
    n.run(sys.executable,scratch/'run-apple.py',n.ROOT,owner,graph,resources,qualification,tapes,original,out/'metal')
    n.run(sys.executable,scratch/'verify-apple.py',original,resources,tapes,out/'metal/actual',out/'verified')
    p=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes());require(p['sourceGraph']==GRAPH and p['nativeSharedColorDepthFrames']==27 and p['actualGPU'] and not p['physicalIPhone'] and not p['drawablePresented'] and not p['productActivation'],'combined actual Metal proof')
    print('COMBINED150_VERIFIED_METAL',n.H((out/'verified/VERIFIED-APPLE.json').read_bytes()),flush=True)
def sdk(graph,receipt,flags,out):
    check_graph(graph,receipt); f=json.loads(n.pinned(flags,DONOR_FLAGS));require(len(f)==len(set(f))==77 and ORCHID in f and not any('ABYSS_150' in x or 'GLASSLINE_149' in x or 'STAGE_HOST_ONLY' in x for x in f),'exact unchanged production flags')
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    n.run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','City150Build68Source','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache',*[a for flag in f for a in ('-D',flag)],*sorted(graph.glob('*.swift')),'-typecheck')
    (out/'SDK.json').write_bytes(n.C({'graph':GRAPH,'sourceCount':453,'actualIPhoneOSSDKTypecheck':True,'existingProductFlagsSHA256':DONOR_FLAGS,'newPrivateFlagsDisabled':True,'actualLink':False,'physicalIPhone':False,'productActivation':False}))
    print('COMBINED150_EXISTING_PRODUCT_SDK_PASS',GRAPH,flush=True)
if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test':
        import tempfile
        require(all(len(h)==64 and all(c in '0123456789abcdef' for c in h) for h in (GRAPH,HANDOFF,DONOR_FLAGS,*PINS.values(),WEST_TAPE,WEST_COAST,WEST_THROTTLE)),'all immutable SHA256 pins must be exactly 64 lowercase hex characters')
        h=host_harness();require(h.count('(abyss,args[')==9 and h.count('(new,args[')==1,'ten routes')
        with tempfile.TemporaryDirectory() as td:gpu_harnesses(Path(td),Path(td)/'gpu')
        print('COMBINED150_TRANSFORMS_PASS')
    elif cmd in ('host','gpu','sdk'):globals()[cmd](*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
