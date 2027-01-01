#!/usr/bin/env python3
"""Private host-only overlay of sealed actual camera and 134 graph. No repo edits."""
from pathlib import Path
import hashlib,json,sys
D=Path(__file__).parent;G,cam,O=map(Path,sys.argv[1:]);O.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
files={p.name:sha(p.read_bytes()) for p in G.iterdir()};assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
def change(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
FLAG='HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION'
def gate(s):return '\n#if '+FLAG+'\n'+s+'\n#endif\n'
def save(n,s):(O/n).write_text(s)
# Retain exact dry camera lane and add separately authenticated source-only
# scene certificate. Camera-only scope is unchanged. No product flag change.
s=(cam/'CityPracticeStage.swift').read_text();assert sha(s.encode())=='defa9189591f0e17e3eb62ceed251475452b6e7e7ab14bc4fce2c6dee374296a'
s=change(s,'    fileprivate init(archive:CityTileArchive)throws {\n        guard archive.scope == .qualifiedAsterionObservedSouthX50', '''    fileprivate init(archive:CityTileArchive)throws {
        guard archive.scope == .qualifiedAsterionObservedSouthX50''')
s=change(s,'    fileprivate var dry134CameraScope:CityDry134SourceScope?=nil\n    var dry134CameraSourceQualified:Bool {','''    fileprivate var dry134CameraScope:CityDry134SourceScope?=nil
    var dry134CameraSourceQualified:Bool {''')
# Actual scene owner is separate, never placed into f.population. No original
# withAsterionScene branch can consume this private camera receipt.
s=change(s,'        fileprivate var dry134CameraScope:CityDry134SourceScope?','''        fileprivate var dry134CameraScope:CityDry134SourceScope?'''+gate('''        fileprivate var dryScene:CityDry134SceneOwner?
        fileprivate let drySharedWorld:CityAdvancedChaseWorld'''))
s=change(s,'            self.run=run;self.pose=pose;self.terrain=terrain;self.population=population','            self.run=run;self.pose=pose;self.terrain=terrain;self.population=population'+gate('            drySharedWorld=world'))
s=change(s,'        func retire(){receipt=nil;population?.retire();try? camera.retire();try? pose.retire()}','''        func retire(){receipt=nil;population?.retire();try? camera.retire();try? pose.retire()
            #if '''+FLAG+'''
            dryScene?.retire();dryScene=nil
            #endif
        }''')
# Strict original wall + material guard evaluated every callback. The
# camera-only legacy guard still limits the sealed evidence route; geometric
# barrier is checked first, not hidden behind tick bounds at 6890.
s=change(s,'            if let source=dry134CameraScope {\n                palette=try CityAsterionSourcePalette.dry134(readout:i.readout,scope:source)','''            if let source=dry134CameraScope {
                #if '''+FLAG+'''
                if dryScene != nil {try CityDry134SceneGate.requirePosition(x:b.x,z:b.z)}
                #endif
                palette=try CityAsterionSourcePalette.dry134(readout:i.readout,scope:source)
                #if '''+FLAG+'''
                if dryScene != nil {try CityDry134SceneGate.requirePalette(palette.words,rawDepth:palette.masks.last)}
                #endif''')
s=change(s,'    func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionPopulationFrame {','''    func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil,qualifiedSourceFacades:CityHeliosFacadeHostPlan?=nil)throws->CityAsterionPopulationFrame {''')
s=change(s,'        let facades=try CityHeliosFacadeHostPlan(pack:assets.facades,input:input,clip:view.glClip,asterion:true)','''        let facades=try qualifiedSourceFacades ?? CityHeliosFacadeHostPlan(pack:assets.facades,input:input,clip:view.glClip,asterion:true)''')
# The private helper builds actual parked and moving source ABI from their
# current authorities, extracts pure immutable words, returns no authority.
s=change(s,'    func current(_ frame:CityAsterionPopulationFrame)->Bool {',gate('''    func drySourceTraffic(_ pop:CityAsterionPopulationFrame,source:CityAsterionSourceFrame,material:CityStockTerrainUniforms,archive:CityTrafficMeshArchive)throws->(CityTrafficMaterialUniforms,[SIMD4<Float>]) {
        guard current(pop),let parked,let parkedRun,let p=pop.parked else{throw CityHeliosRenderFailureX43.stale}
        let c=source.camera,v=c.view,i=c.terrainInput
        let t=try CityTrafficComposedPlan(authority:traffic,run:run,query:pop.traffic.query,frame:pop.traffic,glClipColumns:v.glClip,material:material,width:i.width,height:i.height,archive:archive)
        let a=try CityParkedTrafficPlan(authority:parked,run:parkedRun,frame:p,query:p.query,glClipColumns:v.glClip,material:material,width:i.width,height:i.height)
        guard t.isCurrent(),a.isCurrent(),current(pop)else{throw CityHeliosRenderFailureX43.stale}
        return (t.uniforms,a.vectors)
    }''')+'    func current(_ frame:CityAsterionPopulationFrame)->Bool {')
# All private current scope authority, real asset load after actual archive
# admission: no external fake archive or population fed to Stage.
s+=gate('''
@MainActor private final class CityDry134SceneOwner {
    let archive:CityTileArchive,population:CityAsterionPopulationOwner,facades:CityHeliosFacadeSupplement
    let pine:CityDry134PineSource,ledger:CityDry134CameraLedger,traffic:CityTrafficMeshArchive
    init(scope:CityDry134SourceScope,archive:CityTileArchive,session:CityVehicleSession,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,assets:CityDry134SceneAssets)throws {
        guard scope.archiveOwner==ObjectIdentifier(archive),assets.facades.dry134SourceAvailable else{throw CityHeliosRenderFailureX43.scope}
        let palms=try CityAdvancedPalmCatalogue.load(data:assets.palmBytes,archive:archive)
        let parked=try CityParkedTrafficArchive(data:assets.parkedBytes,registry:registry)
        self.archive=archive;facades=assets.facades;pine=assets.pine;ledger=assets.ledger;traffic=assets.traffic
        let pop=CityAsterionPopulationAssets(facades:assets.facades,skyline:assets.skyline,palms:palms,parked:parked,appearance:assets.appearance,decoration:assets.decoration)
        population=try CityAsterionPopulationOwner(assets:pop,session:session,physicalArchive:archive,registry:registry,terrain:terrain,world:world)
    }
    func retire(){population.retire()}
    func prepare(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope,mesh:CityTerrainVisualResource)throws->CityDry134SceneSourcePacket {
        guard scope.archiveOwner==ObjectIdentifier(archive),f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,
              try scope.owner(f.sourceReadout)==f.palette.owner else{throw CityHeliosRenderFailureX43.scope}
        try ledger.verify(f)
        let c=f.camera,i=c.terrainInput,s=f.sourceReadout.snapshot
        let m=try CityStockTerrainUniforms.dry134SceneCandidate(f,scope:scope)
        let plan=try CityHeliosFacadeHostPlan.dry134(pack:facades,source:f,scope:scope)
        try ledger.verifyFacade(plan,tick:f.tick,owner:f.palette.owner)
        let p=try population.prepare(c,snapshot:s,air:f.biomeAir,qualifiedSourceFacades:plan)
        guard population.current(p),p.parked != nil,p.decoration != nil,
              p.traffic.stamp.ticks==f.tick,p.parked?.stamp.physicalOwner==c.pose.physicalOwner,
              p.parked?.stamp.tick==f.tick else{throw CityHeliosRenderFailureX43.stale}
        let trees=try pine.inspect(x:i.x,z:i.z,planes:i.planes,activeStreetIDs:s.streetHistory.active.map(\\.id),eco:true,reduced:true)
        try ledger.verifyPine(trees,tick:f.tick)
        let (moving,parked)=try population.drySourceTraffic(p,source:f,material:m,archive:traffic)
        return try CityDry134SceneSourcePacket(source:f,material:m,mesh:mesh,population:p,look:population.captureLook(),pine:trees,moving:moving,parked:parked)
    }
}
extension CityPracticeStage {
    fileprivate func openDry134SceneSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,assets:CityDry134SceneAssets)throws->Bool {
        guard live(run),let physical=recoveryResources else{return false}
        let scope=try CityDry134SourceScope(archive:physical.archive)
        guard try openDry134CameraSource(run:run,terrain:terrain,obstacles:obstacles),let source=asterionFrameSource,source.population==nil else{return false}
        do {
            source.dryScene=try CityDry134SceneOwner(scope:scope,archive:physical.archive,session:session,registry:physical.registry,terrain:terrain,world:source.drySharedWorld,assets:assets)
            return true
        }catch{x43DropSource();throw error}
    }
    fileprivate func withDry134SceneSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityDry134SceneSourcePacket)throws->T)throws->T? {
        guard acceptsAsterionSource(f),let source=asterionFrameSource,source.population==nil,let dry=source.dryScene,
              let scope=source.dry134CameraScope,scope.archiveOwner==ObjectIdentifier(dry.archive),
              let archive=recoveryResources?.archive,archive===dry.archive,source.attempted != f.interval.id else{return nil}
        source.attempted=f.interval.id
        acceptingFrame=true;defer{acceptingFrame=false}
        guard asterionSceneCurrent(f)else{return nil}
        let packet=try dry.prepare(f,scope:scope,mesh:source.terrain)
        guard asterionSceneCurrent(f),dry.population.current(packet.population),asterionFrameSource===source else{return nil}
        let value=try body(packet)
        return asterionSceneCurrent(f)&&dry.population.current(packet.population)&&asterionFrameSource===source ? value:nil
    }
}
extension CityHeliosProductSession {
    func openDry134SceneSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,assets:CityDry134SceneAssets)throws->Bool {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return false}
        return try stage.openDry134SceneSource(run:run,terrain:terrain,obstacles:obstacles,assets:assets)
    }
    func withDry134SceneSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityDry134SceneSourcePacket)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withDry134SceneSource(f,body)
    }
}
''')
save('CityPracticeStage.swift',s)
s=(cam/'CityAsterionSourcePalette.swift').read_text();assert sha(s.encode())=='7ccce607a1b6caf67fd278fb503e0af9834fce16f30d10d0a34fa859b04957d0';save('CityAsterionSourcePalette.swift',s)
# Existing exact immutable base/extra/asterion loaders are preserved. Attach
# new authenticated original stream ONLY under source-host flags; same lane
# offset refers to actual combined immutable source buffer, never a fake mesh.
s=(G/'CityHeliosFacadeSupplement.swift').read_text();s+=gate('''
extension CityHeliosFacadeSupplement {
    var dry134SourceAvailable:Bool {asterion?.count==3161388 && residents.compactMap{$0}.count==188}
    private struct DryWire:Decodable {
        let schema,three,geometryBytes:Int
        let kind,sourceRevision,sourceTree,baseManifestSHA256,baseGeometrySHA256,priorSupplementSHA256,previousAsterionSHA256,geometrySHA256:String
        let conservative:[Int],records:[Record]
    }
    static func loadDry134(base:CityBuildingsVisualPack,priorRoot:URL,asterionRoot:URL,dryRoot:URL)throws->Self {
        let old=try loadAsterion(base:base,priorRoot:priorRoot,asterionRoot:asterionRoot)
        let bytes=try read(dryRoot,"DrySouthFacadeReceipt.json",'RECEIPTLENGTH',"d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45")
        let m=try JSONDecoder().decode(DryWire.self,from:bytes)
        guard m.schema==1,m.kind=="city.buildings.dry-south-physical-source-only-candidate",m.three==187,
              m.sourceRevision==CityBuildingsVisualPack.sourceRevision,m.sourceTree==CityBuildingsVisualPack.sourceTree,
              m.baseManifestSHA256==CityBuildingsVisualPack.manifestSHA256,m.baseGeometrySHA256==CityBuildingsVisualPack.geometrySHA256,
              m.priorSupplementSHA256==payloadSHA,m.previousAsterionSHA256=="28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166",
              m.geometryBytes==294400,m.geometrySHA256=="ab36492005d0f6917b109dce59828cc92a2115f28678ef77d7049fba37779918",
              m.records.map(\\.id)==[275,276,277,278,279,280,293,294,295,296,297],let prior=old.asterion,prior.count==2866988 else{throw CityHeliosFacadeError.source}
        let data=try read(dryRoot,"DrySouthFacades.native.bin",m.geometryBytes,m.geometrySHA256)
        var resident=old.residents,offset=0
        for r in m.records{
            guard resident.indices.contains(r.id),resident[r.id]==nil,m.conservative.contains(r.id) else{throw CityHeliosFacadeError.layout}
            let t=base.manifest.rows[r.id]
            guard !t.packed,t.vertices==r.vertices,t.indices==r.indices,t.indexStride==r.indexStride,r.kinds.keys.allSatisfy({Int($0).map(CityBuildingsVisualPack.supportedKind)==true}) else{throw CityHeliosFacadeError.layout}
            let row=MeshRange(id:r.id,lane:.asterion,vertexOffset:r.vertexOffset,indexOffset:r.indexOffset,vertices:r.vertices,indices:r.indices,indexStride:r.indexStride)
            let (entry,end)=try qualify(row,data:data,expectedCursor:offset,vHash:r.vertexSHA256,iHash:r.indexSHA256,pHash:r.originalPositionSHA256,tHash:r.originalTintSHA256,kinds:r.kinds)
            guard entry.runs==[0..<r.indices]else{throw CityHeliosFacadeError.unsupported}
            let shifted=MeshRange(id:r.id,lane:.asterion,vertexOffset:prior.count+r.vertexOffset,indexOffset:prior.count+r.indexOffset,vertices:r.vertices,indices:r.indices,indexStride:r.indexStride)
            resident[r.id]=Resident(range:shifted,runs:entry.runs);offset=end
        }
        guard offset==data.count,resident.compactMap({$0}).count==188,m.conservative.allSatisfy({resident.indices.contains($0)&&resident[$0] != nil}) else{throw CityHeliosFacadeError.layout}
        let result=Self(base:base,extra:old.extra,residents:resident,asterion:prior+data)
        guard result.dry134SourceAvailable else{throw CityHeliosFacadeError.layout};return result
    }
}
'''.replace("'RECEIPTLENGTH'",str((cam.parent/'facade-assets/DrySouthFacadeReceipt.json').stat().st_size)))
save('CityHeliosFacadeSupplement.swift',s)
# Separate source-only constructor and genuine typed source scope. Keep
# existing exact scene owner guard for every ordinary caller.
s=(G/'CityHeliosFacadeHostPlan.swift').read_text()
s=change(s,'    init(pack:CityHeliosFacadeSupplement,input:CityTerrainVisualInput,clip:[SIMD4<Double>],asterion:Bool=false)throws{','''    init(pack:CityHeliosFacadeSupplement,input:CityTerrainVisualInput,clip:[SIMD4<Double>],asterion:Bool=false)throws{try self.init(pack:pack,input:input,clip:clip,asterion:asterion,privateDryOwner:nil)}
    private init(pack:CityHeliosFacadeSupplement,input:CityTerrainVisualInput,clip:[SIMD4<Double>],asterion:Bool,privateDryOwner:Int?)throws{''')
s=change(s,'pack.asterion != nil && CityTileGrid.asterionSceneIDs.contains(owner)','pack.asterion != nil && (CityTileGrid.asterionSceneIDs.contains(owner)||privateDryOwner==owner)')
s+=gate('''
extension CityHeliosFacadeHostPlan {
    static func dry134(pack:CityHeliosFacadeSupplement,source f:CityAsterionSourceFrame,scope:CityDry134SourceScope)throws->Self {
        guard pack.dry134SourceAvailable,f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,
              try scope.owner(f.sourceReadout)==f.palette.owner else{throw CityHeliosFacadeError.view}
        let c=f.camera
        try CityDry134SceneGate.requirePosition(x:c.terrainInput.x,z:c.terrainInput.z)
        return try .init(pack:pack,input:c.terrainInput,clip:c.view.glClip,asterion:true,privateDryOwner:f.palette.owner)
    }
}
''');save('CityHeliosFacadeHostPlan.swift',s)
# A distinct material constructor after typed actual private qualification.
# No new raw material initializer, maximum wet retains ordinary parked limit.
s=(G/'CityStockTerrainContract.swift').read_text()
s=change(s,'    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {','''    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {try asterionCandidate(f,privateDryOwner:nil)}
    private static func asterionCandidate(_ f:CityAsterionSourceFrame,privateDryOwner:Int?)throws->Self {''')
s=change(s,'        let t=c.terrainInput,b=source.snapshot.pose.body','        let t=c.terrainInput,b=source.snapshot.pose.body\n        let ownerID=try CityTileGrid.owner(b.x,b.z)')
s=change(s,'              CityTileGrid.asterionSceneIDs.contains(try CityTileGrid.owner(b.x,b.z)),','              (CityTileGrid.asterionSceneIDs.contains(ownerID) || privateDryOwner == ownerID),')
s+=gate('''
extension CityStockTerrainUniforms {
    static func dry134SceneCandidate(_ f:CityAsterionSourceFrame,scope:CityDry134SourceScope)throws->Self {
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,
              try scope.owner(f.sourceReadout)==f.palette.owner else{throw CityStockTerrainError.unsupported}
        let i=f.camera.terrainInput
        try CityDry134SceneGate.requirePosition(x:i.x,z:i.z);try CityDry134SceneGate.requirePalette(f.palette.words,rawDepth:f.palette.masks.last)
        return try asterionCandidate(f,privateDryOwner:f.palette.owner)
    }
}
''');save('CityStockTerrainContract.swift',s)
# Independent numeric core packets; no drawable or AsterionScenePacket.
s=(G/'CityAdvancedSkyGeometry.swift').read_text();s+=gate('''
extension CityAdvancedSkyPacket {
    static func dry134(_ f:CityAsterionSourceFrame,material:CityStockTerrainUniforms)throws->Self {
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable else{throw CityAdvancedSkyError.invalidSource}
        let v=f.camera.view,m=material.vectors,i=f.camera.terrainInput
        guard m==f.materialWords else{throw CityAdvancedSkyError.invalidSource}
        let sky:[SIMD4<Float>]=[m[0],m[1],m[2],m[3],m[12],.init(m[13].z,0,0,0),m[10],m[11]]
        return try make(view:v.view,projection:v.glProjection,clip:v.glClip,eye:i.eye,width:i.width,height:i.height,sourceSky:sky,maximumWet:CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged)
    }
}
''');save('CityAdvancedSkyGeometry.swift',s)
s=(G/'CityAdvancedPalmPacket.swift').read_text();s+=gate('''
extension CityAdvancedPalmPacket {
    static func dry134(_ f:CityAsterionSourceFrame,selection:CityAdvancedPalmCatalogue.Selection,material:CityStockTerrainUniforms)throws->Self {
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,material.vectors==f.materialWords else{throw CityAdvancedPalmError.invalidSource}
        let v=f.camera.terrainInput,m=material.vectors,c=f.camera.view.glClip
        let clip=c.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
        let parameters=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,
            hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:v.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
        return .init(selection:selection,metalClip:clip,material:parameters,width:v.width,height:v.height)
    }
}
''');save('CityAdvancedPalmPacket.swift',s)
s=(G/'CityVehicleDrawContract.swift').read_text();s+=gate('''
extension CityVehicleDrawPlan {
    static func dry134Stock(_ f:CityAsterionSourceFrame,look:ZxcAppearanceSelectionOwner.Snapshot)throws->Self {
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,
              f.camera.pose.pose.snapshot==f.sourceReadout.snapshot,look.prepared.descriptor.vehicleID==31 else{throw CityVehicleDrawError.invalidResource}
        return try stockFromCamera(f.camera)
    }
}
''');save('CityVehicleDrawContract.swift',s)
for n in ['CityDry134PineSource.swift','CityDry134SceneSource.swift','StageChecks.swift']:(O/n).write_bytes((D/n).read_bytes())
print('DRY134_SCENE_SOURCE_OVERLAY_READY',len(list(O.glob('*.swift'))))
