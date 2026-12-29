"""Disposable precise named-setup candidate. No production source edits."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent;world=q.parent;out=Path(sys.argv[1])
def load(p,pin):
 raw=p.read_bytes();assert sha256(raw).hexdigest()==pin,p;return raw.decode()
def change(s,a,b):
 assert s.count(a)==1,a;return s.replace(a,b,1)
def emit(name,s):
 p=out/name;p.write_text(s);print('X44_MECHANICAL_OVERLAY',name,sha256(p.read_bytes()).hexdigest())
# Actual stock control sequence, change only its admitted profile inputs.
s=load(world/'vehicle-controls/CityVehicleControls.swift','f83da0cbed0bb36f0b16f26288a31c69f03f674d77690f277a2733e14f2179cd')
s=change(s,'    private let rack=PassAssistData.profiles[31]\n    private let setup=StockPassData.profiles[31]','''    private let rack:PassAssistProfile
    private let setup:StockPassProfile
    var mechanicalRackWordsX44:[UInt64]{CityMechanicalProjectionX44.rackWords(rack)}
    var mechanicalDriveWordsX44:[UInt64]{CityMechanicalProjectionX44.driveWords(setup)}''')
s=change(s,'referenceTrig:PassReferenceTrig = .platform)throws{','''referenceTrig:PassReferenceTrig = .platform,mechanical:CityMechanicalQualifiedX44?=nil)throws{
        guard mechanical==nil || referenceTrig == .node24LinuxX64 else{throw CityControlsError.unsupportedScope}
        rack=mechanical?.rack ?? PassAssistData.profiles[31];setup=mechanical?.drive ?? StockPassData.profiles[31]''')
emit('CityVehicleControls.swift',s)
# Actual X37 relaxation owner. No change to force ordering. Source named
# stiffness also governs the exact exp decay of landing impulse memory.
s=load(out/'CityVehicleTyres.swift','39baa34de462226bd70930e6c158cc42b23d09c28219efc42c49315f9438ab66')
s=change(s,'''    private let setup=StockPassTireData.profiles[31]
    private let springs=PassSuspensionData.profiles[31]
    private let inertia=PassSessionData.profiles[31].inertia''','''    private let setup:StockPassTireProfile
    private let springs:PassSuspensionProfile
    private let inertia,rackLock,landingGain:Double
    var mechanicalTyreWordsX44:[UInt64]{CityMechanicalProjectionX44.tyreWords(setup)}
    var mechanicalSpringWordsX44:[UInt64]{CityMechanicalProjectionX44.springWords(springs)}
    var mechanicalInertiaWordX44:UInt64{inertia.bitPattern}''')
s=change(s,'referenceTrig:PassReferenceTrig = .platform)throws{','''referenceTrig:PassReferenceTrig = .platform,mechanical:CityMechanicalQualifiedX44?=nil)throws{
        guard mechanical==nil || referenceTrig == .node24LinuxX64 else{throw CityTyreError.unsupportedScope}
        setup=mechanical?.tyres ?? StockPassTireData.profiles[31];springs=mechanical?.springs ?? PassSuspensionData.profiles[31]
        inertia=mechanical?.inertia ?? PassSessionData.profiles[31].inertia;rackLock=mechanical?.rack.lock ?? PassAssistData.profiles[31].lock
        if referenceTrig == .node24LinuxX64{
            landingGain=springs.stiffness==PassSuspensionData.profiles[31].stiffness ? Double(bitPattern:0x3fed54cb029c9ff4):Node24RelaxationExp.evaluate(-Self.dt*springs.stiffness)
        }else{landingGain=exp(-Self.dt*springs.stiffness)}
        guard landingGain.isFinite,(0...1).contains(landingGain)else{throw CityTyreError.unsupportedScope}''')
s=change(s,'-PassAssistData.profiles[31].lock...PassAssistData.profiles[31].lock','-rackLock...rackLock')
s=change(s,'trig == .node24LinuxX64 ? Double(bitPattern:0x3fed54cb029c9ff4):exp(-dt*s.stiffness)','landingGain')
emit('CityVehicleTyres.swift',s)
# Same stock geometry/mass/drag are PROVEN invariant by the descriptor;
# pass the actual shared projection anyway rather than independent lookup.
s=load(world/'vehicle-motion/CityVehicleMotion.swift','48918999efe25ee51dc01d74ecece45582ab1573e7b32b70e0e7454652e6a83f')
s=change(s,'    private let setup=PassMotionData.profiles[31]','''    private let setup:PassMotionProfile
    var mechanicalMotionWordsX44:[UInt64]{CityMechanicalProjectionX44.motionWords(setup)}''')
s=change(s,'referenceTrig:PassReferenceTrig = .platform)throws{','''referenceTrig:PassReferenceTrig = .platform,mechanical:CityMechanicalQualifiedX44?=nil)throws{
        guard mechanical==nil || referenceTrig == .node24LinuxX64 else{throw CityMotionError.unsupportedScope}
        setup=mechanical?.motion ?? PassMotionData.profiles[31]''')
emit('CityVehicleMotion.swift',s)
# New owner construction only. Exact same Stage and support/contact owners.
s=load(out/'CityVehicleSession.swift','09ab480fd591471969c997eed1c25b3d76fb68b67711e3cb7008d4aea13048db')
s=change(s,'    private let trafficGround:CityTrafficOnlyTerrain?','''    private let trafficGround:CityTrafficOnlyTerrain?
    private let mechanicalX44:CityMechanicalQualifiedX44?''')
s=change(s,'trafficGround:CityTrafficOnlyTerrain?=nil)throws{','''trafficGround:CityTrafficOnlyTerrain?=nil,mechanical:CityMechanicalQualifiedX44?=nil)throws{
        if mechanical != nil{
            guard referenceTrig == .node24LinuxX64,case .qualifiedTowerFaces=wallPolicy,
                  case .qualifiedLocalProps=streetPolicy,case .qualifiedLocal=trafficPolicy,
                  greenStartPolicy == .qualifiedLocalStock,checkpointPolicy == .qualifiedLocalStock,
                  recoverPolicy == .qualifiedLocalStock else{throw CityMechanicalErrorX44.physicalInvariants}
        }
        mechanicalX44=mechanical''')
s=change(s,'bridge=try CityVehicleMotionBridge(archive:archive,capacity:capacity,scope:scope,referenceTrig:referenceTrig)','bridge=try CityVehicleMotionBridge(archive:archive,capacity:capacity,scope:scope,referenceTrig:referenceTrig,mechanical:mechanical)')
s=change(s,'controls=try CityVehicleControls(scope:scope,referenceTrig:referenceTrig)','controls=try CityVehicleControls(scope:scope,referenceTrig:referenceTrig,mechanical:mechanical)')
s=change(s,'tyres=try CityVehicleTyres(scope:scope,referenceTrig:referenceTrig)','tyres=try CityVehicleTyres(scope:scope,referenceTrig:referenceTrig,mechanical:mechanical)')
s=change(s,'        let explicitTravel=start != .orbital','''        // BEFORE acquiring a lease, verify actual held kernel fields.
        if let m=mechanical{
            let observed=CityMechanicalProjectionX44(rack:controls.mechanicalRackWordsX44,drive:controls.mechanicalDriveWordsX44,
                tyres:tyres.mechanicalTyreWordsX44,springs:tyres.mechanicalSpringWordsX44,motion:bridge.mechanicalMotionWordsX44,inertia:tyres.mechanicalInertiaWordX44)
            guard observed==m.projection else{throw CityMechanicalErrorX44.projection}
        }
        let explicitTravel=start != .orbital''')
s=change(s,'    private func live(_ token:CityTileLease)throws{','''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func mechanicalEvidenceForHostX44(lease token:CityTileLease)throws->CityMechanicalKernelEvidenceX44{
        try live(token)
        guard let m=mechanicalX44,window != nil else{throw CityMechanicalErrorX44.unqualifiedOwner}
        let actual=CityMechanicalProjectionX44(rack:controls.mechanicalRackWordsX44,drive:controls.mechanicalDriveWordsX44,
            tyres:tyres.mechanicalTyreWordsX44,springs:tyres.mechanicalSpringWordsX44,motion:bridge.mechanicalMotionWordsX44,inertia:tyres.mechanicalInertiaWordX44)
        guard actual==m.projection else{throw CityMechanicalErrorX44.projection}
        return .init(owner:ObjectIdentifier(self),lease:lease,request:m.request,actual:actual)
    }
    #endif
    private func live(_ token:CityTileLease)throws{''')
emit('CityVehicleSession.swift',s)
# X38 real Stage. No app entrypoint, no user Resume enabled, no replacement
# while an old actual physical/visual owner or GPU command is retained.
s=load(out/'CityPracticeStage.swift','99352d3bee8aa9059c4680622cb32b35ae921df4138de316533f444117b85341')
s=change(s,'    private let recoveryResources:RecoveryResources?','''    private let recoveryResources:RecoveryResources?
    private let mechanicalX44:CityMechanicalQualifiedX44?
    private let mechanicalExpandedStartX44:CitySessionStart?''')
s=change(s,'wallPolicy:CitySessionWallPolicy,recovery:RecoveryResources?)throws->CityVehicleSession {','wallPolicy:CitySessionWallPolicy,recovery:RecoveryResources?,mechanical:CityMechanicalQualifiedX44?=nil)throws->CityVehicleSession {')
s=change(s,'guard let recovery else{return try CityVehicleSession(archive:archive,start:start,referenceTrig:trig,wallPolicy:wallPolicy)}','''guard let recovery else{
            guard mechanical==nil else{throw CityMechanicalErrorX44.physicalInvariants}
            return try CityVehicleSession(archive:archive,start:start,referenceTrig:trig,wallPolicy:wallPolicy)
        }''')
s=change(s,'recoverPolicy:.qualifiedLocalStock,trafficGround:ground)','recoverPolicy:.qualifiedLocalStock,trafficGround:ground,mechanical:mechanical)')
s=change(s,'checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)','checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,mechanical:mechanical)')
s=change(s,'liveMaterialQualification:CityStageLiveQualification,recoveryResources:RecoveryResources?=nil,','liveMaterialQualification:CityStageLiveQualification,recoveryResources:RecoveryResources?=nil,mechanical:CityMechanicalQualifiedX44?=nil,')
s=change(s,'let session=try Self.makeSession(archive:archive,start:start,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)','''self.mechanicalX44=mechanical
        self.mechanicalExpandedStartX44=(mechanical != nil && recoveryResources?.npcGround != nil) ? start:nil
        let session=try Self.makeSession(archive:archive,start:start,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources,mechanical:mechanical)''')
s=change(s,'let fresh=try Self.makeSession(archive:archive,start:.orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)','let fresh=try Self.makeSession(archive:archive,start:mechanicalExpandedStartX44 ?? .orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources,mechanical:mechanicalX44)')
s+='\n'+(q/'StageMechanicalForHost.swift.txt').read_text();emit('CityPracticeStage.swift',s)
