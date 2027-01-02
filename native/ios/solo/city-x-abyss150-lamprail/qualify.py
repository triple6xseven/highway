#!/usr/bin/env python3
"""Narrow exact 5574/8515 paired contact response; 8514 is not admitted."""
from pathlib import Path
import json,sys,subprocess,os
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-urn723'))
import qualify723 as q
p=q.p;c=q.c;n=q.n;require=n.require;exact=n.exact
BASE='e72b4b62980b0f839006e7bdbd48fce50cd34385ea7e90fd6af89a240b9b5e93'
LEAF=q.LEAF;PIN=q.POST
POST='e4cc4a43e29e9c29585451ae2dddb8922f8945a50627c0a62afe1793147b586f'
FLAG='HIGHWAY_CITY_X_ABYSS_150_LAMP5574_RAIL8515_RESPONSE_QUALIFICATION'
OLD='''                #else
                let qualified719=false,qualified723=false
                #endif
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) || qualified719 || qualified723 else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
NEW='''                #if HIGHWAY_CITY_X_ABYSS_150_LAMP5574_RAIL8515_RESPONSE_QUALIFICATION
                // Two exact original owner43 shapes. The adjacent 8514 stays
                // unqualified; shared response advances each event only once.
                var qualifiedLampRail=false
                if archive.scope == .qualifiedAsterionObservedAbyssX &&
                    window.collisionTileIDs.contains(43) && archive.scope.extraEnabled &&
                    archive.matchedCollisionReceipt != nil && archive.tileIDs == CityExpandedScopeSeal.observedAbyss150.ids &&
                    qualifiedSelection && o.sibling == nil && o.sound == "tin" && o.zone == 1 {
                    let lamp=o.id==5574 && o.kind=="lamp" && o.x == -132.5 && o.y==5.259696642557781 && o.z == -752 &&
                        o.yaw == -Double.pi/2 && o.sn == -1 && o.cs==6.123233995736766e-17 &&
                        o.w==0.19 && o.d==0.19 && o.h==5.74 && o.radius==0.19 && o.mass==63 &&
                        o.seed == -152 && o.gx==4.440892098500626e-16 && o.gz == -0.1497701009114598 && o.queryRange==5
                    let rail=o.id==8515 && o.kind=="railing" && o.x == -134.1 && o.y==6.118984197659443 && o.z == -757.607343456801 &&
                        o.yaw == Double.pi/2 && o.sn==1 && o.cs==6.123233995736766e-17 &&
                        o.w==2.3 && o.d==0.12 && o.h==1.13 && o.radius==2.3 && o.mass==46 &&
                        o.seed==13284.1 && o.gx==0.0002640008926393378 && o.gz == -0.15582863489786902 && o.queryRange==5.31
                    if lamp || rail {
                        let center=try CityTileGrid.owner(x,z),siteOwner=try CityTileGrid.owner(o.x,o.z)
                        qualifiedLampRail=center==43 && siteOwner==43
                    }
                }
                #else
                let qualifiedLampRail=false
                #endif
                #else
                let qualified719=false,qualified723=false,qualifiedLampRail=false
                #endif
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) || qualified719 || qualified723 || qualifiedLampRail else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
def transform(raw):
    require(n.H(raw)==PIN,'exact qualified 723 leaf');before=raw.decode();after=exact(before,OLD,NEW)
    require(exact(after,NEW,OLD)==before and n.H(after.encode())==POST,'one reversible local guard with exact postimage');return after.encode()
def expected(old,candidate,base,receipt,flags):
    initial=p.check_candidate(candidate,base,receipt,flags);a=n.roster(old);want=dict(initial);want[LEAF]=q.POST
    require(a==want and n.H(n.C(a))==BASE and len(a)==453,'exact 723 prior graph')
    z=dict(a);z[LEAF]=n.H(transform(n.pinned(old/LEAF,PIN)));return a,z
def prepare(old,candidate,base,receipt,flags,out):
    initial,want=expected(old,candidate,base,receipt,flags);out.mkdir()
    for k,h in initial.items():
        b=n.pinned(old/k,h);(out/k).write_bytes(transform(b) if k==LEAF else b)
    require(n.roster(out)==want and n.roster(old)==initial,'only one leaf')
    print(json.dumps({'base':BASE,'candidate':n.H(n.C(want)),'count':453,'changedLeaf':LEAF,'before':PIN,'after':want[LEAF],'privateFlag':FLAG,'publicActivation':False},sort_keys=True),flush=True)
INPUTS={
'lamp':('b9ba8024df59acadce80f9ddae33c113b6dbdb0e0e6ac78a8d2bba5ab9a875ea',13914,None,[5574]),
'rail':('dd72ead7793092090c1a1806e48b06b099d54b0ad6a0f2cdf080012980e5d3ae',14153,None,[8515]),
'rail-negative':('413c4dda0b4877022268cb76c723f7214cfe837d72bbafe118998958608719b1',14004,8514,[8515,8514]),
'mixed-negative':('bc263ed083943f70f0477b0316d51790c5c8b585687101a3efb39c306e5560a3',13959,8514,[5574,8515,8514])}
def tapes(tape_dir,source,out):
    base=json.loads(n.pinned(tape_dir/'abyss43-wet-negative.json',c.r.red.TAPE))
    for mode,(pin,ticks,tower,events) in INPUTS.items():
        a=json.loads(n.pinned(source/(mode+'.json'),pin))
        require(a['sourceRevision']==base['sourceRevision'] and a['sourceTree']==base['sourceTree'] and a['sourceNoTravel'] and a['sourceTapeSHA']==c.r.red.TAPE and a['prefixTicks']==13380 and a['ticks']==ticks,'exact paired source receipt')
        rows=base['rows'][:13380]+a['rows'];owners=[189]
        for r in rows:
            if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
        require(len(rows)==ticks and rows[-1]['state']['streetActive']==events and rows[-1]['state']['streetTotal']==len(events),'ordered original effects')
        if tower:require(rows[-2]['state']['streetActive']==events[:-1] and rows[-2]['state']['streetTotal']==len(events)-1,'atomic last unqualified effect source')
        else:require(a['recoveryOwner']==44 and a['recoveryHalo']==[43,44,61,62] and a['recovered']['streetActive']==events and a['recovered']['s']==a['terminal']['s'] and a['recovered']['time']==a['terminal']['time'],'original Recover44')
        result={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label=a['label'],ticks=ticks,owners=owners,rows=rows,contact=None,tower=tower,first149=None,recovery=a.get('recovery',base['recovery']),recoveryOwner=a.get('recoveryOwner',44),recoveryHalo=a.get('recoveryHalo',[43,44,61,62]),recoveryDelta=0)
        raw=n.C(result);(out/(mode+'.json')).write_bytes(raw);print('LAMPRAIL_EXACT_COMBINED',mode,n.H(raw),flush=True)
def harness():
    s=q.harness();s=exact(s,'args.count==8,"six exact stock routes"','args.count==8,"six exact stock routes and ordered adjacent negatives"')
    start=s.index('        let routes:[');end=s.index('        for (domain,file,label,ticks,tower)',start)
    s=s[:start]+'''        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[
            (abyss,args[2],"abyss43-urn719-coast",14004,nil),(abyss,args[3],"abyss43-urn723-recover490",16559,nil),
            (abyss,args[4],"abyss43-lamp5574-press60",13914,nil),(abyss,args[5],"abyss43-railing8515-continuation",14153,nil),
            (abyss,args[6],"abyss43-railing8514-after8515",14004,8514),(abyss,args[7],"abyss43-lamp5574-third8514",13959,8514)]
'''+s[end:]
    s=exact(s,'is723=label.hasPrefix("abyss43-urn723-")','is723=label.hasPrefix("abyss43-urn723-"),isLamp=label.hasPrefix("abyss43-lamp5574-"),isRail=label.hasPrefix("abyss43-railing"),mixed=label=="abyss43-lamp5574-third8514"')
    anchor='[5574,8515].contains(id)&&fault.stage == .physics'
    s=exact(s,anchor,'id==8514&&fault.stage == .physics')
    s=exact(s,'prior.streetHistory.total==0&&prior.streetHistory.active.isEmpty&&prior.trafficHistory?.destroyed==3,"exact original adjacent street contact still atomic"','prior.streetHistory.total==(mixed ? 2:1)&&prior.streetHistory.active.map({$0.id})==(mixed ? [5574,8515]:[8515])&&prior.streetHistory.queue.map({$0.id})==(mixed ? [5574,8515]:[8515])&&prior.trafficHistory?.destroyed==3,"exact original adjacent8514 still atomic, prior events retained"')
    anchor='}else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}'
    s=exact(s,anchor,''' }else if (isLamp && i+1>=13854) || (isRail && i+1>=13913) {
                    let ids=mixed && i+1>=13916 ? [5574,8515] : (isLamp ? [5574] : [8515])
                    try require(s.streetHistory.total==ids.count&&s.streetHistory.revision==ids.count&&s.streetHistory.active.map({$0.id})==ids&&s.streetHistory.queue.map({$0.id})==ids&&s.streetHistory.audio?.id==ids.last,"ordered actual source effects")
                    for (index,h) in s.streetHistory.active.enumerated(){
                        let at=h.id==5574 ? 115.45000000003795 : (mixed ? 115.96666666670502 : 115.941666666705)
                        let vx=mixed && h.id==8515 ? -2.0 : -1.0, vz=mixed && h.id==8515 ? -12.0 : -8.0
                        try require(h.seq==index+1&&h.sound=="tin"&&abs(h.at-at)<1e-10&&h.vx==vx&&h.vz==vz,"exact original event fields")
                    }
                }else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}''')
    s=exact(s,'is719 ? w.recoveryOwner==44 : label=="glassline-149"','(is719 || isLamp || isRail) ? w.recoveryOwner==44 : label=="glassline-149"')
    anchor='            if is719 {try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10&&rec.snapshot.streetHistory.total==1,"original Recover44 in warm exact halo")}'
    s=exact(s,anchor,anchor+'''
            if isLamp || isRail {
                try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10&&rec.snapshot.streetHistory.total==1&&rec.snapshot.streetHistory.active.map({$0.id})==(isLamp ? [5574]:[8515]),"exact original Recover44 and retained event")
            }''')
    return s
def host(graph,old,candidate,base,receipt,flags,resources,tape_dir,coast,tail_dir,source723,source_dir,out):
    _,want=expected(old,candidate,base,receipt,flags);before=n.roster(graph)
    require(before==want and before[LEAF]==POST,'exact graph and no other leaves')
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes());hostflags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes())
    require(len(names)==len(set(names))==258 and len(hostflags)==len(set(hostflags))==56,'baseline roster')
    names+=c.EXTRA_NAMES;hostflags+=c.EXTRA_FLAGS+[p.VIS,p.P,p.R,q.FLAG,FLAG];require(len(names)==261 and len(hostflags)==len(set(hostflags))==68,'private lamp and rail host flags')
    for leaf,h in [*n.ARCHIVES.values(),(c.a.WET,c.a.e.PIN150)]:n.pinned(resources/'CityHeliosPhysicalAssetsX44'/leaf,h)
    out.mkdir();c.r.tape(tape_dir,coast,out/'combined.json');q.tape(tape_dir,source723,out);tapes(tape_dir,source_dir,out)
    ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'])
    require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'LampRailChecks.swift';h.write_text(harness());src=[out/name if (out/name).exists() else graph/name for name in names]
    require(all(x.is_file() for x in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in hostflags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        cmd=(['stdbuf','-oL','-eL'] if sys.platform.startswith('linux') else [])+[out/'stage',resources,*[out/(x+'.json') for x in ('combined','recover490','lamp','rail','rail-negative','mixed-negative')]]
        proc=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT)
    log=(out/'STAGE-RESULTS.txt').read_text();print(log,flush=True)
    require(proc.returncode==0 and log.count('COMBINED150_STAGE_PASS')==4 and log.count('COMBINED150_ATOMIC_REFUSAL')==2,'six actual positive/negative routes')
    require(n.roster(graph)==before,'graph unchanged')
if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test':
        raw=Path(sys.argv[2]).read_bytes();print('LAMPRAIL_TRANSFORM_PASS',n.H(transform(raw)),len(harness()))
    elif cmd in ('prepare','tapes','host'):globals()[cmd](*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
