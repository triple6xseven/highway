#!/usr/bin/env python3
"""Private matched physical owner25; no public selection, no visual activation."""
from pathlib import Path
import json,sys
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-urn723'))
import qualify723 as q
p=q.p;n=q.n;require=n.require;exact=n.exact
BASE='e72b4b62980b0f839006e7bdbd48fce50cd34385ea7e90fd6af89a240b9b5e93'
FLAG='HIGHWAY_CITY_X_ABYSS_151_PHYSICAL_QUALIFICATION'
OLD='qualifiedAsterionObservedAbyssX';NEW='qualifiedAsterionObservedAbyssPierX';OD='observedAbyss150';ND='observedAbyssPier151'
PINS={'CityTileArchive.swift':'52deb6feb49c506e59cf066a5e0d2081569c795133ed72a7d993eb021df4b8e9','CityCheckpoint.swift':'5cc811c86f0ea9fd2a33ee7731858c92f142c6c3558730f2bc103b6ac6ad04bf','CityCollisionSourceProjection.swift':'3c2bbc3d0aa9141ae11023053b28ec6a5e5f8658dbc60e92b1fae67fcf400137','CityVehicleSupport.swift':'a1c469c069b00049fc4472f01be268e403f7db7b9230c7e0e517c22342116f8b','CityHeliosProductBindingX44.swift':'862bb60f791e82bf1a515b92d7253c682700a7dfee2f351801c12dd831efb55a','CityStreetResponse.swift':q.POST}
def apply(name,raw):
    require(n.H(raw)==PINS[name],'exact 723 input '+name);s=raw.decode()
    if name=='CityTileArchive.swift':
        rows='''    private static let abyss25=Owner(id:25,region:1,pool:nil,statics:observedStaticRules([("pier",1,nil,nil,[7]),("dome",1,nil,nil,[9])]),streets:streets([("bench",[8330,8333,8335],true),("cone",[419,421,426],true),("crates",[418,420,425],true),("hedge",[8329,8331,8334,8336],true),("kiosk",[8332],true),("lamp",[5507,5508],true),("phone",[8328],true),("pot",[416,424],true),("signal",[11229],true),("urn",[417,422,423],true)]))
    static let observedAbyssPier151=Self(schema:18,staticCount:501,streetCount:4885,bytes:2791069,
        leaf:"terrain-city-x-abyss-151.json",sha:"95d37a0b0f739aef955208cf8345d14bf8b442250d87bb41a8b58e628b910b5f",
        checkpointZ:-1080...1080,checkpointXMax:1080,owners:Array(observedAbyss150.owners.values)+[abyss25],refusesUnqualifiedStreetContacts:true)
'''
        s=exact(s,'    static let southObservedNewIDs:Set<Int>=',rows+'    static let southObservedNewIDs:Set<Int>=')
        s=exact(s,' || schema==17',' || schema==17 || schema==18',9)
        s=exact(s,'Self.glasslineIDs.contains(owner))) && owners','Self.glasslineIDs.contains(owner)) || (schema==18 && owner==25)) && owners')
        s=exact(s,','+OLD+'\n',','+OLD+','+NEW+'\n')
        s=exact(s,'case .'+OLD+':return .'+OD+';default:', 'case .'+OLD+':return .'+OD+';case .'+NEW+':return .'+ND+';default:')
        lines=s.splitlines(keepends=True)
        for k in ('supportsWave48PhysicalCapabilities','requiresMatchedCollision','containsQualifiedSunriseSource','containsQualifiedPearlSource'):
            found=[i for i,l in enumerate(lines) if 'var '+k+':' in l];require(len(found)==1,k);i=found[0];lines[i]=exact(lines[i],'self == .'+OLD,'self == .'+OLD+' || self == .'+NEW)
        s=''.join(lines)
        s=exact(s,',.'+OLD+':preconditionFailure("missing sealed scope")',',.'+OLD+',.'+NEW+':preconditionFailure("missing sealed scope")',4)
        anchor='        if self == .qualifiedAsterionObservedAbyssX {'
        s=exact(s,anchor,'''        if self == .qualifiedAsterionObservedAbyssPierX {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_ABYSS_151_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            let prior=CityExpandedScopeSeal.observedAbyss150.ids,expanded=CityExpandedScopeSeal.observedAbyssPier151.ids
            return CityPhysicalArchiveScope.qualifiedAsterionObservedAbyssX.extraEnabled && CityPhysicalArchiveScope.observedAbyss150ProductEnabled && prior.count==150 && expanded.count==151 && expanded==(prior+[25]).sorted()
            #else
            return false
            #endif
        }
'''+anchor)
        s=exact(s,'archive.scope == .'+OLD+')','archive.scope == .'+OLD+' || archive.scope == .'+NEW+')')
    elif name=='CityCollisionSourceProjection.swift':
        s=exact(s,'(seal.schema==14 || seal.schema==15 || seal.schema==16 || seal.schema==17)','(seal.schema==14 || seal.schema==15 || seal.schema==16 || seal.schema==17 || seal.schema==18)')
    elif name=='CityCheckpoint.swift':
        a='(archive.scope == .qualifiedAsterionObservedAbyssX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedAbyss150.ids && CityExpandedScopeSeal.observedAbyss150.ids==(CityExpandedScopeSeal.observedGlassline149.ids+[43]).sorted())),'
        s=exact(s,a,a.replace('sorted())),','sorted()) ||\n                    (archive.scope == .qualifiedAsterionObservedAbyssPierX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedAbyssPier151.ids && CityExpandedScopeSeal.observedAbyssPier151.ids==(CityExpandedScopeSeal.observedAbyss150.ids+[25]).sorted())),'))
    elif name=='CityHeliosProductBindingX44.swift':
        s=exact(s,','+OD+'\n',','+OD+','+ND+'\n')
        s=exact(s,'case .'+OD+':return .'+OLD+'}', 'case .'+OD+':return .'+OLD+';case .'+ND+':return .'+NEW+'}')
        s=exact(s,',.'+OD+':return scope.extraEnabled',',.'+OD+',.'+ND+':return scope.extraEnabled')
        s=exact(s,',.'+OD+'].filter',',.'+OD+',.'+ND+'].filter')
    elif name=='CityVehicleSupport.swift':
        a='        broadNamedTravel=observed134Travel || observed136Travel || observedNorthReef137Travel || observedNorthCorridor144Travel || observedWestOrchid147Travel || observedGlassline149Travel || observedAbyss150Travel'
        s=exact(s,a,'''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_ABYSS_151_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION
        let prior150=CityExpandedScopeSeal.observedAbyss150.ids,exact151=CityExpandedScopeSeal.observedAbyssPier151.ids
        let observedAbyssPier151Travel=archive.scope == .qualifiedAsterionObservedAbyssPierX && archive.scope.extraEnabled && archive.scope.requiresMatchedCollision && exact136Inherited && archive.tileIDs==exact151 && prior150==(CityExpandedScopeSeal.observedGlassline149.ids+[43]).sorted() && exact151==(prior150+[25]).sorted()
        #else
        let observedAbyssPier151Travel=false
        #endif
'''+a+' || observedAbyssPier151Travel')
    elif name=='CityStreetResponse.swift':
        anchor='                var qualified719=false'
        s=exact(s,anchor,'''                let qualified150Scope=archive.scope == .qualifiedAsterionObservedAbyssX && archive.tileIDs == CityExpandedScopeSeal.observedAbyss150.ids
                #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_ABYSS_151_PHYSICAL_QUALIFICATION
                let qualified151Scope=archive.scope == .qualifiedAsterionObservedAbyssPierX && archive.scope.extraEnabled &&
                    archive.tileIDs == CityExpandedScopeSeal.observedAbyssPier151.ids &&
                    CityExpandedScopeSeal.observedAbyssPier151.ids == (CityExpandedScopeSeal.observedAbyss150.ids+[25]).sorted()
                #else
                let qualified151Scope=false
                #endif
'''+anchor)
        s=exact(s,'o.kind == "urn" && archive.scope == .qualifiedAsterionObservedAbyssX &&','o.kind == "urn" && (qualified150Scope || qualified151Scope) &&',2)
        s=exact(s,'                    archive.tileIDs == CityExpandedScopeSeal.observedAbyss150.ids &&\n','',2)
    else:raise ValueError(name)
    return s.encode()
def self_test(selected,physical,street,out):
    out.mkdir()
    for k in PINS:
        root=physical if k in ('CityCheckpoint.swift','CityCollisionSourceProjection.swift') else selected
        src=street if k=='CityStreetResponse.swift' else root/k
        raw=n.pinned(src,PINS[k]);after=apply(k,raw)
        (out/k).write_bytes(after)
        try:apply(k,after)
        except ValueError:pass
        else:raise ValueError('duplicate patch admitted')
        print(k,n.H(after))
    print('CITY151_SIX_LEAF_TRANSFORMS_PASS',n.H(n.C(n.roster(out))))
def prepare(old,candidate,base,receipt,flags,out):
    a=p.check_candidate(candidate,base,receipt,flags);a[ q.LEAF]=q.POST
    before=n.roster(old);require(a==before and n.H(n.C(before))==BASE,'exact qualified723 base')
    out.mkdir()
    for k,h in before.items():
        raw=n.pinned(old/k,h);(out/k).write_bytes(apply(k,raw) if k in PINS else raw)
    after=n.roster(out)
    require({k for k in before if before[k]!=after[k]}==set(PINS) and n.roster(old)==before,'six isolated physical leaves')
    print(json.dumps({'base':BASE,'candidate':n.H(n.C(after)),'count':453,'changed':{k:{'before':before[k],'after':after[k]} for k in sorted(PINS)},'privateHostFlag':FLAG,'defaultProduct':150,'selectedCandidate':151,'publicActivation':False,'visualAdmission':False},sort_keys=True),flush=True)
if __name__=='__main__':
    cmd=sys.argv[1];require(cmd in ('self_test','prepare'),'explicit command');globals()[cmd](*map(Path,sys.argv[2:]))
