#!/usr/bin/env python3
"""Source-only bounded dry corridor on exact private52 data; no new archive, no product."""
from pathlib import Path
import hashlib,json,sys,shutil
src,out,archive=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def graph(p):
 f={q.name:sha(q.read_bytes()) for q in p.iterdir()};assert len(f)==344
 return sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())
assert not out.exists() and graph(src)=='063ef17fa361d49798c73097e9367044740fdeb7cbf68d35a49d0b80c4c9561d'
assert sha(archive.read_bytes())=='230e462749eb84c54a60c22d27611e67713939daececd687f7237ceb1a41adf7'
shutil.copytree(src,out)
def change(file,pairs):
 p=out/file;s=p.read_text()
 for old,new,count in pairs:
  assert s.count(old)==count,(file,old,s.count(old),count);s=s.replace(old,new)
 p.write_text(s)
def one(old,new):return old,new,1
change('CityTileArchive.swift',[
one('enum CityPhysicalArchiveScope:Equatable {','''/// Authenticated original dry-strip certificate. This does not grant
/// a whole owner, near-shore wet support, rock/reef-lock/contact or Recover.
enum CityDryShore116 {
    static func contains(x:Double,z:Double)->Bool{
        // Complete maximum +/-9 m support square stays within
        // x[-13,7],z[-285,-231]; original reef SDF min5 => depth0.
        x.isFinite && z.isFinite && (-4.0 ... -2.0).contains(x) && (-276.0 ..< -240.0).contains(z)
    }
}
enum CityPhysicalArchiveScope:Equatable {'''),
one('source153Halo,source116117Halo\n','source153Halo,source116117Halo,source116DryCorridor\n'),
one('case .source116117Halo:return .source116117Halo;default','case .source116117Halo,.source116DryCorridor:return .source116117Halo;default'),
one('var sourceLightHalo:Bool{self == .source153Halo || self == .source116117Halo}','var sourceLightHalo:Bool{self == .source153Halo || self == .source116117Halo || self == .source116DryCorridor}'),
one('var haloOnlyIDs:Set<Int>{self == .source116117Halo ? [116,117,153] : self == .source153Halo ? [153] : []}','''// Keep 116 in this set: only explicitly guarded driving/acquisition
    // queries may enter the certified strip; actual Recover is still denied.
    var haloOnlyIDs:Set<Int>{(self == .source116117Halo || self == .source116DryCorridor) ? [116,117,153] : self == .source153Halo ? [153] : []}
    func allowsDrivingCenter(id:Int,x:Double,z:Double)->Bool{
        !haloOnlyIDs.contains(id) || (self == .source116DryCorridor && id==116 && CityDryShore116.contains(x:x,z:z))
    }'''),
one('if self == .source116117Halo{return true}','''if self == .source116117Halo{return true}
        #if HIGHWAY_CITY_LASTLIGHT116_DRY_CORRIDOR_QUALIFICATION
        if self == .source116DryCorridor{return true}
        #endif'''),
('.source116117Halo:preconditionFailure','.source116117Halo,.source116DryCorridor:preconditionFailure',4)])
change('CityHeliosAdmission.swift',[
one('fileprivate let haloOnlyIDs:Set<Int>','fileprivate let haloOnlyIDs:Set<Int>\n        fileprivate let dry116:Bool'),
one('haloOnlyIDs=[]','haloOnlyIDs=[];dry116=false'),
one('haloOnlyIDs=archive.scope.haloOnlyIDs','haloOnlyIDs=archive.scope.haloOnlyIDs;dry116=archive.scope == .source116DryCorridor'),
one('guard !scope.haloOnlyIDs.contains(p.id),current.contains(p.id) else','guard (!scope.haloOnlyIDs.contains(p.id) || (scope.dry116 && p.id==116 && CityDryShore116.contains(x:p.x,z:p.z))),current.contains(p.id) else')])
change('CityContact.swift',[
one('guard !archive.scope.haloOnlyIDs.contains(id),tile.floorRamps.isEmpty else','guard archive.scope.allowsDrivingCenter(id:id,x:x,z:z),tile.floorRamps.isEmpty else'),
one('if (archive.scope == .source152 || archive.scope.sourceLightHalo) && id==152 && support.kind != .terrain','if (((archive.scope == .source152 || archive.scope.sourceLightHalo) && id==152) || (archive.scope == .source116DryCorridor && id==116)) && support.kind != .terrain'),
one('''guard margin.isFinite,(0...5).contains(margin)else{throw CityContactError.invalidInput}
        for serial''','''guard margin.isFinite,(0...5).contains(margin)else{throw CityContactError.invalidInput}
        if archive.scope == .source116DryCorridor {
            guard try archive.scope.allowsDrivingCenter(id:CityTileGrid.owner(x,z),x:x,z:z) else{throw CityContactError.unsupportedScope}
        }
        // All six candidate statics are disjoint from the certified dry
        // strip even with margin5, including the conservative rock .66
        // broad bound. This is not a rock narrow or wet-contact solver.
        for serial''')])
change('CityGroundedWallResponse.swift',[
one('guard !archive.scope.haloOnlyIDs.contains(tile) else','guard archive.scope.allowsDrivingCenter(id:tile,x:b.x,z:b.z) else'),
one('var next=old,strike:CityWallStrike?,ledger=shelters','''// Exact original wall mask column15 rows11...15 is clear.
        // No new raw rock/lock shape solver may be called in owner116.
        if archive.scope == .source116DryCorridor && tile==116 {
            guard ids.isEmpty else{throw CityWallError.unsupportedScope}
        }
        var next=old,strike:CityWallStrike?,ledger=shelters''')])
change('CityStreetResponse.swift',[
one('guard try !archive.scope.haloOnlyIDs.contains(CityTileGrid.owner(x,z)) else','let center=try CityTileGrid.owner(x,z)\n        guard archive.scope.allowsDrivingCenter(id:center,x:x,z:z) else'),
one('let ids=try window.streetCandidateIDs(x:x,z:z)\n        for id in ids{','''let ids=try window.streetCandidateIDs(x:x,z:z)
        if archive.scope == .source116DryCorridor && center==116 {
            // Exact source candidate query envelopes are disjoint from
            // the entire strip; fail closed rather than invent a hit.
            for id in ids{
                guard let prop=archive.streetCollider(id),abs(CityTileGrid.wrap(prop.x-x))>prop.queryRange || abs(CityTileGrid.wrap(prop.z-z))>prop.queryRange else{throw CityStreetResponseError.unsupportedSite(id)}
            }
        }
        for id in ids{''')])
change('CityCheckpoint.swift',[
one('private let haloOnlyIDs:Set<Int>','private let haloOnlyIDs:Set<Int>\n    private let dry116:Bool'),
one('haloOnlyIDs=archive.scope.haloOnlyIDs','haloOnlyIDs=archive.scope.haloOnlyIDs;dry116=archive.scope == .source116DryCorridor'),
one('private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{\n        try admitRampClearPoint(x,z)','''private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow,acquisition:Bool=false)throws{
        // Original post-motion checkpoint ACQUISITION is proven in the
        // dry strip; selecting/consuming a Recover remains denied.
        if !(acquisition && dry116 && CityDryShore116.contains(x:x,z:z)) {try admitRampClearPoint(x,z)}'''),
one('''clock:Double,window:CityTileWindow,insideSolid:(Double,Double,Double)throws->Bool)throws->CityCheckpointHistory{
        try validPose(p);try liveCenter(p.x,p.z,window:window)''','''clock:Double,window:CityTileWindow,insideSolid:(Double,Double,Double)throws->Bool)throws->CityCheckpointHistory{
        try validPose(p);try liveCenter(p.x,p.z,window:window,acquisition:true)''')])
change('CityHeliosProductBindingX44.swift',[
one('source153Halo,source116117Halo\n','source153Halo,source116117Halo,source116DryCorridor\n'),
one('case .source116117Halo:return .source116117Halo}','case .source116117Halo:return .source116117Halo;case .source116DryCorridor:return .source116DryCorridor}'),
one('.source116117Halo:return scope.extraEnabled','.source116117Halo,.source116DryCorridor:return scope.extraEnabled'),
one('.source116117Halo].filter','.source116117Halo,.source116DryCorridor].filter')])
assert graph(out)=='8a26b1a58643d35367cb8e85f69d86df2acefb7e43ad17e71fb7f7199278f2fb'
print('graph',graph(out))
