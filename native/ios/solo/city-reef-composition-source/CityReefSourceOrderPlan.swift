import Foundation

/// Pure, immutable *source-only* partial order. It cannot create a Metal
/// texture, pass, command, presentation permit or claim that a missing layer
/// has no draw. The actual current Stage wrapper is separate. All source
/// thresholds are evaluated on original Double abyss, not rounded shader p13.
struct CityReefSourceOrderPlan {
    enum Failure:Error,Equatable {case source,texture,unknownSortKey}
    enum Layer:String,CaseIterable,Equatable {
        case playerOpaque="player.opaque",parked="parked",rail="rail",buildingsNear="buildings.near",palms="palms",streetOpaque="street.opaque"
        case garden="reef.garden",gliders="reef.gliders",movingTraffic="moving.traffic",relics="relics"
        case terrainInner="terrain.inner",buildingsFade="buildings.fade",terrainOuter="terrain.outer",skyline="skyline",sky="sky"
        case wraithFar="wraith.far",whale="whale",shoal="shoal",wraithNear="wraith.near",wraithDust="wraith.dust"
        case baseStreetGlow="street.glow",baseOptics="player.optics",baseBuildingGlow="building.glow",baseAir="atmosphere.biomeParticles"
        case shafts="shaft.planes",pressureWall="reef.pressureWall",plankton="reef.plankton"
    }
    enum Phase:String,Equatable {case opaque,transparent}
    enum Requirement:String,Equatable {
        /// Existing proved shared order remains owned by existing compositor.
        case existingOpaqueOrder
        /// Original opaque material creation key + variant + clipZ + object.ID.
        case originalOpaqueMaterialKeys
        /// Existing dry transparent order, plus still-unsupported source
        /// members; do NOT restack the four current dry layers.
        case existingTransparentClipKeys
        /// Three transparent groupOrder/renderOrder then DESC undivided clipZ
        /// and actual object creation ID. Current cached sphere provenance is
        /// required. Array member order is NOT render order.
        case originalTransparentCachedKeys
        /// Singleton original order anchor.
        case singleOriginalOrder
    }
    struct Slot:Equatable {
        let phase:Phase
        let groupOrder:Int
        /// An existing opaque sequence may contain legacy sub-orders and
        /// original material sorting, not an invented one scalar sort key.
        let originalRenderOrder:Int?
        let members:[Layer]
        let requirement:Requirement
    }
    enum Blend:String,Equatable {case existing,opaque,normalStraightAlpha,additiveStraightAlpha,oneOneMinusSrcAlpha}
    enum Depth:String,Equatable {case existing,write,readOnly}
    enum Cull:String,Equatable {case existing,none,front,points}
    struct Policy:Equatable {
        let blend:Blend,depth:Depth,cull:Cull
        let lessEqualDepthTest:Bool
        let forceSinglePass:Bool
    }
    static func originalPolicy(_ layer:Layer)->Policy {
        func p(_ b:Blend,_ d:Depth,_ c:Cull,_ single:Bool=true)->Policy{.init(blend:b,depth:d,cull:c,lessEqualDepthTest:true,forceSinglePass:single)}
        switch layer {
        case .sky:return p(.opaque,.readOnly,.front)
        case .parked,.palms,.garden,.gliders:return p(.opaque,.write,.none)
        case .whale,.shoal:return p(.normalStraightAlpha,.write,.none,true)
        case .wraithFar,.wraithNear:return p(.oneOneMinusSrcAlpha,.readOnly,.none,true)
        case .wraithDust,.plankton:return p(.additiveStraightAlpha,.readOnly,.points)
        case .pressureWall:return p(.normalStraightAlpha,.readOnly,.none,true)
        case .shafts:return p(.additiveStraightAlpha,.readOnly,.none,true)
        default:return p(.existing,.existing,.existing,false)
        }
    }
    enum Unit:String,Equatable {case origins,instances,draws,points}
    enum Gate:String,Equatable {case outerShoal,fauna,outerTide,stockEcoShafts}
    enum Pending:String,Equatable {
        case existingExpandedPopulation,missingCurrentPacket,missingOriginalReefOwner,missingWhaleSort,missingWraithOwner,missingSmallShoalOwner
    }
    enum Evidence:Equatable {
        /// Exact selected current source packet only (including exact zero).
        /// Not GPU, not a proof of absence on another frame or arbitrary route.
        case sourcePacket(Unit,Int)
        case sharedTerrainPartition
        /// Exact original source predicate independently guarantees absence.
        case absentByOriginalGate(Gate)
        /// Actual shader draw obligation, not native shader qualification.
        case requiredOriginalPoints(Int)
        /// Existing dry path not widened. No new dry source packet granted.
        case existingDryPolicyOnly
        /// No source projection/owner/authority. MUST NOT reduce to an empty draw.
        case pending(Pending)
    }
    struct TideSeal:Equatable {
        static let id="tideMap"
        static let sha="50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06"
        let owner:String
        let mipLevels:Int
        private init(){owner="CityTerrainContextMetal.materialTextures().tide";mipLevels=8}
        /// Pure metadata. Its actual typed owner must first authenticate bytes
        /// and then supply the existing CityTerrainContextMetal.MaterialTextures
        /// tide allocation; never allocate individual per-layer copies.
        static func verify(id:String,digest:String,width:Int,height:Int,byteCount:Int,format:String,wrap:String,mag:String,min:String,mipmaps:Bool)throws->Self{
            guard id==Self.id,digest==Self.sha,width==192,height==192,byteCount==147456,format=="rgba8-linear",wrap=="repeat",mag=="linear",min=="linear-mipmap-linear",mipmaps else{throw Failure.texture}
            return .init()
        }
        let consumers:[Layer]=[.terrainInner,.terrainOuter,.sky,.parked,.pressureWall,.garden,.gliders]
        let requiredOwnerAllocations=1
    }
    struct WraithFacts:Equatable {
        let near,far,dust:Int
    }
    struct Facts {
        let rawDepth:Double,shaderDepth,wet:Float
        let width,height,terrainOrigins:Int
        let actualWallDistance:Double,actualWallVisible:Bool,actualWallDraws:Int
        /// nil means no actual positive-depth source packet. Not "hidden".
        let skyPacket:Bool?
        let palmInstances,parkedInstances,whaleInstances:Int?
        let eco,reduced:Bool
        let tide:TideSeal
        let wraith:WraithFacts?
        init(rawDepth:Double,shaderDepth:Float,wet:Float,width:Int,height:Int,terrainOrigins:Int,
             actualWallDistance:Double,actualWallVisible:Bool,actualWallDraws:Int,
             skyPacket:Bool?,palmInstances:Int?,parkedInstances:Int?,whaleInstances:Int?,
             eco:Bool,reduced:Bool,tide:TideSeal,wraith:WraithFacts?=nil){
            self.rawDepth=rawDepth;self.shaderDepth=shaderDepth;self.wet=wet;self.width=width;self.height=height
            self.terrainOrigins=terrainOrigins;self.actualWallDistance=actualWallDistance;self.actualWallVisible=actualWallVisible;self.actualWallDraws=actualWallDraws
            self.skyPacket=skyPacket;self.palmInstances=palmInstances;self.parkedInstances=parkedInstances;self.whaleInstances=whaleInstances
            self.eco=eco;self.reduced=reduced;self.tide=tide;self.wraith=wraith
        }
    }
    let rawDepth:Double,shaderDepth,wet:Float
    let terrainOriginCount:Int
    let tide:TideSeal
    let opaque,transparent:[Slot]
    let evidence:[Layer:Evidence]
    let shoalVisible,faunaEligible,tideVisible,wallVisible:Bool
    let missingCurrentSortKeyLayers:[Layer]
    // All original extra families not covered by the existing narrow renderer
    // are still explicit blockers. None is silenced on arbitrary route.
    let remainingOriginalCityFamilies=["original pine/keep/ferry/marker/beacon/race arena and omitted overlays","original traffic chips and unqualified deep facade/street/moving traffic shading","full shared scene terminal/drawable admission"]
    let preservesExistingDryProduct=true
    let requiresOneExistingSharedPass=true
    let createsTexture=false,createsCommand=false,createsEncoder=false,canEncode=false,canPresent=false,productAvailable=false

    private init(rawDepth:Double,shaderDepth:Float,wet:Float,terrainOriginCount:Int,tide:TideSeal,opaque:[Slot],transparent:[Slot],evidence:[Layer:Evidence],shoalVisible:Bool,faunaEligible:Bool,tideVisible:Bool,wallVisible:Bool,missingCurrentSortKeyLayers:[Layer]){
        self.rawDepth=rawDepth;self.shaderDepth=shaderDepth;self.wet=wet;self.terrainOriginCount=terrainOriginCount;self.tide=tide;self.opaque=opaque;self.transparent=transparent;self.evidence=evidence
        self.shoalVisible=shoalVisible;self.faunaEligible=faunaEligible;self.tideVisible=tideVisible;self.wallVisible=wallVisible;self.missingCurrentSortKeyLayers=missingCurrentSortKeyLayers
    }
    /// Pure source evidence plan only. Its values cannot grant a drawable.
    static func make(_ f:Facts)throws->Self {
        guard f.rawDepth.isFinite,(0...1).contains(f.rawDepth),Float(f.rawDepth).bitPattern==f.shaderDepth.bitPattern,(f.rawDepth==0)==(f.shaderDepth==0),
              f.wet.isFinite,(f.shaderDepth...1).contains(f.wet),f.eco,f.reduced,
              (128...4096).contains(f.width),(128...4096).contains(f.height),(1...361).contains(f.terrainOrigins),
              f.actualWallDistance.isFinite,f.actualWallVisible==(abs(f.actualWallDistance)<182),
              f.actualWallDraws==(f.actualWallVisible ? 1:0),
              f.skyPacket.map({$0}) ?? true,
              f.palmInstances.map({(0...31).contains($0)}) ?? true,
              f.parkedInstances.map({(0...63).contains($0)}) ?? true,
              f.whaleInstances.map({(0...6).contains($0)}) ?? true
        else{throw Failure.source}
        // Never reinterpret source shader p13 as the original Double gate.
        // Exact JS source comparisons make these independent thresholds.
        let shoal=f.rawDepth>0.002,fauna=shoal&&f.rawDepth*0.88>0.05,reef=f.rawDepth>0.003
        // New sky/palm/parked helpers explicitly require positive shader p13.
        // Ordinary old dry behavior is untouched. No new dry admission.
        if f.shaderDepth==0&&(f.skyPacket != nil||f.palmInstances != nil||f.parkedInstances != nil){throw Failure.source}
        if !fauna,(f.whaleInstances ?? 0)>0{throw Failure.source}
        if let w=f.wraith {
            guard (0...12).contains(w.near),(0...12).contains(w.far),w.near+w.far<=12,w.dust==(shoal ? 87:0),
                  shoal || (w.near==0 && w.far==0) else{throw Failure.source}
        }
        var evidence=Dictionary(uniqueKeysWithValues:Layer.allCases.map{($0,Evidence.pending(.existingExpandedPopulation))})
        // One origin total belongs to the one actual terrain plan (inner +
        // outer partitions); do not double count or invent per-batch draws.
        evidence[.terrainInner] = .sharedTerrainPartition
        evidence[.terrainOuter] = .sharedTerrainPartition // same total; no inferred absent draw
        if f.shaderDepth>0 {
            evidence[.sky] = f.skyPacket==true ? .sourcePacket(.draws,1):.pending(.missingCurrentPacket)
            evidence[.palms] = f.palmInstances.map{.sourcePacket(.instances,$0)} ?? .pending(.missingCurrentPacket)
            evidence[.parked] = f.parkedInstances.map{.sourcePacket(.instances,$0)} ?? .pending(.missingCurrentPacket)
        }else{
            for l in [Layer.sky,.palms,.parked]{evidence[l] = .existingDryPolicyOnly}
        }
        evidence[.pressureWall] = .sourcePacket(.draws,f.actualWallDraws)
        for l in [Layer.garden,.gliders] {evidence[l] = reef ? .pending(.missingOriginalReefOwner):.absentByOriginalGate(.outerTide)}
        evidence[.plankton] = reef ? .requiredOriginalPoints(118):.absentByOriginalGate(.outerTide)
        evidence[.shafts] = .absentByOriginalGate(.stockEcoShafts)  // original if(eco)return
        if shoal,let w=f.wraith {
            evidence[.wraithFar] = .sourcePacket(.instances,w.far)
            evidence[.wraithNear] = .sourcePacket(.instances,w.near)
            evidence[.wraithDust] = .sourcePacket(.points,w.dust)
        }else{
            for l in [Layer.wraithFar,.wraithNear]{evidence[l] = shoal ? .pending(.missingWraithOwner):.absentByOriginalGate(.outerShoal)}
            evidence[.wraithDust] = shoal ? .requiredOriginalPoints(87):.absentByOriginalGate(.outerShoal)
        }
        evidence[.shoal] = fauna ? .pending(.missingSmallShoalOwner):.absentByOriginalGate(.fauna)
        evidence[.whale] = !fauna ? .absentByOriginalGate(.fauna) : f.whaleInstances.map{.sourcePacket(.instances,$0)} ?? .pending(.missingCurrentPacket)
        func slot(_ phase:Phase,_ order:Int?,_ members:[Layer],_ requirement:Requirement)->Slot{.init(phase:phase,groupOrder:0,originalRenderOrder:order,members:members,requirement:requirement)}
        let opaque:[Slot]=[
            slot(.opaque,nil,[.playerOpaque],.existingOpaqueOrder),
            slot(.opaque,0,[.parked,.rail,.buildingsNear,.palms,.streetOpaque],.existingOpaqueOrder),
            // Same original garden material across six meshes: exact original
            // material ordering before gliders, but within garden do not
            // invent a fixed species/LOD order (original opaque clipZ/ID).
            slot(.opaque,0,[.garden],.originalOpaqueMaterialKeys),
            slot(.opaque,0,[.gliders],.singleOriginalOrder),
            slot(.opaque,0,[.movingTraffic,.relics],.existingOpaqueOrder),
            slot(.opaque,1,[.terrainInner,.buildingsFade],.existingOpaqueOrder),
            slot(.opaque,2,[.terrainOuter],.existingOpaqueOrder),
            slot(.opaque,3,[.skyline],.existingOpaqueOrder),
            slot(.opaque,90,[.sky],.singleOriginalOrder)
        ]
        let transparent:[Slot]=[
            // All three share actual original group/order −5. Whale and small
            // shoal WRITE depth; medusa far does not. This unresolved tie
            // group is never collapsed to a single fixed order.
            slot(.transparent,-5,[.wraithFar,.whale,.shoal],.originalTransparentCachedKeys),
            slot(.transparent,-4,[.wraithNear],.singleOriginalOrder),
            slot(.transparent,-2,[.wraithDust],.singleOriginalOrder),
            slot(.transparent,0,[.baseStreetGlow,.baseOptics,.baseBuildingGlow,.baseAir,.shafts],.existingTransparentClipKeys),
            slot(.transparent,8,[.pressureWall],.singleOriginalOrder),
            slot(.transparent,12,[.plankton],.singleOriginalOrder)
        ]
        let missing: [Layer] = shoal ? ((f.wraith?.far==0 ? []:[.wraithFar]) + (fauna ? ((f.whaleInstances==0 ? []:[.whale])+[.shoal]):[])) : []
        return .init(rawDepth:f.rawDepth,shaderDepth:f.shaderDepth,wet:f.wet,terrainOriginCount:f.terrainOrigins,tide:f.tide,opaque:opaque,transparent:transparent,evidence:evidence,shoalVisible:shoal,faunaEligible:fauna,tideVisible:reef,wallVisible:f.actualWallVisible,missingCurrentSortKeyLayers:missing)
    }

    /// Diagnostic-only original source item comparator. Caller-provided or
    /// frozen sparse-control keys are never accepted as current live keys.
    /// No source planner method returns a total order for actual unknowns.
    struct ControlledSortKey:Equatable {
        let layer:Layer
        let groupOrder,renderOrder,objectID:Int
        let clipZ:Double
    }
    static func checkControlledMinusFive(_ items:[ControlledSortKey])throws->[Layer] {
        let possible:Set<Layer>=[.wraithFar,.whale,.shoal]
        guard items.count<=3,Set(items.map(\.layer)).count==items.count,Set(items.map(\.objectID)).count==items.count,
              items.allSatisfy({possible.contains($0.layer)&&$0.groupOrder==0&&$0.renderOrder == -5&&$0.objectID>=0&&$0.clipZ.isFinite})
        else{throw Failure.unknownSortKey}
        return items.sorted{a,b in a.clipZ==b.clipZ ? a.objectID<b.objectID:a.clipZ>b.clipZ}.map(\.layer)
    }
}
