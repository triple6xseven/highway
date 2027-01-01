from pathlib import Path
import hashlib,sys
D=Path(__file__).parent
G=Path(sys.argv[1])
O=D/'overlay'
def change(src,old,new):
 assert src.count(old)==1,(old,src.count(old))
 return src.replace(old,new)
# Source-only capability. Fileprivate initializer and Stage-held archive identity, not coordinate whitelist grant.
s=(G/'CityPracticeStage.swift').read_text()
s=change(s,'struct CityAsterionSourceFrame {','''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Host qualification only. No raw owner list or material can mint this
/// scope. The actual Stage has already authenticated both physical sources.
struct CityObserved91ReefSourceScope {
    fileprivate let archiveOwner:ObjectIdentifier
    fileprivate init(archive:CityTileArchive)throws {
        guard archive.scope == .qualifiedAsterionObserved91X49,archive.scope.extraEnabled,
              archive.matchedCollisionReceipt != nil,archive.archiveHeightBytes==0,
              archive.tileIDs==CityExpandedScopeSeal.observed91.ids,
              archive.staticCount==350,archive.streetCount==3275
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
              ids.allSatisfy(CityExpandedScopeSeal.observed91.ids.contains),
              s.trafficHistory != nil,s.recoveryWarp != nil else{throw CityHeliosRenderFailureX43.scope}
        return id
    }
}
#endif

struct CityAsterionSourceFrame {''')
s=change(s,'    var productionAvailable:Bool{false}\n}\nextension CityPracticeStage {\n    @MainActor private final class AsterionFrameSource', '''    var productionAvailable:Bool{false}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    fileprivate var observed91ReefScope:CityObserved91ReefSourceScope?=nil
    var observed91ReefSourceQualified:Bool {
        guard let scope=observed91ReefScope,population==nil else{return false}
        return (try? scope.owner(sourceReadout))==palette.owner
    }
    #endif
}
extension CityPracticeStage {
    @MainActor private final class AsterionFrameSource''')
s=change(s,'        private var air=CityBiomeAir()','''        private var air=CityBiomeAir()
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        fileprivate var observed91ReefScope:CityObserved91ReefSourceScope?
        #endif''')
s=change(s,'            let palette=try CityAsterionSourcePalette.sample(snapshot:s)','''            let palette:CityAsterionSourcePalette.Value
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            if let source=observed91ReefScope {
                palette=try CityAsterionSourcePalette.observed91(readout:i.readout,scope:source)
            }else{palette=try CityAsterionSourcePalette.sample(snapshot:s)}
            #else
            palette=try CityAsterionSourcePalette.sample(snapshot:s)
            #endif''')
s=change(s,'                return .init(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)', '''                var f=CityAsterionSourceFrame(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)
                #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
                f.observed91ReefScope=observed91ReefScope
                #endif
                return f''')
# Never allow a source qualified for reef to enter a product renderer.
s=change(s,'        if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}','''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let reef=receipt.observed91ReefScope {
            guard receipt.observed91ReefSourceQualified,let admitted=source.observed91ReefScope,
                  reef.archiveOwner==admitted.archiveOwner,
                  let archive=recoveryResources?.archive,reef.archiveOwner==ObjectIdentifier(archive)
            else{return false}
        }
        #endif
        if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}''')
s=change(s,'extension CityHeliosProductSession {\n    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{','''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityPracticeStage {
    fileprivate func openObserved91ReefSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard live(run),let archive=recoveryResources?.archive else{return false}
        let scope=try CityObserved91ReefSourceScope(archive:archive)
        guard try openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:nil),
              let source=asterionFrameSource,source.population==nil else{return false}
        source.observed91ReefScope=scope
        return true
    }
    fileprivate func observed91ReefPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard live(run),let source=asterionFrameSource,let scope=source.observed91ReefScope,
              let i=heliosX43Interval,i.run==run,i.stageID==stageID,i.epoch==epoch,
              i.readout==readout,let archive=recoveryResources?.archive,
              scope.archiveOwner==ObjectIdentifier(archive) else{return nil}
        return try CityAsterionSourcePalette.observed91(readout:i.readout,scope:scope)
    }
    fileprivate func withObserved91ReefSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard f.observed91ReefSourceQualified,acceptsAsterionSource(f),
              asterionFrameSource?.population==nil else{return nil}
        let result=try body(f)
        return acceptsAsterionSource(f) ? result:nil
    }
}
extension CityHeliosProductSession {
    func openObserved91ReefSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return false}
        return try stage.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles)
    }
    func observed91ReefPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return nil}
        return try stage.observed91ReefPaletteForHost(run:run)
    }
    func withObserved91ReefSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withObserved91ReefSource(f,body)
    }
}
#endif
extension CityHeliosProductSession {
    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{''')
s+='\n'+Path('/tmp/hwy-city-observed91/StageHostExtension.swift.txt').read_text()
(O/'CityPracticeStage.swift').write_text(s)
# Preserve old coordinate-only gates. New entry only current actual readout and archive-typed scope.
s=(G/'CityAsterionSourcePalette.swift').read_text()
s=change(s,'        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)','''        return try evaluate(x:x,z:z,owner:id)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    static func observed91(readout:CityStageReadout,scope:CityObserved91ReefSourceScope)throws->Value {
        let id=try scope.owner(readout),b=readout.snapshot.pose.body
        return try evaluate(x:b.x,z:b.z,owner:id)
    }
    #endif
    private static func evaluate(x:Double,z:Double,owner id:Int)throws->Value {
        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)''')
(O/'CityAsterionSourcePalette.swift').write_text(s)
s=(G/'CityStockTerrainContract.swift').read_text()
# Share entire same ABI validation; pass the host-only narrow source provenance flag and exact admitted max range.
s=change(s,'    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {\n        let w=f.materialWords', '''    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {
        try asterionMaterial(f,observed91Source:false)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Source-only material receipt. Must be used inside the current actual
    /// Stage's withObserved91ReefSource; never accepted by the compositor.
    static func observed91ReefSourceCandidate(_ f:CityAsterionSourceFrame)throws->Self {
        guard f.observed91ReefSourceQualified,!f.productionAvailable else{throw CityStockTerrainError.unsupported}
        return try asterionMaterial(f,observed91Source:true)
    }
    #endif
    private static func asterionMaterial(_ f:CityAsterionSourceFrame,observed91Source:Bool)throws->Self {
        #if !(HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE)
        guard !observed91Source else{throw CityStockTerrainError.unsupported}
        #endif
        let w=f.materialWords''')
s=change(s,'        let t=c.terrainInput,b=source.snapshot.pose.body','        let t=c.terrainInput,b=source.snapshot.pose.body\n        let sourceOwner=try CityTileGrid.owner(b.x,b.z)')
s=change(s,'              CityTileGrid.asterionSceneIDs.contains(try CityTileGrid.owner(b.x,b.z)),','''              observed91Source || CityTileGrid.asterionSceneIDs.contains(sourceOwner),
              f.palette.owner == sourceOwner,''')
s=change(s,'w[12].z==p[12],w[12].w==p[13],p[13]==0,w[13]', 'w[12].z==p[12],w[12].w==p[13],(observed91Source ? ((0...1).contains(p[13]) && p[12]>=p[13]):p[13]==0),w[13]')
s=change(s,'        return try .init(w.map{[$0.x,$0.y,$0.z,$0.w]},maximumSubmerged:1,requiresClear:true)\n    }\n    private init(_ values:[[Float]],maximumSubmerged:Float,requiresClear:Bool)throws {','''        return try .init(w.map{[$0.x,$0.y,$0.z,$0.w]},maximumSubmerged:1,requiresClear:true,maximumAbyss:observed91Source ? 1:0)
    }
    private init(_ values:[[Float]],maximumSubmerged:Float,requiresClear:Bool,maximumAbyss:Float=0)throws {''')
s=change(s,'(0...maximumSubmerged).contains(w[12].z),w[12].w==0,','(0...maximumSubmerged).contains(w[12].z),(0...maximumAbyss).contains(w[12].w),w[12].z>=w[12].w,')
(O/'CityStockTerrainContract.swift').write_text(s)
for n in ('CityPracticeStage.swift','CityAsterionSourcePalette.swift','CityStockTerrainContract.swift'):
 print(n,hashlib.sha256((G/n).read_bytes()).hexdigest(),hashlib.sha256((O/n).read_bytes()).hexdigest())
