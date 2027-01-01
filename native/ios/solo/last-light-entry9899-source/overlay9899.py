#!/usr/bin/env python3
"""Exact original private54 reef road data + bounded center98/116 source route."""
from pathlib import Path
import hashlib,json,sys,shutil
src,out,archive=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def graph(p):
 f={q.name:sha(q.read_bytes()) for q in p.iterdir()};assert len(f)==344
 return sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())
assert not out.exists() and graph(src)=='232b461b0ae03f5c2eb6478b981421e1380fbb868b79af4e8b2e59a07bf82176'
assert sha(archive.read_bytes())=='7b409a7caa7c5d34e3a90a3604cd08797fc1a8a05de8ea71c72dca33bfec493f'
a=json.loads(archive.read_bytes())
shutil.copytree(src,out)
def change(file,pairs):
 p=out/file;s=p.read_text()
 for old,new,count in pairs:
  assert s.count(old)==count,(file,old,s.count(old),count);s=s.replace(old,new)
 p.write_text(s)
def one(old,new):return old,new,1
rows={r['id']:r for r in a['streetRecords']}
defs=[]
for idx in [98,99]:
 tile=next(t for t in a['tiles'] if t['id']==idx);groups={}
 for i in tile['streetOwned']:groups.setdefault(rows[i]['kind'],[]).append(i)
 street=','.join(f'("{kind}",{ids},true)' for kind,ids in sorted(groups.items()))
 statics=[]
 for s in a['staticRecords']:
  if s['serial'] not in tile['staticOwned']:continue
  statics.append(f'{s["serial"]}:.init(kind:"{s["kind"]}",area:1,heliosPost:nil,groundedFace:false)')
 defs.append(f'    private static let shore{idx}=Owner(id:{idx},region:1,pool:nil,statics:[{",".join(statics)}],streets:streets([{street}]))')
change('CityTileArchive.swift',[
one('    func region(_ id:Int)->Int?', '\n'.join(defs)+'''
    static let source9899ReefCorridor=Self(schema:9899,staticCount:225,streetCount:1939,bytes:1069227,
        leaf:"terrain-private-lastlight-reef9899.json",sha:"7b409a7caa7c5d34e3a90a3604cd08797fc1a8a05de8ea71c72dca33bfec493f",checkpointZ:-480...360,checkpointXMax:360,owners:[north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209,halo152,halo153,shore116,shore117,shore98,shore99],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?'''),
one('enum CityPhysicalArchiveScope:Equatable {','''/// Original stock-clear physical road only; exact support data now
/// covers 98/99 as well as 116/117/134/135, not environmental rendering,
/// general owner or wet-weather/Recover/active challenge authority.
enum CityReefRoad9899 {
    static func contains(x:Double,z:Double)->Bool{
        x.isFinite && z.isFinite && (-4.0 ... -2.0).contains(x) && (-471.0 ..< -240.0).contains(z)
    }
}
enum CityPhysicalArchiveScope:Equatable {'''),
one('source116DryCorridor,source116ReefCorridor\n','source116DryCorridor,source116ReefCorridor,source9899ReefCorridor\n'),
one('case .source116117Halo,.source116DryCorridor,.source116ReefCorridor:return .source116117Halo;default','case .source116117Halo,.source116DryCorridor,.source116ReefCorridor:return .source116117Halo;case .source9899ReefCorridor:return .source9899ReefCorridor;default'),
one('self == .source153Halo || self == .source116117Halo || self == .source116DryCorridor || self == .source116ReefCorridor','self == .source153Halo || self == .source116117Halo || self == .source116DryCorridor || self == .source116ReefCorridor || self == .source9899ReefCorridor'),
one('var haloOnlyIDs:Set<Int>{(self == .source116117Halo','var haloOnlyIDs:Set<Int>{self == .source9899ReefCorridor ? [98,99,116,117,153] : (self == .source116117Halo'),
one('var sourceShoreCorridor:Bool{self == .source116DryCorridor || self == .source116ReefCorridor}','var sourceShoreCorridor:Bool{self == .source116DryCorridor || self == .source116ReefCorridor || self == .source9899ReefCorridor}'),
one('(self == .source116ReefCorridor && CityReefRoad116.contains(x:x,z:z))','(self == .source116ReefCorridor && CityReefRoad116.contains(x:x,z:z)) ||\n        (self == .source9899ReefCorridor && z>=(-360) && CityReefRoad9899.contains(x:x,z:z))'),
one('func allowsDrivingCenter(id:Int,x:Double,z:Double)->Bool{\n        !haloOnlyIDs.contains(id) || (id==116 && allowsCorridor116(x:x,z:z))','''func allowsCorridor98(x:Double,z:Double)->Bool{
        self == .source9899ReefCorridor && z<(-360) && CityReefRoad9899.contains(x:x,z:z)
    }
    func allowsDrivingCenter(id:Int,x:Double,z:Double)->Bool{
        !haloOnlyIDs.contains(id) || (id==116 && allowsCorridor116(x:x,z:z)) || (id==98 && allowsCorridor98(x:x,z:z))'''),
one('if self == .source116ReefCorridor{return true}','''if self == .source116ReefCorridor{return true}
        #if HIGHWAY_CITY_LASTLIGHT9899_REEF_CORRIDOR_QUALIFICATION
        if self == .source9899ReefCorridor{return true}
        #endif'''),
('.source116ReefCorridor:preconditionFailure','.source116ReefCorridor,.source9899ReefCorridor:preconditionFailure',4),
one('[273,274,275].contains(b.serial)','[239,240,273,274,275].contains(b.serial)')])
change('CityHeliosAdmission.swift',[
one('fileprivate let reef116:Bool','fileprivate let reef116:Bool\n        fileprivate let reef9899:Bool'),
one('haloOnlyIDs=[];dry116=false;reef116=false','haloOnlyIDs=[];dry116=false;reef116=false;reef9899=false'),
one('reef116=archive.scope == .source116ReefCorridor','reef116=archive.scope == .source116ReefCorridor;reef9899=archive.scope == .source9899ReefCorridor'),
one('(scope.reef116 && CityReefRoad116.contains(x:p.x,z:p.z))))','(scope.reef116 && CityReefRoad116.contains(x:p.x,z:p.z)))) || (scope.reef9899 && (p.id==98 || p.id==116) && CityReefRoad9899.contains(x:p.x,z:p.z))')])
change('CityContact.swift',[
one('(archive.scope.sourceShoreCorridor && id==116)','(archive.scope.sourceShoreCorridor && (id==116 || id==98))')])
change('CityGroundedWallResponse.swift',[
one('if archive.scope.sourceShoreCorridor && tile==116','if archive.scope.sourceShoreCorridor && (tile==116 || tile==98)')])
change('CityCheckpoint.swift',[
one('acquisition && corridorScope.allowsCorridor116(x:x,z:z)','acquisition && (corridorScope.allowsCorridor116(x:x,z:z) || corridorScope.allowsCorridor98(x:x,z:z))')])
change('CityHeliosProductBindingX44.swift',[
one('source116DryCorridor,source116ReefCorridor\n','source116DryCorridor,source116ReefCorridor,source9899ReefCorridor\n'),
one('case .source116ReefCorridor:return .source116ReefCorridor}','case .source116ReefCorridor:return .source116ReefCorridor;case .source9899ReefCorridor:return .source9899ReefCorridor}'),
one('.source116ReefCorridor:return scope.extraEnabled','.source116ReefCorridor,.source9899ReefCorridor:return scope.extraEnabled'),
one('.source116ReefCorridor].filter','.source116ReefCorridor,.source9899ReefCorridor].filter')])
change('CityStreetResponse.swift',[
one('let sourceInactivePostQueries:Int\n}','let sourceInactivePostQueries:Int\n    let sourceInactivePostID:Int?\n}'),
one('if archive.scope == .source116ReefCorridor {','if archive.scope == .source116ReefCorridor || archive.scope == .source9899ReefCorridor {'),
one('sourceInactivePostQueries:0)}','sourceInactivePostQueries:0,sourceInactivePostID:nil)}'),
one('var sourceInactivePostQueries=0\n        if archive.scope.sourceShoreCorridor && center==116','var sourceInactivePostQueries=0,sourceInactivePostID:Int?\n        if archive.scope.sourceShoreCorridor && (center==116 || center==98)'),
one('authenticated bare local source; only exact marker8001','authenticated bare local source; only exact markers8001/8003'),
one('''guard archive.scope == .source116ReefCorridor,id==8001,prop.kind=="post",
                      prop.x == -5.5,prop.z == -340,prop.y==0,prop.w==0.18,prop.d==0.18,prop.h==4.7,prop.mass==34,''','''let marker8001=(archive.scope == .source116ReefCorridor || archive.scope == .source9899ReefCorridor) && center==116 && id==8001 && prop.x == -5.5 && prop.z == -340
                let marker8003=archive.scope == .source9899ReefCorridor && center==98 && id==8003 && prop.x == -0.7999999999999998 && prop.z == -413
                guard (marker8001 || marker8003),sourceInactivePostID==nil,prop.kind=="post",
                      prop.y==0,prop.w==0.18,prop.d==0.18,prop.h==4.7,prop.mass==34,'''),
one('sourceInactivePostQueries+=1','sourceInactivePostQueries+=1;sourceInactivePostID=id'),
one('sourceInactivePostQueries:sourceInactivePostQueries)','sourceInactivePostQueries:sourceInactivePostQueries,sourceInactivePostID:sourceInactivePostID)')])
change('CityVehicleSession.swift',[
one('sourceInactivePostQueries:local?.sourceInactivePostQueries ?? 0)','sourceInactivePostQueries:local?.sourceInactivePostQueries ?? 0,sourceInactivePostID:local?.sourceInactivePostID)')])
change('NativeLightRound.swift',[
one('let sourceInactivePostQueries:Int\n}','let sourceInactivePostQueries:Int\n    let sourceInactivePostID:Int?\n}'),
one('var attempted=0,committed=0,refillCommits=0,sourceInactivePostCommits=0','var attempted=0,committed=0,refillCommits=0,sourceInactivePostCommits=0,sourceInactivePost8003Commits=0')])
change('CityPracticeStage.swift',[
one('sourceLightHostTrace.sourceInactivePostCommits+=applied.sourceInactivePostQueries','sourceLightHostTrace.sourceInactivePostCommits+=applied.sourceInactivePostQueries\n            if applied.sourceInactivePostID==8003{sourceLightHostTrace.sourceInactivePost8003Commits+=applied.sourceInactivePostQueries}')])
assert graph(out)=='ee8b04440562cecf338b5d4805271d5f0ea2224826f7054ce8475987a03eee7e'
print('graph',graph(out))
