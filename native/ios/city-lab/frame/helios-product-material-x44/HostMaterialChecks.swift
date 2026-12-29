import Foundation

@MainActor final class X44MaterialAudit {
    private var last:CityHeliosProductMaterialFrameX44?
    private var frames=0,exactWords=0,refused=0,staleCount=0,duplicates=0
    private var maxWet:Float=0
    func compare(_ got:CityHeliosRenderReceiptX43,_ want:X41DynamicWitness.Row,consumer:CityHeliosProductBindingX42)throws{
        guard let m=try consumer.x44CurrentRenderMaterial(got) else{throw Fail("genuine Stage typed material missing")}
        try require(m.camera.id==got.camera.id && m.camera.pose.physicalOwner==got.camera.pose.physicalOwner &&
                    m.camera.pose.pose.snapshot==got.sourceReadout.snapshot && !m.productionAvailable && m.material.byteCount==256,
                    "same actual physical/camera/source ABI")
        try require(try consumer.x44AcceptsRenderMaterial(m,source:got),"current typed source refused")
        try require(try consumer.x44CurrentRenderMaterial(got)?.id==m.id,"receipt reconstructed instead of retained")
        if let last{try require(try !consumer.x44AcceptsRenderMaterial(last,source:got),"prior/foreign material accepted")}
        let p=got.sourceReadout.snapshot.pose,b=p.body
        try require(m.material.scopeID == (try CityTileGrid.owner(b.x,b.z)) && m.material.band == .expandedBelowHistoricalEnvelope &&
                    m.material.blockers==[.appearanceUnavailable,.expandedEncoderUnavailable] && m.material.words==got.materialWords &&
                    abs(m.sourceTideTime-p.time*0.31)<2e-8,"typed material geographic/source blockers")
        maxWet=max(maxWet,m.material.palette[12])
        for (i,q) in m.material.words.enumerated(){for j in 0..<4{
            try require(q[j].bitPattern==want.material[i][j].bitPattern,"real X44 source word differs \(want.trace) \(want.tick) \(i)/\(j)");exactWords+=1
        }}
        do{_=try m.material.existingEncoderABIForDiagnostic();throw Fail("old four-tile encoder accepted expanded source")}
        catch CityHeliosProductMaterialErrorX44.legacyEncoderUnavailable{refused+=1}
        do{_=try consumer.x44DuplicateMaterialForHost(got);throw Fail("duplicate actual material source accepted")}
        catch CityHeliosProductMaterialErrorX44.discontinuous{duplicates+=1}
        try require(try consumer.x44CurrentRenderMaterial(got)?.id==m.id,"duplicate attempt damaged current receipt")
        last=m;frames+=1
    }
    func stale(_ got:CityHeliosRenderReceiptX43,consumer:CityHeliosProductBindingX42)throws{
        try require(try consumer.x44CurrentRenderMaterial(got)==nil,"stale source produced a typed material")
        if let last{try require(try !consumer.x44AcceptsRenderMaterial(last,source:got),"retained material outlived actual source")}
        staleCount+=1
    }
    func finish()throws {
        try require(frames==1202 && exactWords==76928 && refused==1202 && duplicates==1202 && staleCount>=1200,"complete genuine typed material cohort")
        print("X44_ACTUAL_STAGE_MATERIAL_PASS frames=\(frames) exactWords=\(exactWords) oldEncoderRefused=\(refused) duplicate=\(duplicates) stale=\(staleCount) maxWet=\(maxWet), no renderer/appearance authority")
    }
    private struct Controlled:Decodable{
        struct Row:Decodable{let x,z,heading:Double;let raw:[[Float]],sky:[Float]}
        let source:[Row]
    }
    static func controlled(world:CityAdvancedChaseWorld)throws {
        guard let file=ProcessInfo.processInfo.environment["X44_SOURCE_MATERIAL"] else{throw Fail("X37 source fixture missing")}
        let bytes=try Data(contentsOf:URL(fileURLWithPath:file))
        try require(CityArchiveDigest.hex(bytes)=="199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6","exact original controlled source fixture")
        let material=try JSONDecoder().decode(Controlled.self,from:bytes)
        var counts=[0,0,0,0],words=0,exact=0,oldRefused=0,neg=0,maxLampResidual:Float=0
        for m in material.source {
            let a=try CityHeliosProductMaterialX44.controlledProof(world:world,x:m.x,z:m.z,bearing:m.heading)
            try require(a.palette==m.sky && a.byteCount==256,"controlled exact source palette/ABI")
            for i in 0..<16{for j in 0..<4{
                let p=a.words[i][j],q=m.raw[i][j],d=abs(p-q);words+=1
                if p.bitPattern==q.bitPattern{exact+=1}
                try require(p==q || (i==6 && d<1e-6),"controlled original source material field")
                if i==6{maxLampResidual=max(d,maxLampResidual)}
            }}
            switch a.band {
            case .legacyFourTile:counts[0]+=1
                try require(try a.existingEncoderABIForDiagnostic().vectors==a.words,"legacy gate changed")
            case .expandedBelowHistoricalEnvelope:counts[1]+=1
            case .overHistoricalEnvelope:counts[2]+=1
            case .activeCaustic:counts[3]+=1
            }
            if a.band != .legacyFourTile{
                do{_=try a.existingEncoderABIForDiagnostic();throw Fail("expanded legacy encoder accepted")}
                catch CityHeliosProductMaterialErrorX44.legacyEncoderUnavailable{oldRefused+=1}
            }
            let want:Set<CityHeliosProductMaterialErrorX44>=a.requiresWetRaster ? [.appearanceUnavailable,.expandedEncoderUnavailable,.wetRasterUnqualified]:[.appearanceUnavailable,.expandedEncoderUnavailable]
            try require(a.blockers==want,"wet branch escaped production blocker")
        }
        for t in [132,152,153,172,191]{
            let x=Double(t%18*120-1020),z=Double(t/18*120-1020)
            do{_=try CityHeliosProductMaterialX44.controlledProof(world:world,x:x,z:z,bearing:0);throw Fail("excluded tile accepted")}
            catch CityHeliosSourceViewError.scope{neg+=1}
        }
        for pair in [[240.0,0.0],[0,240],[Double.nan,0],[0,Double.infinity],[2160,127]]{
            do{_=try CityHeliosProductMaterialX44.controlledProof(world:world,x:pair[0],z:pair[1],bearing:0);throw Fail("invalid region accepted")}
            catch CityHeliosSourceViewError.scope{neg+=1}
        }
        for h in [Double.nan,Double.infinity,8.0]{
            do{_=try CityHeliosProductMaterialX44.controlledProof(world:world,x:0,z:127,bearing:h);throw Fail("invalid heading accepted")}
            catch CityHeliosSourceViewError.mode{neg+=1}
        }
        try require(counts==[256,536,8,32] && words==53248 && exact==53040 && oldRefused==576 && neg==13,"original controlled cohort counts")
        print("X44_CONTROLLED_MATERIAL_PASS counts=\(counts) exact=\(exact)/\(words) lampResidual=\(maxLampResidual) oldEncoderRefused=\(oldRefused) exclusions=\(neg)")
    }
}
