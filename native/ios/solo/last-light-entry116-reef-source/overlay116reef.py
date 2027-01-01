#!/usr/bin/env python3
"""Only source-locked reef environmental road corridor; unchanged clear physics archive."""
from pathlib import Path
import hashlib,json,sys,shutil
src,out,archive=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def graph(p):
 f={q.name:sha(q.read_bytes()) for q in p.iterdir()};assert len(f)==344
 return sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())
assert not out.exists() and graph(src)=='8a26b1a58643d35367cb8e85f69d86df2acefb7e43ad17e71fb7f7199278f2fb'
assert sha(archive.read_bytes())=='230e462749eb84c54a60c22d27611e67713939daececd687f7237ceb1a41adf7'
shutil.copytree(src,out)
def change(file,pairs):
 p=out/file;s=p.read_text()
 for old,new,count in pairs:
  assert s.count(old)==count,(file,old,s.count(old),count);s=s.replace(old,new)
 p.write_text(s)
def one(old,new):return old,new,1
change('CityTileArchive.swift',[
one('enum CityPhysicalArchiveScope:Equatable {','''/// Original stock-clear physics only, not wet-weather or reef visual
/// authority. Full maximum +/-9 m support square remains within exact
/// 116/117/134/135 data. No rock, lock, general owner or Recover grant.
enum CityReefRoad116 {
    static func contains(x:Double,z:Double)->Bool{
        x.isFinite && z.isFinite && (-4.0 ... -2.0).contains(x) && (-351.0 ..< -240.0).contains(z)
    }
}
enum CityPhysicalArchiveScope:Equatable {'''),
one('source116117Halo,source116DryCorridor\n','source116117Halo,source116DryCorridor,source116ReefCorridor\n'),
one('case .source116117Halo,.source116DryCorridor:return .source116117Halo','case .source116117Halo,.source116DryCorridor,.source116ReefCorridor:return .source116117Halo'),
one('self == .source153Halo || self == .source116117Halo || self == .source116DryCorridor','self == .source153Halo || self == .source116117Halo || self == .source116DryCorridor || self == .source116ReefCorridor'),
one('self == .source116117Halo || self == .source116DryCorridor) ?','self == .source116117Halo || self == .source116DryCorridor || self == .source116ReefCorridor) ?'),
one('''func allowsDrivingCenter(id:Int,x:Double,z:Double)->Bool{
        !haloOnlyIDs.contains(id) || (self == .source116DryCorridor && id==116 && CityDryShore116.contains(x:x,z:z))
    }''','''var sourceShoreCorridor:Bool{self == .source116DryCorridor || self == .source116ReefCorridor}
    func allowsCorridor116(x:Double,z:Double)->Bool{
        (self == .source116DryCorridor && CityDryShore116.contains(x:x,z:z)) ||
        (self == .source116ReefCorridor && CityReefRoad116.contains(x:x,z:z))
    }
    func allowsDrivingCenter(id:Int,x:Double,z:Double)->Bool{
        !haloOnlyIDs.contains(id) || (id==116 && allowsCorridor116(x:x,z:z))
    }'''),
one('if self == .source116DryCorridor{return true}','''if self == .source116DryCorridor{return true}
        #if HIGHWAY_CITY_LASTLIGHT116_REEF_CORRIDOR_QUALIFICATION
        if self == .source116ReefCorridor{return true}
        #endif'''),
('.source116DryCorridor:preconditionFailure','.source116DryCorridor,.source116ReefCorridor:preconditionFailure',4)])
change('CityHeliosAdmission.swift',[
one('fileprivate let dry116:Bool','fileprivate let dry116:Bool\n        fileprivate let reef116:Bool'),
one('haloOnlyIDs=[];dry116=false','haloOnlyIDs=[];dry116=false;reef116=false'),
one('haloOnlyIDs=archive.scope.haloOnlyIDs;dry116=archive.scope == .source116DryCorridor','haloOnlyIDs=archive.scope.haloOnlyIDs;dry116=archive.scope == .source116DryCorridor;reef116=archive.scope == .source116ReefCorridor'),
one('(scope.dry116 && p.id==116 && CityDryShore116.contains(x:p.x,z:p.z))','(p.id==116 && ((scope.dry116 && CityDryShore116.contains(x:p.x,z:p.z)) || (scope.reef116 && CityReefRoad116.contains(x:p.x,z:p.z))))')])
change('CityContact.swift',[
one('archive.scope == .source116DryCorridor && id==116','archive.scope.sourceShoreCorridor && id==116'),
one('if archive.scope == .source116DryCorridor {','if archive.scope.sourceShoreCorridor {')])
change('CityGroundedWallResponse.swift',[
one('if archive.scope == .source116DryCorridor && tile==116','if archive.scope.sourceShoreCorridor && tile==116'),
one('column15 rows11...15 is clear','column15 rows11...15 (dry) or 1...15 (reef road) is clear')])
change('CityCheckpoint.swift',[
one('private let dry116:Bool','private let corridorScope:CityPhysicalArchiveScope'),
one('haloOnlyIDs=archive.scope.haloOnlyIDs;dry116=archive.scope == .source116DryCorridor','haloOnlyIDs=archive.scope.haloOnlyIDs;corridorScope=archive.scope'),
one('acquisition && dry116 && CityDryShore116.contains(x:x,z:z)','acquisition && corridorScope.allowsCorridor116(x:x,z:z)'),
one('Original post-motion checkpoint ACQUISITION is proven in the\n        // dry strip','Original post-motion checkpoint ACQUISITION is proven in these\n        // two source-locked road strips')])
change('CityHeliosProductBindingX44.swift',[
one('source116117Halo,source116DryCorridor\n','source116117Halo,source116DryCorridor,source116ReefCorridor\n'),
one('case .source116DryCorridor:return .source116DryCorridor}','case .source116DryCorridor:return .source116DryCorridor;case .source116ReefCorridor:return .source116ReefCorridor}'),
one('.source116DryCorridor:return scope.extraEnabled','.source116DryCorridor,.source116ReefCorridor:return scope.extraEnabled'),
one('.source116DryCorridor].filter','.source116DryCorridor,.source116ReefCorridor].filter')])
change('CityStreetResponse.swift',[
one('let effects:[CityStreetEffect]\n}','let effects:[CityStreetEffect]\n    let sourceInactivePostQueries:Int\n}'),
one('window:CityTileWindow)throws->CityStreetReceipt{','window:CityTileWindow,sourceBareChallengeWitness:SourceBareChallengeWitness?=nil)throws->CityStreetReceipt{'),
one('if p.support.v<1.6{return .init(body:p,history:next,effects:effects)}','''if archive.scope == .source116ReefCorridor {
            guard try archive.scope.allowsDrivingCenter(id:CityTileGrid.owner(p.support.x,p.support.z),x:p.support.x,z:p.support.z) else{throw CityStreetResponseError.unsupportedScope}
        }
        if p.support.v<1.6{return .init(body:p,history:next,effects:effects,sourceInactivePostQueries:0)}'''),
one('''if archive.scope == .source116DryCorridor && center==116 {
            // Exact source candidate query envelopes are disjoint from
            // the entire strip; fail closed rather than invent a hit.
            for id in ids{
                guard let prop=archive.streetCollider(id),abs(CityTileGrid.wrap(prop.x-x))>prop.queryRange || abs(CityTileGrid.wrap(prop.z-z))>prop.queryRange else{throw CityStreetResponseError.unsupportedSite(id)}
            }
        }''','''var sourceInactivePostQueries=0
        if archive.scope.sourceShoreCorridor && center==116 {
            // Exact non-post query envelopes are disjoint from both
            // strips. Original challengeGatesActive is FALSE for the
            // authenticated bare local source; only exact marker8001
            // may consume that one host event-plan context.
            for id in ids{
                guard let prop=archive.streetCollider(id)else{throw CityStreetResponseError.unsupportedSite(id)}
                if abs(CityTileGrid.wrap(prop.x-x))>prop.queryRange || abs(CityTileGrid.wrap(prop.z-z))>prop.queryRange{continue}
                guard archive.scope == .source116ReefCorridor,id==8001,prop.kind=="post",
                      prop.x == -5.5,prop.z == -340,prop.y==0,prop.w==0.18,prop.d==0.18,prop.h==4.7,prop.mass==34,
                      prop.sound=="tin",prop.cs==1,prop.sn==0,prop.queryRange==5,
                      let witness=sourceBareChallengeWitness,witness.clock==time,witness.targetTick==witness.predecessorTick+1
                else{throw CityStreetResponseError.unsupportedSite(id)}
                sourceInactivePostQueries+=1
                // The ordinary source loop below skips an inactive post;
                // do not run a contact, knock or visible gate solver.
            }
        }'''),
one('return .init(body:p,history:next,effects:effects)\n    }','return .init(body:p,history:next,effects:effects,sourceInactivePostQueries:sourceInactivePostQueries)\n    }')])
change('CityVehicleSession.swift',[
one('struct CitySessionSnapshot:Equatable {','''/// Can only be issued inside the actual owner from the validated
/// source-only active local event plan and same motion clock. Absence
/// of this witness includes any active/unknown challenge-gate context.
struct SourceBareChallengeWitness {
    let predecessorTick,targetTick:Int,clock:Double
    fileprivate init(plan:LightPreMotionPlan,clock:Double){
        predecessorTick=plan.predecessorTick;targetTick=plan.targetTick;self.clock=clock
    }
}
struct CitySessionSnapshot:Equatable {'''),
one('''let receipt=try streetKernel.candidate(.init(support:afterTraffic,yawRate:trafficYaw,airY:settled.airY),history:postWallStreet,time:prepared.time,dt:dt,window:activeWindow)''','''let bare=sourceLightPlan.map{SourceBareChallengeWitness(plan:$0,clock:prepared.time)}
            let receipt=try streetKernel.candidate(.init(support:afterTraffic,yawRate:trafficYaw,airY:settled.airY),history:postWallStreet,time:prepared.time,dt:dt,window:activeWindow,sourceBareChallengeWitness:bare)'''),
one('actualTorque:next.controls.drivetrain.torque,actualAxleTorque:next.controls.drivetrain.axleTorque)','actualTorque:next.controls.drivetrain.torque,actualAxleTorque:next.controls.drivetrain.axleTorque,sourceInactivePostQueries:local?.sourceInactivePostQueries ?? 0)')])
change('NativeLightRound.swift',[
one('let actualTorque,actualAxleTorque:Double\n}','let actualTorque,actualAxleTorque:Double\n    let sourceInactivePostQueries:Int\n}'),
one('var attempted=0,committed=0,refillCommits=0','var attempted=0,committed=0,refillCommits=0,sourceInactivePostCommits=0')])
change('CityPracticeStage.swift',[
one('sourceLightHostTrace.committed+=1','sourceLightHostTrace.committed+=1\n            sourceLightHostTrace.sourceInactivePostCommits+=applied.sourceInactivePostQueries')])
assert graph(out)=='232b461b0ae03f5c2eb6478b981421e1380fbb868b79af4e8b2e59a07bf82176'
print('graph',graph(out))
