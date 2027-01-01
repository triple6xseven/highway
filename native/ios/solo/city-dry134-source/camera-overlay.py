from pathlib import Path
import hashlib,sys,json
D=Path(__file__).parent
G=Path(sys.argv[1])
files={p.name:hashlib.sha256(p.read_bytes()).hexdigest()for p in G.iterdir()};assert len(files)==347 and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
O=D/'overlay'; O.mkdir(exist_ok=True)
def change(src,old,new):
 assert src.count(old)==1,(old,src.count(old))
 return src.replace(old,new)
# Source-only capability. Fileprivate initializer and Stage-held archive identity, not coordinate whitelist grant.
s=(G/'CityPracticeStage.swift').read_text()
s=change(s,'struct CityAsterionSourceFrame {','''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Host qualification only. No raw owner list or material can mint this
/// scope. The actual Stage has already authenticated both physical sources.
struct CityDry134SourceScope {
    fileprivate let archiveOwner:ObjectIdentifier
    fileprivate init(archive:CityTileArchive)throws {
        guard archive.scope == .qualifiedAsterionObservedSouthX50,archive.scope.extraEnabled,
              archive.matchedCollisionReceipt != nil,archive.archiveHeightBytes==0,
              archive.tileIDs==CityExpandedScopeSeal.observed134.ids,
              archive.staticCount==446,archive.streetCount==4490
        else{throw CityHeliosRenderFailureX43.scope}
        archiveOwner=ObjectIdentifier(archive)
    }
    func owner(_ readout:CityStageReadout)throws->Int {
        let s=readout.snapshot,b=s.pose.body,ids=readout.physicsTileIDs
        guard readout.phase == .running,readout.physicsQualification == .qualifiedLocalRecovery,
              b.x.isFinite,b.z.isFinite,(-1080..<1080).contains(b.x),(-1080..<1080).contains(b.z),
              let id=try? CityTileGrid.owner(b.x,b.z),ids.contains(id),
              (1...4).contains(ids.count),Set(ids).count==ids.count,
              readout.physicsHeightBytes==ids.count*CityTileGrid.tileBytes,
              ids.allSatisfy(CityExpandedScopeSeal.observed134.ids.contains),
              s.ticks<=6889,(CityTileGrid.asterionSceneIDs.contains(id) || [223,241].contains(id)),
              s.trafficHistory != nil,s.recoveryWarp != nil else{throw CityHeliosRenderFailureX43.scope}
        return id
    }
}
#endif

struct CityAsterionSourceFrame {''')
s=change(s,'    var productionAvailable:Bool{false}\n}\nextension CityPracticeStage {\n    @MainActor private final class AsterionFrameSource', '''    var productionAvailable:Bool{false}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    fileprivate var dry134CameraScope:CityDry134SourceScope?=nil
    var dry134CameraSourceQualified:Bool {
        guard let scope=dry134CameraScope,population==nil else{return false}
        return (try? scope.owner(sourceReadout))==palette.owner
    }
    #endif
}
extension CityPracticeStage {
    @MainActor private final class AsterionFrameSource''')
s=change(s,'        private var air=CityBiomeAir()','''        private var air=CityBiomeAir()
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        fileprivate var dry134CameraScope:CityDry134SourceScope?
        #endif''')
s=change(s,'            let palette=try CityAsterionSourcePalette.sample(snapshot:s)','''            let palette:CityAsterionSourcePalette.Value
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            if let source=dry134CameraScope {
                palette=try CityAsterionSourcePalette.dry134(readout:i.readout,scope:source)
            }else{palette=try CityAsterionSourcePalette.sample(snapshot:s)}
            #else
            palette=try CityAsterionSourcePalette.sample(snapshot:s)
            #endif''')
s=change(s,'                return .init(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)', '''                var f=CityAsterionSourceFrame(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)
                #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
                f.dry134CameraScope=dry134CameraScope
                #endif
                return f''')
s=change(s,'        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{', '''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        func dryCameraEvidence(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws->CityDryCameraEvidence{
            guard dry134CameraScope != nil,population==nil else{throw CityHeliosRenderFailureX43.scope}
            let c=try sample(i,width:width,height:height)
            guard c.palette.words.count==16,c.palette.words[13]==0,
                  let e=try camera.withAccepted(c.frame,{actual in
                CityDryCameraEvidence(tick:i.readout.snapshot.ticks,owner:c.palette.owner,
                    x:i.readout.snapshot.pose.body.x,z:i.readout.snapshot.pose.body.z,
                    eye:[actual.view.eye.x,actual.view.eye.y,actual.view.eye.z],planes:actual.view.planes,
                    clip:actual.view.glClip.map{[$0.x,$0.y,$0.z,$0.w]},palette:c.palette.words,
                    air:c.particles != nil,width:width,height:height,sourceOnly:true)
            })else{throw CityHeliosRenderFailureX43.stale}
            commit(c);receipt=nil;observedFrames+=1
            return e
        }
        #endif
        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{''')
s=change(s,'extension CityHeliosProductSession {\n    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{', '''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
struct CityDryCameraEvidence:Codable {
    let tick,owner:Int
    let x,z:Double
    let eye:[Double],planes,clip:[[Double]],palette:[Float]
    let air:Bool,width,height:Int,sourceOnly:Bool
}
extension CityPracticeStage {
    fileprivate func dryCameraEvidence(run request:CityStageRun,width:Int,height:Int)throws->CityDryCameraEvidence? {
        guard live(request),let source=asterionFrameSource,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout,
              let scope=source.dry134CameraScope,let archive=recoveryResources?.archive,
              scope.archiveOwner==ObjectIdentifier(archive),source.population==nil else{return nil}
        heliosX43Interval=nil;acceptingFrame=true;defer{acceptingFrame=false}
        do{let e=try source.dryCameraEvidence(i,width:width,height:height)
            guard e.tick==readout.snapshot.ticks,asterionFrameSource===source,
                  i.epoch==epoch,source.receipt==nil else{throw CityHeliosRenderFailureX43.stale}
            return e
        }catch{x43DropSource();throw error}
    }
}
extension CityHeliosProductSession {
    func dryCameraEvidence(run:CityStageRun,width:Int,height:Int)throws->CityDryCameraEvidence? {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return nil}
        return try stage.dryCameraEvidence(run:run,width:width,height:height)
    }
}
#endif
extension CityHeliosProductSession {
    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{''')
# Never allow a source qualified for reef to enter a product renderer.
s=change(s,'        if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}','''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let reef=receipt.dry134CameraScope {
            guard receipt.dry134CameraSourceQualified,let admitted=source.dry134CameraScope,
                  reef.archiveOwner==admitted.archiveOwner,
                  let archive=recoveryResources?.archive,reef.archiveOwner==ObjectIdentifier(archive)
            else{return false}
        }
        #endif
        if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}''')
s=change(s,'extension CityHeliosProductSession {\n    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{','''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityPracticeStage {
    fileprivate func openDry134CameraSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard live(run),let archive=recoveryResources?.archive else{return false}
        let scope=try CityDry134SourceScope(archive:archive)
        guard try openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:nil),
              let source=asterionFrameSource,source.population==nil else{return false}
        source.dry134CameraScope=scope
        return true
    }
    fileprivate func dry134CameraPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard live(run),let source=asterionFrameSource,let scope=source.dry134CameraScope,
              let i=heliosX43Interval,i.run==run,i.stageID==stageID,i.epoch==epoch,
              i.readout==readout,let archive=recoveryResources?.archive,
              scope.archiveOwner==ObjectIdentifier(archive) else{return nil}
        return try CityAsterionSourcePalette.dry134(readout:i.readout,scope:scope)
    }
    fileprivate func withDry134CameraSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard f.dry134CameraSourceQualified,acceptsAsterionSource(f),
              asterionFrameSource?.population==nil else{return nil}
        let result=try body(f)
        return acceptsAsterionSource(f) ? result:nil
    }
}
extension CityHeliosProductSession {
    func openDry134CameraSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return false}
        return try stage.openDry134CameraSource(run:run,terrain:terrain,obstacles:obstacles)
    }
    func dry134CameraPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return nil}
        return try stage.dry134CameraPaletteForHost(run:run)
    }
    func withDry134CameraSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withDry134CameraSource(f,body)
    }
}
#endif
extension CityHeliosProductSession {
    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{''')
host=D/'StageHostExtension.swift.txt';assert hashlib.sha256(host.read_bytes()).hexdigest()=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'
s+='\n'+host.read_text()
(O/'CityPracticeStage.swift').write_text(s)
# Preserve old coordinate-only gates. New entry only current actual readout and archive-typed scope.
s=(G/'CityAsterionSourcePalette.swift').read_text()
s=change(s,'        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)','''        return try evaluate(x:x,z:z,owner:id)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    static func dry134(readout:CityStageReadout,scope:CityDry134SourceScope)throws->Value {
        let id=try scope.owner(readout),b=readout.snapshot.pose.body
        return try evaluate(x:b.x,z:b.z,owner:id)
    }
    #endif
    private static func evaluate(x:Double,z:Double,owner id:Int)throws->Value {
        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)''')
(O/'CityAsterionSourcePalette.swift').write_text(s)
