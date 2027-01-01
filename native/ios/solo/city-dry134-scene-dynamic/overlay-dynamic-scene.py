#!/usr/bin/env python3
"""Private route-independent source candidate over exact prior dry scene leaves."""
from pathlib import Path
import hashlib,sys,json
D=Path(__file__).parent;assert len(sys.argv) in (4,5);prior,graph,out=map(Path,sys.argv[1:4])
manifest=Path(sys.argv[4]) if len(sys.argv)==5 else prior.parent/'overlay-leaf-sha.txt'
assert hashlib.sha256(manifest.read_bytes()).hexdigest()=='85864063d3578f8cba4020cb47704b70b9c56937507710fff76f8bb1d777080c'
graphFiles={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in graph.iterdir()}
assert len(graphFiles)==347 and hashlib.sha256((json.dumps(graphFiles,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
out.mkdir(exist_ok=True)
for row in manifest.read_text().splitlines():
 sha,name=row.split();b=(prior/name).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,name
 if name!='StageChecks.swift':(out/name).write_bytes(b)
def change(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
FLAG='HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION'
def gated(s):return '\n#if '+FLAG+'\n'+s+'\n#endif\n'
def save(n,s):(out/n).write_text(s)
# Existing original source catalogue preserved; expose only immutable source
# owner set to physical seal. No new tree collider or visual/physics remap.
s=(out/'CityDry134PineSource.swift').read_text();s=change(s,'    let originalGeometry:Data','''    let originalGeometry:Data
    var originalOwnerIDs:Set<Int>{Set(tiles.flatMap{$0.sites.map(\\.owner)})}''');save('CityDry134PineSource.swift',s)
# Actual current physical matched window, not a second archive or injected
# scope/pose. No seeks/loads; compare real cache witness before/after.
s=(graph/'CityVehicleSession.swift').read_text();s+=gated('''
struct CityDry134CurrentPhysicalFootprint {
    let physicalOwner:ObjectIdentifier,snapshot:CitySessionSnapshot,owner:Int
    let required,resident,candidates:[Int],revision:UInt64
    let allOwnerPineFree:Bool
    let heightSeekReads,collisionSeekReads:Int
    fileprivate init(physicalOwner:ObjectIdentifier,snapshot:CitySessionSnapshot,owner:Int,required:[Int],resident:[Int],candidates:[Int],revision:UInt64,allOwnerPineFree:Bool,heightSeekReads:Int,collisionSeekReads:Int){
        self.physicalOwner=physicalOwner;self.snapshot=snapshot;self.owner=owner;self.required=required;self.resident=resident;self.candidates=candidates;self.revision=revision;self.allOwnerPineFree=allOwnerPineFree;self.heightSeekReads=heightSeekReads;self.collisionSeekReads=collisionSeekReads
    }
}
extension CityVehicleSession {
    func dry134CurrentFootprint(scope:CityHeliosAdmission.Scope)throws->CityDry134CurrentPhysicalFootprint {
        try live(lease)
        guard !paused,let window,let before=matchedStageCollisionWitness,before.enabled,
              before.revision==window.revision,before.heightIDs==window.tileIDs,before.collisionIDs==window.collisionTileIDs,
              before.heightIDs==before.collisionIDs,before.heightBytes==window.residentHeightBytes,
              before.heightStoreInternalIDs.isEmpty,before.collisionStoreInternalIDs.isEmpty else{throw CityDry134DynamicRegion.Failure.cache}
        let s=snapshot,p=s.pose.body,foot=CityHeliosAdmission.routeStopFootprint(x:p.x,z:p.z,current:window.tileIDs,scope:scope)
        guard foot.representable,let owner=foot.owner,foot.missing.isEmpty,foot.resident==window.tileIDs,
              foot.required.allSatisfy(foot.resident.contains),foot.resident.contains(owner),(1...4).contains(foot.required.count)else{throw CityDry134DynamicRegion.Failure.footprint}
        let raw=try window.readOnlyCollisionTile(owner),candidates=try window.streetCandidateIDs(x:p.x,z:p.z)
        let pineIDs=CityDry134PineSource.pineIDs
        let clear=raw.id==owner&&raw.contactBins.count==36&&raw.streetOwned.allSatisfy{!pineIDs.contains($0)}&&raw.streetRecords.allSatisfy{$0.kind != .pine && !pineIDs.contains($0.id)}&&raw.contactBins.allSatisfy{$0.allSatisfy{!pineIDs.contains($0)}}
        guard let after=matchedStageCollisionWitness,after==before,snapshot==s else{throw CityDry134DynamicRegion.Failure.cache}
        return .init(physicalOwner:ObjectIdentifier(self),snapshot:s,owner:owner,required:foot.required,resident:foot.resident,candidates:candidates,revision:before.revision,allOwnerPineFree:clear,heightSeekReads:before.heightSeekReads,collisionSeekReads:before.collisionSeekReads)
    }
}
''');save('CityVehicleSession.swift',s)
# Distinct source-only capability. Disable recorded tick bound only for the
# privately minted dynamic flag (no caller coordinate/owner authority).
s=(out/'CityPracticeStage.swift').read_text()
s=change(s,'    fileprivate let archiveOwner:ObjectIdentifier\n    fileprivate init(archive:CityTileArchive)throws {','''    fileprivate let archiveOwner:ObjectIdentifier
    fileprivate let dynamicScene:Bool
    fileprivate init(archive:CityTileArchive,dynamicScene:Bool=false)throws {''')
s=change(s,'        archiveOwner=ObjectIdentifier(archive)\n    }\n    func owner(_ readout:CityStageReadout)','''        #if !HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION
        guard !dynamicScene else{throw CityHeliosRenderFailureX43.scope}
        #endif
        archiveOwner=ObjectIdentifier(archive);self.dynamicScene=dynamicScene
    }
    func owner(_ readout:CityStageReadout)''')
s=change(s,'              s.ticks<=6889,(CityTileGrid.asterionSceneIDs.contains(id) || [223,241].contains(id)),','              (dynamicScene || s.ticks<=6889),(CityTileGrid.asterionSceneIDs.contains(id) || [223,241].contains(id)),')
s=change(s,'    var dry134CameraSourceQualified:Bool {','''    var dry134CameraSourceQualified:Bool {''')
s=change(s,'        return (try? scope.owner(sourceReadout))==palette.owner\n    }\n    #endif','''        return (try? scope.owner(sourceReadout))==palette.owner
    }'''+gated('''    var dry134DynamicSourceQualified:Bool {dry134CameraScope?.dynamicScene==true&&dry134CameraSourceQualified}''')+'    #endif')
s=change(s,'                  reef.archiveOwner==admitted.archiveOwner,','                  reef.archiveOwner==admitted.archiveOwner,reef.dynamicScene==admitted.dynamicScene,')
# Route-independent owner never retains a camera ledger; common existing
# source assembly stays one path. Recorded and dynamic scopes mutually
# exclusive, independently checked in source-packet wrapper.
s=change(s,'    let pine:CityDry134PineSource,ledger:CityDry134CameraLedger,traffic:CityTrafficMeshArchive','''    let pine:CityDry134PineSource,ledger:CityDry134CameraLedger?,traffic:CityTrafficMeshArchive'''+gated('''    let dynamicAdmission:CityDry134DynamicAdmission?'''))
s=change(s,'        self.archive=archive;facades=assets.facades;pine=assets.pine;ledger=assets.ledger;traffic=assets.traffic','''        self.archive=archive;facades=assets.facades;pine=assets.pine;ledger=assets.ledger;traffic=assets.traffic'''+gated('''        dynamicAdmission=nil'''))
s=change(s,'    func retire(){population.retire()}\n    func prepare(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope,mesh:CityTerrainVisualResource)throws->CityDry134SceneSourcePacket {',gated('''    init(scope:CityDry134SourceScope,archive:CityTileArchive,session:CityVehicleSession,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,assets:CityDry134DynamicAssets)throws {
        guard scope.dynamicScene,scope.archiveOwner==ObjectIdentifier(archive),assets.facades.dry134SourceAvailable else{throw CityHeliosRenderFailureX43.scope}
        let palms=try CityAdvancedPalmCatalogue.load(data:assets.palmBytes,archive:archive),parked=try CityParkedTrafficArchive(data:assets.parkedBytes,registry:registry)
        self.archive=archive;facades=assets.facades;pine=assets.pine;ledger=nil;traffic=assets.traffic
        dynamicAdmission=try CityDry134DynamicAdmission(archive:archive,pinePhysical:assets.physicalPine)
        let pop=CityAsterionPopulationAssets(facades:assets.facades,skyline:assets.skyline,palms:palms,parked:parked,appearance:assets.appearance,decoration:assets.decoration)
        population=try CityAsterionPopulationOwner(assets:pop,session:session,physicalArchive:archive,registry:registry,terrain:terrain,world:world)
    }
    func prepareDynamic(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope,mesh:CityTerrainVisualResource,session:CityVehicleSession)throws->CityDry134DynamicScenePacket {
        guard scope.dynamicScene,ledger==nil,let dynamicAdmission else{throw CityHeliosRenderFailureX43.scope}
        let proof=try dynamicAdmission.prepare(f,session:session,actualArchive:archive)
        let core=try assemble(f,scope:scope,mesh:mesh,recorded:nil)
        return try CityDry134DynamicScenePacket(core:core,proof:proof)
    }
''')+'''    func retire(){population.retire()}
    func prepare(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope,mesh:CityTerrainVisualResource)throws->CityDry134SceneSourcePacket {
        guard !scope.dynamicScene,let ledger else{throw CityHeliosRenderFailureX43.scope}
        try ledger.verify(f)
        return try assemble(f,scope:scope,mesh:mesh,recorded:ledger)
    }
    private func assemble(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope,mesh:CityTerrainVisualResource,recorded:CityDry134CameraLedger?)throws->CityDry134SceneSourcePacket {''')
s=change(s,'        try ledger.verify(f)\n        let c=f.camera,i=c.terrainInput,s=f.sourceReadout.snapshot','        let c=f.camera,i=c.terrainInput,s=f.sourceReadout.snapshot')
s=change(s,'        try ledger.verifyFacade(plan,tick:f.tick,owner:f.palette.owner)','        try recorded?.verifyFacade(plan,tick:f.tick,owner:f.palette.owner)')
s=change(s,'        try ledger.verifyPine(trees,tick:f.tick)','        try recorded?.verifyPine(trees,tick:f.tick)')
s=change(s,'              let scope=source.dry134CameraScope,scope.archiveOwner==ObjectIdentifier(dry.archive),','              let scope=source.dry134CameraScope,!scope.dynamicScene,scope.archiveOwner==ObjectIdentifier(dry.archive),')
s=change(s,'        guard asterionSceneCurrent(f),dry.population.current(packet.population),asterionFrameSource===source else{return nil}','        guard asterionSceneCurrent(f),dry.population.current(packet.population),dry.population.acceptsLook(packet.look),asterionFrameSource===source else{return nil}')
s=change(s,'        return asterionSceneCurrent(f)&&dry.population.current(packet.population)&&asterionFrameSource===source ? value:nil','        return asterionSceneCurrent(f)&&dry.population.current(packet.population)&&dry.population.acceptsLook(packet.look)&&asterionFrameSource===source ? value:nil')
s+=gated('''
extension CityPracticeStage {
    fileprivate func openDynamicDry134SceneSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,assets:CityDry134DynamicAssets)throws->Bool {
        guard live(run),let physical=recoveryResources else{return false}
        let scope=try CityDry134SourceScope(archive:physical.archive,dynamicScene:true)
        guard try openDry134CameraSource(run:run,terrain:terrain,obstacles:obstacles),let source=asterionFrameSource,source.population==nil else{return false}
        do {
            source.dryScene=try CityDry134SceneOwner(scope:scope,archive:physical.archive,session:session,registry:physical.registry,terrain:terrain,world:source.drySharedWorld,assets:assets)
            source.dry134CameraScope=scope
            return true
        }catch{x43DropSource();throw error}
    }
    fileprivate func withDynamicDry134SceneSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityDry134DynamicScenePacket)throws->T)throws->T? {
        guard acceptsAsterionSource(f),f.dry134DynamicSourceQualified,let source=asterionFrameSource,source.population==nil,let dry=source.dryScene,
              let scope=source.dry134CameraScope,scope.dynamicScene,scope.archiveOwner==ObjectIdentifier(dry.archive),
              let archive=recoveryResources?.archive,archive===dry.archive,source.attempted != f.interval.id else{return nil}
        source.attempted=f.interval.id;acceptingFrame=true;defer{acceptingFrame=false}
        guard asterionSceneCurrent(f)else{return nil}
        let packet=try dry.prepareDynamic(f,scope:scope,mesh:source.terrain,session:session)
        guard asterionSceneCurrent(f),dry.population.current(packet.core.population),dry.population.acceptsLook(packet.core.look),asterionFrameSource===source else{return nil}
        let value=try body(packet)
        return asterionSceneCurrent(f)&&dry.population.current(packet.core.population)&&dry.population.acceptsLook(packet.core.look)&&asterionFrameSource===source ? value:nil
    }
}
extension CityHeliosProductSession {
    func openDynamicDry134SceneSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,assets:CityDry134DynamicAssets)throws->Bool {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return false}
        return try stage.openDynamicDry134SceneSource(run:run,terrain:terrain,obstacles:obstacles,assets:assets)
    }
    func withDynamicDry134SceneSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityDry134DynamicScenePacket)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withDynamicDry134SceneSource(f,body)
    }
}
''')
save('CityPracticeStage.swift',s)
for n in ['CityDry134DynamicSource.swift','StageChecks.swift']:(out/n).write_bytes((D/n).read_bytes())
print('DRY134_DYNAMIC_SOURCE_OVERLAY_READY',len(list(out.glob('*.swift'))))
