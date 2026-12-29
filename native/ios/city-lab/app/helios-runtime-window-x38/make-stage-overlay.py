"""Disposable host stage only; no mutable input or arbitrary pose endpoint."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
city=q.parent.parent
out=Path(sys.argv[1])
raw=(city/'stage/CityPracticeStage.swift').read_bytes()
assert sha256(raw).hexdigest()=='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
s=raw.decode()
def change(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
change('        let registry:CityTrafficRegistry\n','        let registry:CityTrafficRegistry\n        let npcGround:CityTrafficOnlyTerrain?\n')
change('            registry=try CityTrafficRegistry(data:assets.trafficRegistry)','''            registry=try CityTrafficRegistry(data:assets.trafficRegistry)
            npcGround=nil
        }
        init(helios:Data,registry:Data,ground:CityTrafficOnlyTerrain)throws{
            archive=try CityTileArchive(data:helios,scope:.qualifiedHeliosX36)
            self.registry=try CityTrafficRegistry(data:registry)
            npcGround=ground''')
change('    private let recoveryResources:RecoveryResources?','''    private let recoveryResources:RecoveryResources?
    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?''')
change('    /// Explicit source travel starts are available only in the host gate.', '''    static func openExpandedHeliosForHost(_ a:CityStageAssets,helios:Data,registry:Data,ground:CityTrafficOnlyTerrain,
                             start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping (Data)throws->String)throws->CityPracticeStage {
        try checkResources(a,digest:digest)
        let physical=try RecoveryResources(helios:helios,registry:registry,ground:ground)
        let terrain=try CityTerrainPack.decodeForHost(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                                     vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader,digest:digest)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
                         liveMaterialQualification:.sampledChase,recoveryResources:physical,chaseDigest:digest){
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                                               terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    /// Test-only actual admission cut, no coordinate, window or input API.
    /// No tick; demonstrates Recover window revision alone revokes authority.
    func prefetchHeliosForHost(run request:CityStageRun)throws{
        guard live(request),let admission=heliosAdmission else{throw CityStageError.invalidTransition}
        _=try admission.admit(request:request,liveRun:run,lease:session.lease)
    }
    func acceptsHeliosRecoveryForHost(_ receipt:CityStageRecoveryReceipt,run request:CityStageRun)->Bool{
        live(request) && request==receipt.run && receipt.epoch==epoch && receipt.stageID==stageID &&
            session.acceptsRecovery(receipt.source,lease:session.lease)
    }
    /// Explicit source travel starts are available only in the host gate.''')
change('        let tiles=start == .trafficOncomingPass', '''        if let ground=recovery.npcGround{
            // The prior replay's exact named starts only. Same owner.
            let initial:Int
            switch start{
            case .helios133:initial=133
            case .helios134:initial=134
            case .helios135:initial=135
            case .helios136:initial=136
            case .helios151:initial=151
            case .helios154:initial=154
            case .helios190:initial=190
            default:throw CityStageError.unsupportedScope
            }
            return try CityVehicleSession(archive:recovery.archive,start:start,tiles:[initial],capacity:4,
                referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)
        }
        let tiles=start == .trafficOncomingPass''')
change('        raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()','        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()')
change('        let next=CityStageRun(token:UUID());run=next;phase = .running','''        let next=CityStageRun(token:UUID())
        if let physical=recoveryResources,physical.npcGround != nil {
            heliosAdmission=try CityHeliosSessionAdmission(session:session,archive:physical.archive,run:next)
        }
        run=next;phase = .running''')
change('                if recoveryResources != nil {\n                    let x=session.snapshot.pose.body.x','''                if let admission=heliosAdmission {
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)
                }else if recoveryResources != nil {
                    // Must not fall back to old two-window scheduling for
                    // a new scope even if a binding was unexpectedly lost.
                    guard recoveryResources?.npcGround == nil else{throw CityStageError.invalidTransition}
                    let x=session.snapshot.pose.body.x''')
# Explicit expanded refusal, not accidental generic invalid-state.
change('    private func refusal(_ error:Error)->CityStageRefusal {','''    private func refusal(_ error:Error)->CityStageRefusal {
        if let e=error as? CityHeliosAdmissionError,e == .unsupportedFootprint{return .unavailableTile}''')
(out/'CityPracticeStage.swift').write_text(s)
# Preserve entire existing comparison implementation and tolerances.
raw=(city/'world/vehicle-session/tests/CityVehicleSessionChecks.swift').read_bytes()
assert sha256(raw).hexdigest()=='f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84'
prefix=raw.decode().split('@main struct CityVehicleSessionChecks')[0]
(out/'RuntimeChecks.swift').write_text(prefix+(q/'RuntimeMain.swift.txt').read_text())
