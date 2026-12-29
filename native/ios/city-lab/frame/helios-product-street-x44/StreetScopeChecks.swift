#if HIGHWAY_X44_STREET_STAGE_HOST_ONLY
import Foundation

@MainActor final class X44StreetScopeAudit{
    struct Batch:Decodable{let kind:String,ids:[Int],matrixTintEventSHA:String}
    struct Row:Decodable{let trace:String,tick:Int,batches:[Batch],glowIDs:[Int],dx,dz:Double?}
    private struct Wire:Decodable{let schema:Int,pin,tree,sourceViewsSHA256,packSHA256:String;let rows,controls:[Row]}
    private let expected:Wire,source:X41DynamicWitness,resources:CityX44StreetResources
    private var currentOwner:CityX44StreetStageOwner?,current:CityX44StreetStageOwner.Receipt?
    private var frames=0,opaque=0,glow=0,negative=0,opaqueIDs=Set<Int>(),glowIDs=Set<Int>(),exactUniform=0,maxUniform:Float=0,trimUpdates=0,cellUpdates=0,controls=0
    private var seenKinds=Set<String>(),outsidePhysical=0
    init(root:URL,composed:URL,west:URL,witness:Data,source:X41DynamicWitness)throws{
        guard CityArchiveDigest.hex(witness)=="628eb7e70e788089abe100fd8bfc267983bab2d16fe0306ca80730b4f5b91888" else{throw X44StreetError.source}
        expected=try JSONDecoder().decode(Wire.self,from:witness)
        guard expected.schema==1,expected.pin==CityTileGrid.sourceRevision,expected.tree==CityTileGrid.sourceTree,expected.sourceViewsSHA256==X41DynamicWitness.sourceSHA,
              expected.packSHA256==CityX44StreetPlacements.payloadSHA,expected.rows.count==1202,expected.controls.count==5 else{throw X44StreetError.source}
        self.source=source
        resources=try CityX44StreetResources.load(root:root,composed:composed,legacyWest:west)
        #if canImport(Metal)
        apple=try X44AppleStreetScopeAudit(root:root,resources:resources)
        #endif
        let raw=try Data(contentsOf:root.appendingPathComponent("StreetPlacements.native.bin")),manifest=try Data(contentsOf:root.appendingPathComponent("StreetPlacementsManifest.v1.json"))
        for offset in [0,32,1044,raw.count-1]{
            var b=raw;b[offset]^=1
            try reject(.source){_=try CityX44StreetPlacements(manifest:manifest,payload:b)}
        }
        try reject(.layout){_=try CityX44StreetPlacements(manifest:manifest,payload:raw.dropLast())}
        var m=manifest;m[10]^=1
        try reject(.source){_=try CityX44StreetPlacements(manifest:m,payload:raw)}
        try reject(.layout){_=try CityX44StreetPlacements.load(root:root.appendingPathComponent("absent"))}
        do{_=try resources.mesh.model(assetID:"city.street.absent");throw X41VisualError.coverage("missing X44 mesh admitted")}catch CityStreetMeshError.invalidModel{negative+=1}
        // No off-route raw control earns a current Stage receipt.
        let first=try source.trace("helios134")[0],selector=try CityX44StreetSelector(pack:resources.placements,mesh:resources.mesh)
        for c in expected.controls{
            let x=c.dx!,z=c.dz!,e=first.camera.eye,b=first.state
            let planes=first.camera.planes.map{q in [q[0],q[1],q[2],q[3]-q[0]*x-q[2]*z]}
            let input=X44StreetInput(eye:SIMD3(e[0]+x,e[1],e[2]+z),planes:planes,body:SIMD3(b.x+x,b.altitude,b.z+z),trafficClock:first.time,reach:305.76)
            let p=try selector.select(input)
            try compare(p,c);controls+=1
        }

    }
    #if canImport(Metal)
    private let apple:X44AppleStreetScopeAudit
    #endif
    private func need(_ ok:Bool,_ what:String)throws{if !ok{throw X41VisualError.coverage("X44 "+what)}}
    private func reject(_ reason:X44StreetError,_ f:()throws->Void)throws{
        do{try f();throw X41VisualError.coverage("X44 failure absent \(reason)")}catch let e as X44StreetError where e==reason{negative+=1}
    }
    private func compare(_ p:X44StreetPlan,_ want:Row)throws{
        try need(p.batches.map(\.model.kind)==want.batches.map(\.kind),"batch order \(want.trace)/\(want.tick)")
        for (a,b) in zip(p.batches,want.batches){
            try need(a.ids==b.ids,"ordered source IDs \(want.trace)/\(want.tick)/\(b.kind): \(a.ids) != \(b.ids)")
            let hash=CityArchiveDigest.hex(a.words.withUnsafeBytes{(r:UnsafeRawBufferPointer)->Data in Data(r)})
            try need(hash==b.matrixTintEventSHA,"matrix/tint/event raw bytes \(want.trace)/\(want.tick)/\(b.kind) \(hash) != \(b.matrixTintEventSHA)")
        }
        try need(p.glowIDs==want.glowIDs,"ordered glow source IDs \(want.trace)/\(want.tick)")
    }
    func check(_ actual:CityHeliosProductVisualAdmission.Receipt,sourceOwner visual:CityHeliosProductVisualAdmission,glow:CityHeliosGlowStageOwner.Receipt,glowOwner:CityHeliosGlowStageOwner,trace:String,tick:Int)throws{
        if tick==0{
            if let old=currentOwner,let oldR=current{
                try need(try !old.isCurrent(oldR),"foreign previous trace")
                trimUpdates+=old.glowUpdates;cellUpdates+=old.cellUpdates;try old.retire()
            }
            currentOwner=try .init(visual:visual,glowOwner:glowOwner,resources:resources);current=nil
        }
        guard let o=currentOwner else{throw X44StreetError.stale}
        if let old=current{
            try need(try !o.isCurrent(old),"previous Stage frame still current")
            try reject(.stale){try o.requireCurrent(old)}
        }
        let r=try o.prepare(actual,glow:glow)
        try need(r.frameID==glow.frameID&&r.presentationIndex==glow.presentationIndex&&r.order==glow.order,"same actual current X43 frame")
        try need(try o.isCurrent(r),"current receipt")
        try reject(.duplicate){_=try o.prepare(actual,glow:glow)}
        if tick==0{
            let other=try CityX44StreetStageOwner(visual:visual,glowOwner:glowOwner,resources:resources)
            try reject(.foreign){try other.requireCurrent(r)};try other.retire()
        }
        let want=expected.rows[frames],v=try source.trace(trace)[tick]
        try need(want.trace==trace&&want.tick==tick,"exact source witness position")
        try compare(r.plan,want)
        // The shader's seventeen float4s are from the same existing source
        // material owner. No independent clock or source raw reinjection.
        var raw=v.camera.glClip;raw.append(contentsOf:v.camera.view);raw.append(contentsOf:v.camera.glProjection)
        for i in [0,2,3]{raw.append(contentsOf:v.material[i].map(Double.init))}
        raw.append(contentsOf:[Double(v.material[12][0]),Double(v.material[13][0]),896,414,Double(v.material[10][2]),Double(v.material[12][3]),0,0])
        try need(raw.count==68&&r.uniforms.words.count==17,"street ABI")
        for (i,w) in raw.enumerated(){
            let a=r.uniforms.words[i/4][i%4],b=Float(w),d=abs(a-b)
            if a.bitPattern==b.bitPattern{exactUniform+=1}
            maxUniform=max(maxUniform,d)
            try need(d<=max(2e-6,b.ulp*2),"current street material word")
        }
        frames+=1;opaque+=r.plan.opaqueRows;self.glow+=r.plan.glowIDs.count
        for b in r.plan.batches{opaqueIDs.formUnion(b.ids);seenKinds.insert(b.model.kind)}
        glowIDs.formUnion(r.plan.glowIDs)
        // The physical readout is not a render scope. Matrix coordinates
        // demonstrate selected original rows outside the legacy four.
        for b in r.plan.batches{
            for i in b.ids.indices{let q=b.words[6*i+3],owner=try CityTileGrid.owner(Double(q.x),Double(q.z))
                if !CityTileGrid.scopeIDs.contains(owner){outsidePhysical+=1}
            }
        }
        current=r
    }
    #if canImport(Metal)
    func appleCheck(_ glow:CityHeliosGlowStageOwner.Receipt,glowOwner:CityHeliosGlowStageOwner,pack:CityBuildingGlowPack)throws{
        guard let r=current,let o=currentOwner else{throw X44StreetError.stale}
        try apple.check(r,stage:o,glow:glow,glowOwner:glowOwner,pack:pack)
    }
    #endif
    func finish()throws{
        guard let o=currentOwner,let r=current else{throw X44StreetError.stale}
        try need(try !o.isCurrent(r),"retired final Stage receipt")
        trimUpdates+=o.glowUpdates;cellUpdates+=o.cellUpdates
        try o.retire()
        try need(frames==1202&&opaque==30699&&glow==112988&&opaqueIDs.count==145&&glowIDs.count==164&&controls==5&&seenKinds.count==16&&outsidePhysical>0,"complete actual source coverage")
        #if canImport(Metal)
        try apple.finish()
        #endif
        print("X44_ACTUAL_STAGE_STREET_PASS frames=\(frames) opaqueRows=\(opaque) opaqueIDs=\(opaqueIDs.count) kinds=\(seenKinds.count) glowPoints=\(glow) glowIDs=\(glowIDs.count) outsideLegacy4=\(outsidePhysical) trimUpdates=\(trimUpdates) cellUpdates=\(cellUpdates) exactUniformWords=\(exactUniform)/\(frames*68) maxUniform=\(maxUniform) controls=\(controls) negatives=\(negative) productActivation=false")
    }
}
#endif
