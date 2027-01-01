#!/usr/bin/env python3
"""Disposable Apple source-only scene adapter. Existing compositor/owners reused."""
from pathlib import Path
import hashlib,json,sys
D=Path(__file__).parent;graph,dynamic,manifest,repo,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
assert sha(manifest.read_bytes())=='cd8db424a7c061c9711fc4aed6a468c94de45c5aede03d9c5d24e138e4374bed'
for row in manifest.read_text().splitlines():
 h,n=row.split();assert sha((dynamic/n).read_bytes())==h,n
FLAG='canImport(Metal) && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION && HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION'
def gated(s):return '\n#if '+FLAG+'\n'+s+'\n#endif\n'
def change(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def save(n,s):(out/n).write_text(s)
# Only this genuine private Stage wrapper may adapt its current actual source
# packet to the existing offscreen compositor. No fake product/display grant.
s=(dynamic/'CityPracticeStage.swift').read_text()
s=change(s,'    func retire(){traffic.retire();parked?.retire()}',gated('''    func dry134OffscreenCoreResources()throws->(CityAdvancedPalmCatalogue,CityParkedTrafficArchive) {
        guard let source=assets.parked else{throw CityHeliosRenderFailureX43.scope};return (assets.palms,source)
    }''')+'    func retire(){traffic.retire();parked?.retire()}')
s+=gated('''
extension CityPracticeStage {
    fileprivate func dry134OffscreenCoreResources(run request:CityStageRun)throws->(CityAdvancedPalmCatalogue,CityParkedTrafficArchive) {
        guard live(request),let source=asterionFrameSource,source.run==request,source.population==nil,let dry=source.dryScene,
              let scope=source.dry134CameraScope,scope.dynamicScene,let archive=recoveryResources?.archive,archive===dry.archive else{throw CityHeliosRenderFailureX43.scope}
        return try dry.population.dry134OffscreenCoreResources()
    }
    fileprivate func withDry134AppleOffscreen<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionScenePacket,CityDry134DynamicScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard acceptsAsterionSource(f),f.dry134DynamicSourceQualified,let source=asterionFrameSource,source.population==nil,let dry=source.dryScene,
              let scope=source.dry134CameraScope,scope.dynamicScene,scope.archiveOwner==ObjectIdentifier(dry.archive),
              let archive=recoveryResources?.archive,archive===dry.archive,source.attempted != f.interval.id else{return nil}
        source.attempted=f.interval.id;acceptingFrame=true;defer{acceptingFrame=false}
        guard asterionSceneCurrent(f)else{return nil}
        let packet=try dry.prepareDynamic(f,scope:scope,mesh:source.terrain,session:session),core=packet.core
        @MainActor func current()->Bool {
            acceptingFrame&&asterionFrameSource===source&&source.attempted==f.interval.id&&asterionSceneCurrent(f)&&dry.population.current(core.population)&&dry.population.acceptsLook(core.look)
        }
        guard current()else{return nil}
        // Renderer-only derivative contains the ACTUAL prepared current
        // population and appearance from the same existing source owner.
        // Never published as a Stage source receipt: actual Stage rejects
        // it because the live camera-only receipt has no ordinary pop owner.
        let derived=CityAsterionSourceFrame(owner:f.owner,interval:f.interval,camera:f.camera,palette:f.palette,
            population:core.population,biomeAir:f.biomeAir,look:core.look,materialWords:f.materialWords,terrain:f.terrain)
        guard derived.dry134CameraScope==nil,!asterionSceneCurrent(derived)else{throw CityHeliosRenderFailureX43.scope}
        let scene=try CityAsterionScenePacket(dry134Offscreen:derived,core:packet)
        let value=try dry.population.withTraffic(core.population.traffic){authority,r in
            try body(scene,packet,authority,r,current)
        }
        return current() ? value:nil
    }
}
extension CityHeliosProductSession {
    /// Real Apple CryptoKit/native physical factory, but private offscreen
    /// test domain only. Product still selects 48; no drawable or first
    /// presentation permit, no release authorization.
    static func qualifyDry134ForAppleOffscreen(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain)throws->CityHeliosProductSession {
        guard CityExpandedWorldDomain.product == .extended48,domain == .observed134,domain.available,physical.scope==domain.scope,
              physical.heightRoot != nil else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func dry134OffscreenCoreResources(run request:CityStageRun)throws->(CityAdvancedPalmCatalogue,CityParkedTrafficArchive) {
        guard gate == .physicalQualificationOnly,activeRun==request,!presentationAvailable else{throw Failure.staleRun}
        return try stage.dry134OffscreenCoreResources(run:request)
    }
    func withDry134AppleOffscreen<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionScenePacket,CityDry134DynamicScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withDry134AppleOffscreen(f,body)
    }
}
''');save('CityPracticeStage.swift',s)
# Typed numeric adapter, not an ordinary owner allowlist. Derived source
# cannot pass the original Stage gate. Existing static/faded facade ordering
# remains the same precise sort expression as the standard scene constructor.
s=(graph/'CityAsterionScenePacket.swift').read_text();s+=gated('''
extension CityAsterionScenePacket {
    init(dry134Offscreen f:CityAsterionSourceFrame,core dry:CityDry134DynamicScenePacket)throws {
        let p=dry.core,c=f.camera
        guard let pop=f.population,let look=f.look,!p.productionAvailable,!p.canEncode,!p.canPresent,!dry.proof.productionAvailable,
              p.sourceID==f.sourceID,p.cameraID==c.id,p.tick==f.tick,p.owner==f.palette.owner,p.material.vectors==f.materialWords,
              pop.traffic.stamp.ticks==f.tick,pop.facades.rows==p.population.facades.rows,pop.parked?.stamp==p.population.parked?.stamp,
              look.generation==p.look.generation,c.pose.pose.snapshot==f.sourceReadout.snapshot else{throw CityHeliosRenderFailureX43.scope}
        source=f;input=c.terrainInput;material=p.material;clip=p.clip;terrain=p.terrain
        facadeRows=pop.facades.rows.sorted{a,b in
            if a.inner != b.inner{return a.inner}
            if a.clipZ != b.clipZ{return a.clipZ<b.clipZ}
            return a.mesh.id<b.mesh.id
        }
        street=p.street;skyline=p.skyline
    }
}
''');save('CityAsterionScenePacket.swift',s)
# Tiny existing same-encoder forest insertion. Old ordinary paths remain
# byte-for-byte unchanged in source except the test conditional; no new pass.
s=(graph/'CityAsterionSceneMetal.swift').read_text()
s=change(s,'    private let queue:MTLCommandQueue',gated('''    private final class DryPineAttempt {
        let source:CityDry134DynamicScenePacket
        let command:MTLCommandBuffer
        var receipt:CityDry134PineMetal.Receipt?
        init(source:CityDry134DynamicScenePacket,command:MTLCommandBuffer){self.source=source;self.command=command}
    }
    private var dryPineOwner:CityDry134PineMetal?,dryPineAttempt:DryPineAttempt?
    func installDry134PineForOffscreen(library:MTLLibrary,payload:CityDry134PineMetalPayload)throws {
        guard dryPineOwner==nil,dryPineAttempt==nil else{throw CityDry134PineMetalError.busy}
        dryPineOwner=try .init(device:queue.device,library:library,payload:payload)
    }
    struct DryOffscreenCounts{let scene:Counts,pine:CityDry134PineMetal.Receipt}
    func encodeDry134Offscreen(_ p:CityAsterionScenePacket,dry:CityDry134DynamicScenePacket,authority:CityTrafficFullContextAuthority,run:CityTrafficFullContextAuthority.Run,
          command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws->DryOffscreenCounts {
        guard current(),dryPineAttempt==nil,core != nil else{throw CityDry134PineMetalError.stale}
        guard let owner=dryPineOwner else{throw CityDry134PineMetalError.missingBinding}
        // Strict preflight before existing shared pass opens.
        try owner.validate(dry,scene:p,command:command,color:color,depth:depth,current:current)
        let attempt=DryPineAttempt(source:dry,command:command);dryPineAttempt=attempt;defer{dryPineAttempt=nil}
        let n=try encode(p,authority:authority,run:run,command:command,color:color,depth:depth,current:current)
        guard current(),let receipt=attempt.receipt,receipt.ids==dry.core.pine.rows.map(\\.id),
              receipt.drawCalls==(receipt.ids.isEmpty ? 0:1),n.palms==0 else{throw CityDry134PineMetalError.stale}
        return .init(scene:n,pine:receipt)
    }
''')+'    private let queue:MTLCommandQueue')
s=change(s,'                        let r=try core.palms.encodeAsterion(full,encoder:e,color:color,depth:depth,current:{current()})\n                        return r.drew ? 1:0','''                        let r=try core.palms.encodeAsterion(full,encoder:e,color:color,depth:depth,current:{current()})'''+gated('''                        if let attempt=self.dryPineAttempt {
                            guard r.siteIDs.isEmpty,attempt.command===command,let owner=self.dryPineOwner,attempt.receipt==nil else{throw CityDry134PineMetalError.source}
                            attempt.receipt=try owner.encode(attempt.source,scene:p,command:command,encoder:e,color:color,depth:depth,current:current)
                        }''')+'''                        return r.drew ? 1:0''')
save('CityAsterionSceneMetal.swift',s)
# Same previous macOS-only test loader exception, not product resource edit.
s=(graph/'CityX33PreviewResources.swift').read_text();s=change(s,'#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)\nimport UIKit\n','#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n');save('CityX33PreviewResources.swift',s)
# Additional independent payload and binder, exact frozen prior payload file.
p=repo/'native/ios/solo/city-dry134-scene-dynamic/CityDry134PineMetalPayload.swift';assert sha(p.read_bytes())=='3fa0ade2c5948f1c65bd201a1ecd1490c3938987cb012d60d08535d13fdc6ee2';(out/p.name).write_bytes(p.read_bytes())
(out/'CityDry134PineMetal.swift').write_bytes((D/'CityDry134PineMetal.swift').read_bytes())
print('DRY134_APPLE_OFFSCREEN_OVERLAY_READY',len(list(out.glob('*.swift'))))
