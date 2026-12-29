"""X41 additive structural seam in the EXACT plain or populated Stage.
The existing product controller/adapters and their renderer graph are not
replaced. The only expanded factory is private to the new consumer.
"""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
src=Path(sys.argv[1]);out=Path(sys.argv[2])
raw=src.read_bytes();pin=sha256(raw).hexdigest()
plain='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
populated='e6987b3663649f3bb21df53525ebb2a25cf199f184b6d3630aecfcab9e89efa7'
assert pin in (plain,populated),'unreviewed Stage owner source'
s=raw.decode()
def change(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b,1)
change('        let registry:CityTrafficRegistry\n','''        let registry:CityTrafficRegistry
        let npcGround:CityTrafficOnlyTerrain?
        let expandedStart:CitySessionStart?
''')
change('            registry=try CityTrafficRegistry(data:assets.trafficRegistry)','''            registry=try CityTrafficRegistry(data:assets.trafficRegistry)
            npcGround=nil;expandedStart=nil
        }
        init(helios:CityHeliosProductAssets,start:CitySessionStart)throws{
            archive=try CityTileArchive(data:helios.terrain,scope:.qualifiedHeliosX36)
            registry=try CityTrafficRegistry(data:helios.registry)
            npcGround=helios.npcGround;expandedStart=start''')
change('    private let recoveryResources:RecoveryResources?','''    private let recoveryResources:RecoveryResources?
    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?''')
change('    /// Explicit source travel starts are available only in the host gate.', '''    // Private to the candidate consumer in this same generated file.
    // No prefetch/coordinate/Stage escape or fabricated visual receipt.
    fileprivate static func openHeliosPhysicalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,
            start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityPracticeStage{
        try checkResources(a,digest:digest)
        let recovery=try RecoveryResources(helios:physical,start:start)
        let terrain=try CityTerrainPack.decodeForHost(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                    vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader,digest:digest)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            liveMaterialQualification:.sampledChase,recoveryResources:recovery,chaseDigest:digest){
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                    terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    /// Explicit source travel starts are available only in the host gate.''')
# CryptoKit/product factory via actual original app asset and renderer seals.
change('    /// Explicit non-shipping named source reference lane. The original', '''    /// Only the private X41 consumer can request this candidate. This
    /// opens a paused real owner, NOT a qualified draw or input lease.
    fileprivate static func openHeliosPhysicalProduct(_ a:CityStageAssets,physical:CityHeliosProductAssets,
            start:CitySessionStart)throws->CityPracticeStage{
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let recovery=try RecoveryResources(helios:physical,start:start)
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                    vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            liveMaterialQualification:.sampledChase,recoveryResources:recovery,chaseDigest:digest){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    /// Explicit non-shipping named source reference lane. The original''')
change('        let tiles=start == .trafficOncomingPass', '''        if let ground=recovery.npcGround{
            guard recovery.expandedStart==start else{throw CityStageError.unsupportedScope}
            let initial:Int
            switch start{
            case .helios134:initial=134
            case .helios135:initial=135
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            case .helios133:initial=133 // actual fail-closed outer footprint negative
            #endif
            default:throw CityStageError.unsupportedScope
            }
            return try CityVehicleSession(archive:recovery.archive,start:start,tiles:[initial],capacity:4,
                    referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                    trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)
        }
        let tiles=start == .trafficOncomingPass''')
change('        raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()','        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()')
change('''        try session.resume(lease:session.lease)
        clearEpoch()
        let next=CityStageRun(token:UUID());run=next;phase = .running''','''        let next=CityStageRun(token:UUID())
        // Admission scope preparation itself may throw. Do not mark the
        // physical owner resumed unless every new-run dependency is valid.
        let prepared:CityHeliosSessionAdmission<CityStageRun>?
        if let physical=recoveryResources,physical.npcGround != nil {
            prepared=try CityHeliosSessionAdmission(session:session,archive:physical.archive,run:next)
        }else{prepared=nil}
        try session.resume(lease:session.lease)
        clearEpoch()
        heliosAdmission=prepared;run=next;phase = .running''')
change('''                if recoveryResources != nil {
                    let x=session.snapshot.pose.body.x''','''                if let admission=heliosAdmission{
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)
                }else if recoveryResources != nil{
                    guard recoveryResources?.npcGround == nil else{throw CityStageError.invalidTransition}
                    let x=session.snapshot.pose.body.x''')
change('    private func refusal(_ error:Error)->CityStageRefusal {','''    private func refusal(_ error:Error)->CityStageRefusal {
        if let e=error as? CityHeliosAdmissionError,e == .unsupportedFootprint{return .unavailableTile}''')
change('let fresh=try Self.makeSession(archive:archive,start:.orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)',
       'let fresh=try Self.makeSession(archive:archive,start:recoveryResources?.expandedStart ?? .orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)')
# The source graph actually used by X35 has advanced extensions. Explicit
# expanded authority exclusion *before* any independent visual allocation.
if pin==populated:
    change('guard !acceptingFrame,phase == .running,let recovery=recoveryResources,\n              run != nil,!session.paused','guard !acceptingFrame,phase == .running,let recovery=recoveryResources,recovery.npcGround==nil,\n              run != nil,!session.paused')
    change('guard phase == .running,run != nil,!session.paused,recoveryResources != nil,','guard phase == .running,run != nil,!session.paused,recoveryResources != nil,recoveryResources?.npcGround==nil,')
    change('guard live(request),recoveryResources != nil,vehiclePose==nil,!x33ViewBlocked,x33ViewOwners==nil,','guard live(request),recoveryResources != nil,recoveryResources?.npcGround==nil,vehiclePose==nil,!x33ViewBlocked,x33ViewOwners==nil,')
    # The installer has an independent entry before its camera factory.
    # Preserve all old renderer transactions, refuse expanded scope before
    # constructing either the populated draw owner or any upload.
    marker='    func installAdvancedQualificationMetal(run request:CityStageRun,resources:CityComposedVisualResources,obstacles:Data,'
    assert s.count(marker)==1
    pos=s.index(marker)
    tail=s[pos:];guard=tail.index('        guard ')
    # exact inspected owner source pin guarantees insertion into function body
    pos+=guard
    s=s[:pos]+'        guard recoveryResources?.npcGround==nil else{return nil}\n'+s[pos:]
s+='\n'+(q/'ProductSession.swift.txt').read_text()
assert 'prefetchHeliosForHost' not in s and 'openExpandedHeliosForHost' not in s
with out.open('x') as f:f.write(s)
print('X41 stage source proposal',pin,sha256(out.read_bytes()).hexdigest())
