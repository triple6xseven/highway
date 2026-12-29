import Foundation

@MainActor final class X41VisualAudit {
    var frames=0,terrain=0,facades=0,skyline=0,palms=0,omitted=0,glow=0,exactMaterial=0,negative=0,productRefused=0
    var maxCamera=0.0,maxPose=0.0,maxMaterial=Float(0),maxWet=Float(0)
    var blocked=[X41VisualBlocker:Int]()
    func check(_ receipt:CityHeliosProductVisualAdmission.Receipt,owner:CityHeliosProductVisualAdmission)throws {
        guard try owner.isCurrent(receipt) else{throw X41VisualError.stale}
        do{try owner.requireProductFrame(receipt);throw X41VisualError.coverage("unqualified full product accepted")}catch X41VisualError.productBlocked{productRefused+=1}
        frames+=1;terrain+=receipt.terrainRows;facades+=receipt.facadeRanges;skyline+=receipt.skylineRows;palms+=receipt.palmRows;omitted+=receipt.facadeOmitted;glow+=receipt.glowPoints;exactMaterial+=receipt.exactMaterialWords
        maxCamera=max(maxCamera,receipt.maxCamera);maxPose=max(maxPose,receipt.maxPose);maxMaterial=max(maxMaterial,receipt.maxMaterial);maxWet=max(maxWet,receipt.wet)
        for b in receipt.blocked{blocked[b,default:0]+=1}
    }
    func reject(_ reason:X41VisualError,_ f:()throws->Void)throws {
        do{try f();throw X41VisualError.coverage("refusal absent \(reason)")}catch let e as X41VisualError where e==reason{negative+=1}
    }
    func stale(_ receipt:CityHeliosProductVisualAdmission.Receipt,owner:CityHeliosProductVisualAdmission)throws {
        guard try !owner.isCurrent(receipt) else{throw X41VisualError.coverage("stale receipt accepted")};negative+=1
        try reject(.stale){try owner.requireProductFrame(receipt)}
    }
    func wetControls(_ witness:X40RasterFixture,resources:X41VisualResources)throws {
        var all=0,active=0,origins=0
        for f in witness.frames {
            let candidate=try CityHeliosControlledSourceView.sample(world:resources.world,x:f.x,z:f.z,bearing:Double(f.h)*Double.pi/4,tick:f.frame)
            guard candidate.status == (f.active ? .causticUnqualified:.overEnvelope),f.raw[12][2]==candidate.words[12].z else{throw X41VisualError.coverage("X40 exact wet source material")}
            let u=candidate.camera.view
            guard zip([u.eye.x,u.eye.y,u.eye.z]+u.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]},f.eye+f.clip).allSatisfy({abs($0-$1)<2e-8}) else{throw X41VisualError.coverage("X40 exact wet source camera")}
            do{_=try candidate.boundedPlan(resources.facades);throw X41VisualError.coverage("wet material accepted")}catch CityHeliosSourceViewError.unsupportedMaterial{negative+=1}
            do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(f.raw,sourceX:f.x,sourceZ:f.z);throw X41VisualError.coverage("old typed wet material accepted")}catch CityStockTerrainError.unsupported{negative+=1}
            let bins=try X40RasterFixture.selection(f,resource:resources.terrain);origins+=bins.reduce(0){$0+$1.rows.count}
            all+=1;if f.active{active+=1}
        }
        guard all==40,active==32,origins==1649 else{throw X41VisualError.coverage("X40 original wet coverage")}
        print("X41_X40_WET_BOUNDARY_REFUSAL 40/40 active=32 terrainOrigins=1649")
    }
    func finish()throws {
        guard frames==1202,terrain==45553,facades==13542,skyline==79163,palms==2353,omitted==0,glow==110186,
              productRefused==frames,blocked[.expandedTypedMaterial]==frames,blocked[.streetScope]==frames,blocked[.buildingGlow]==frames,blocked[.sharedMetalFrame]==frames,blocked[.appearanceBinding]==frames,blocked[.trafficAuthority]==frames,
              blocked[.skyrail]==727,blocked[.relics]==687,blocked[.wetRaster]==nil,blocked[.pines]==nil,blocked[.buildingIndices]==nil,negative>2400 else{throw X41VisualError.coverage("aggregate source coverage mismatch \(frames) \(terrain) \(facades) \(skyline) \(palms) \(omitted) \(glow) \(blocked) \(negative)")}
        print("X41_ACTUAL_STAGE_VISUAL_PASS frames=\(frames) terrain=\(terrain) facades=\(facades) skyline=\(skyline) palms=\(palms) omitted=\(omitted) glowPoints=\(glow) bitExactMaterial=\(exactMaterial)/\(frames*64) maxMaterial=\(maxMaterial) maxCamera=\(maxCamera) maxPose=\(maxPose) maxWet=\(maxWet) negatives=\(negative) productRefused=\(productRefused)")
        print("X41_PRODUCT_BLOCKERS",blocked.sorted{$0.key.rawValue<$1.key.rawValue}.map{"\($0.key.rawValue)=\($0.value)"}.joined(separator:" "))
    }
}
