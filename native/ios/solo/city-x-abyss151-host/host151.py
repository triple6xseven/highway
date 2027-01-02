#!/usr/bin/env python3
"""Exercise private City151 in actual Stage; selected product remains City150."""
from pathlib import Path
import json,sys,os,subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"city-x-abyss151"))
import physical151 as x
q=x.q;p=q.p;c=q.c;n=q.n;require=n.require;exact=n.exact;SOLO=q.SOLO
PIN='95d37a0b0f739aef955208cf8345d14bf8b442250d87bb41a8b58e628b910b5f'
KINDS={
'recover25':('d261f17124ee2eeb7422d3f3038b0f92864de749ab73f4076f0c9e4d23cf3c14',18178,None,25,[25,26],[]),
'recover43':('3a63249e392f68168b88761eb2239d94d0cc0728661435582c4d1a5bd67c76b8',17154,None,43,[25,43],[]),
'pier7':('d4ec89e654c685367def4bd71ceb79a45e36cfa5f4045f630afd3be6d001f100',17996,7,43,[25,43],[]),
'pot416':('0c1e4ccc5f5114099cf54e27a0566350d1cefd7e1f02008ffe6b13b4408c1900',16431,416,43,[25,43],[]),
'west24':('a5024bb1948bad1372436a3f11ec4402c1ac7f0c7838c536effed4ff1d57db26',17528,None,25,[24,25],[24])}
def tapes(tape_dir,prior,source,out):
    base=json.loads(n.pinned(tape_dir/'abyss43-wet-negative.json',c.r.red.TAPE))
    boundary=json.loads(n.pinned(prior/'boundary80.json',q.RECEIPTS['boundary80'][0]))
    prefix=base['rows'][:14071]+boundary['rows'];require(len(prefix)==16149,'exact qualified prefix')
    for k,(sha,ticks,negative,owner,halo,missing) in KINDS.items():
        w=json.loads(n.pinned(source/(k+'.json'),sha))
        require(w['sourceRevision']==base['sourceRevision'] and w['sourceTree']==base['sourceTree'] and w['sourceNoTravel'] and w['sourceTapeSHA']==c.r.red.TAPE and w['sourceBoundarySHA']==q.RECEIPTS['boundary80'][0] and w['prefixTicks']==len(prefix) and w['ticks']==ticks and len(w['rows'])==ticks-len(prefix) and w['recoveryOwner']==owner and w['recoveryHalo']==halo and w['recoveryMissing']==missing,'exact owner25 route '+k)
        rows=prefix+w['rows'];owners=[189]
        for r in rows:
            if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
        if negative is None and not missing:require(w['recovered']['owner']==owner and w['recovered']['v']==0 and w['recovered']['time']==w['terminal']['time'] and w['recovered']['s']==w['terminal']['s'],'exact successful Recover')
        else:require(w['recovered'] is None,'unqualified recovery')
        result={a:base[a] for a in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label=w['label'],ticks=ticks,owners=owners,rows=rows,contact=None,tower=negative,first149=None,recovery=w['recovery'],recoveryOwner=owner,recoveryHalo=halo,recoveryDelta=0,recovered=w['recovered'],recoveryMissing=missing)
        (out/(k+'.json')).write_bytes(n.C(result))
        print('CITY151_COMBINED_ORIGINAL',k,n.H(n.C(result)),owners,flush=True)
def harness():
    s=q.harness()
    s=exact(s,'let tower:Int?','let tower:Int?\n        let recovered:State?\n        let recoveryMissing:[Int]')
    s=exact(s,'abyss=CityExpandedWorldDomain.observedAbyss150','abyss=CityExpandedWorldDomain.observedAbyss150,pier=CityExpandedWorldDomain.observedAbyssPier151')
    s=exact(s,'let oldReceipt=try need',r'''let pierPhysical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:pier,heightRoot:height)
        let pierReceipt=try need(pierPhysical.matchedCollisionReceipt,"owner25 matched sibling")
        let a151=try CityTileArchive(data:pierPhysical.terrain,scope:pierPhysical.scope,heightRoot:pierPhysical.heightRoot,matchedCollision:pierReceipt)
        try require(pier.available&&pier.tileIDs==(abyss.tileIDs+[25]).sorted()&&a151.tileIDs.count==151&&a151.staticCount==501&&a151.streetCount==4885,"exact sealed 151 archive")
        let cache151=try CityTileCache(archive:a151,capacity:4),lease151=cache151.begin()
        let w151=try need(try cache151.admit([25,26,43],lease:lease151),"exact owner25 matched window")
        let raw25=try w151.readOnlyCollisionTile(25)
        try require(raw25.staticRecords.map(\.serial)==[7,9]&&raw25.ramps.isEmpty&&raw25.pool==nil,"original pier and shared dome, no duplicate owner authority")
        try reject("old 150 cannot interpret owner25 archive"){_=try CityTileArchive(data:pierPhysical.terrain,scope:wetPhysical.scope,heightRoot:wetPhysical.heightRoot,matchedCollision:wetReceipt)}
        let oldReceipt=try need''')
    s=exact(s,'[122,140]){','[25,122,140]){')
    s=exact(s,'try selected.retire()','''try selected.retire()
        try reject("private 151 must not receive product drawable permit"){
            _=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:pierPhysical,domain:pier,streamDigest:stream,digest:digest)
        }''')
    s=exact(s,'args.count==8,"six exact stock routes"','args.count==7,"five original owner25 routes"')
    a=s.index('        let routes:[');b=s.index('        for (domain,file,label,ticks,tower)',a)
    s=s[:a]+'''        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[
            (pier,args[2],"abyss25-recover25",18178,nil),(pier,args[3],"abyss25-recover43",17154,nil),
            (pier,args[4],"abyss25-pier7",17996,7),(pier,args[5],"abyss25-pot416",16431,416),(pier,args[6],"abyss25-west24",17528,nil)]
'''+s[b:]
    s=exact(s,'let physical=domain==old ? oldPhysical:domain==new ? newPhysical:wetPhysical','let physical=pierPhysical')
    s=exact(s,'is723=label.hasPrefix("abyss43-urn723-")','is723=label.hasPrefix("abyss25-")')
    a=s.index('                        try require([5574,8515]');b=s.index('\n                    }else{',a)
    s=s[:a]+r'''                        let cause=id==7 ? (fault.cause.contains("unsupportedCollider")&&fault.cause.contains("7")) : (fault.cause.contains("unsupportedStreetContact(\(id))")||fault.cause.contains("unsupportedSite(\(id))"))
                        try require([7,416].contains(id)&&fault.stage == .physics&&cause&&fp.missing.isEmpty&&fp.required==w.rows[i-1].sourceFootprint&&fp.resident==priorWindow&&prior.streetHistory.total==1&&prior.streetHistory.active.map(\.id)==[723]&&prior.trafficHistory?.destroyed==3,"exact typed refusal preserves prior event")
'''.rstrip()+s[b:]
    a=s.index('                }else if is723 && i+1>=16069');b=s.index('\n                try numbers',a)
    s=s[:a]+r'''                }else if is723 && i+1>=16069 {
                    try require(s.streetHistory.total==1&&s.streetHistory.revision==1,"one historical 723 event")
                    if q.streetActive == [723] {
                        let h=try need(s.streetHistory.active.first,"actual original 723 event")
                        try require(h.id==723&&h.seq==1&&h.sound=="stone"&&abs(h.at-133.90833333337588)<1e-10&&h.vx==0&&h.vz == -8,"exact live 723 latch")
                    }else{try require(q.streetActive.isEmpty&&s.streetHistory.active.isEmpty,"natural original latch expiration")}
                }else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}'''+s[b:]
    a=s.index('            try require(matched==w.ticks');b=s.index('                let before=session.readout.snapshot,priorIDs',a)
    s=s[:a]+'''            try require(matched==w.ticks&&owners==w.owners&&domain==pier,"original traversal into owner25")
            if label=="abyss25-west24"{
                try require(w.recoveryMissing==[24]&&w.recoveryHalo==[24,25],"exact source refusal target")
'''+s[b:]
    s=exact(s,'original recovery requires unadmitted owner25','original recovery requires unadmitted owner24')
    s=exact(s,'CITY150_723_RECOVERY25_REFUSAL committed=16129 streetTotal=1','CITY151_RECOVERY24_REFUSAL committed=17528 streetTotal=1')
    s=exact(s,'map.sealed.count==150','map.sealed.count==151')
    a=s.index('            if is723 {');b=s.index('\n            if isOrchid',a)
    s=s[:a]+r'''            if is723 {
                let halo=try Set([-9.0,9.0].flatMap{dx in try [-9.0,9.0].map{dz in try CityTileGrid.owner(p.x+dx,p.z+dz)}}).sorted()
                let expected=try need(w.recovered,"original successful Recover")
                try require(halo==w.recoveryHalo&&Set(halo).isSubset(of:Set(rec.physicsTileIDs))&&rec.physicsTileIDs==priorRecoveryIDs&&rec.physicsTileIDs.count<=4&&Set(rec.physicsTileIDs).isSubset(of:Set(pier.tileIDs)),"exact source recovery halo without new allocation")
                try numbers([p.altitude,p.mx,p.mz],[expected.y,expected.mx,expected.mz],"recovered physical state")
                try require(rec.snapshot.streetHistory.total==1&&rec.snapshot.streetHistory.active.map(\.id)==expected.streetActive,"Recover retains exact surviving event")
                print("CITY151_RECOVER_EXACT owner=\(map.tile) halo=\(halo) resident=\(rec.physicsTileIDs) altitude=\(p.altitude)")
            }
'''+s[b:]
    s=exact(s,'COMBINED150_STAGE_PASS','CITY151_STAGE_PASS')
    s=exact(s,'COMBINED150_ATOMIC_REFUSAL','CITY151_ATOMIC_REFUSAL')
    return s
def host(graph,old,receipt,resources,original,prior,source,out):
    before=n.roster(graph);baseline=n.roster(old);r=json.loads(receipt.read_bytes())
    require(len(before)==453 and n.H(n.C(baseline))==x.BASE and n.H(n.C(before))==r['candidate'] and r['publicActivation'] is False and r['visualAdmission'] is False and {k for k in baseline if before[k]!=baseline[k]}==set(x.PINS),'six exact private leaves')
    for k in x.PINS:require((graph/k).read_bytes()==x.apply(k,(old/k).read_bytes()),'reconstructed '+k)
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes())+c.EXTRA_NAMES
    flags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes())+c.EXTRA_FLAGS+[p.VIS,p.P,p.R,q.FLAG,x.FLAG]
    require(len(names)==len(set(names))==261 and len(flags)==len(set(flags))==68,'private host inputs')
    n.pinned(resources/'CityHeliosPhysicalAssetsX44'/'terrain-city-x-abyss-151.json',PIN)
    out.mkdir();tapes(original,prior,source,out)
    ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    witness=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'])
    require(n.H(witness)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','unchanged visual witness');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(witness)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'Pier151Checks.swift';h.write_text(harness());src=[out/name if (out/name).exists() else graph/name for name in names]
    require(all(v.is_file() for v in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[a for f in flags for a in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        proc=subprocess.run((['stdbuf','-oL','-eL'] if sys.platform.startswith('linux') else [])+[out/'stage',resources,*[out/(k+'.json') for k in KINDS]],stdout=log,stderr=subprocess.STDOUT)
    log=(out/'STAGE-RESULTS.txt').read_text();print(log,flush=True)
    require(proc.returncode==0 and log.count('CITY151_STAGE_PASS')==2 and log.count('CITY151_ATOMIC_REFUSAL')==2 and log.count('CITY151_RECOVERY24_REFUSAL')==1,'five actual native stage routes')
    require(n.roster(graph)==before,'physical graph unchanged')
if __name__=='__main__':
    command=sys.argv[1];require(command in ('host','tapes','harness'),'explicit command')
    if command=='harness':print(harness())
    else:globals()[command](*map(Path,sys.argv[2:]))
