import Foundation

/// Distinct typed CPU/source receipt. It is not a new successful live GPU
/// lane, and cannot be passed to any old strongly typed terrain encoder.
enum CityHeliosProductMaterialErrorX44:Error,Equatable,Hashable {
    case retired,nested,stale,discontinuous,invalidSource,palette,legacyEncoderUnavailable,appearanceUnavailable,expandedEncoderUnavailable,wetRasterUnqualified
}

enum CityHeliosProductMaterialBandX44:Equatable {
    case legacyFourTile,expandedBelowHistoricalEnvelope,overHistoricalEnvelope,activeCaustic
}

/// Derived canonical stock Mobile Eco reduced-clear ABI. There is NO
/// caller-supplied array of uniforms, climate, pose, clock or witness.
/// The fileprivate initializer is available only to source-derived owners
/// in this file. The old 256-byte Metal layout is checked without creating
/// an expanded CityStockTerrainUniforms or altering its admission limit.
struct CityHeliosProductMaterialX44 {
    static let sourceIDs=[133,134,135,136,151,154,169,170,171,187,188,189,190]
    let scopeID:Int
    let words:[SIMD4<Float>]
    let palette:[Float]
    let band:CityHeliosProductMaterialBandX44
    private let oldTypedABI:CityStockTerrainUniforms?
    var byteCount:Int {words.count*MemoryLayout<SIMD4<Float>>.stride}
    var requiresWetRaster:Bool {band == .overHistoricalEnvelope || band == .activeCaustic}
    // X43 source owner lacks actual effective Ashley and expanded composed
    // renderer admission. Never turn numeric parity into draw authority.
    var blockers:Set<CityHeliosProductMaterialErrorX44>{
        var b:Set<CityHeliosProductMaterialErrorX44>=[.appearanceUnavailable,.expandedEncoderUnavailable]
        if requiresWetRaster{b.insert(.wetRasterUnqualified)}
        return b
    }
    fileprivate init(x:Double,z:Double,palette:[Float],derived:[SIMD4<Float>])throws {
        guard let owner=CityHeliosControlledSourceView.owner(x:x,z:z),Self.sourceIDs.contains(owner),
              derived.count==16,palette.count==16,MemoryLayout<SIMD4<Float>>.stride==16,
              palette.allSatisfy(\.isFinite),derived.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}) else{throw CityHeliosProductMaterialErrorX44.invalidSource}
        let w=derived,wet=palette[12]
        func row(_ n:Int)->SIMD4<Float>{SIMD4(palette[n],palette[n+1],palette[n+2],0)}
        guard (0..<12).allSatisfy({(0...1).contains(palette[$0])}),
              (0...CityHeliosControlledSourceView.sourceWetBound).contains(wet),palette[13]==0,
              (0...1).contains(palette[14]),(0...1).contains(palette[15]),
              w[0].w==0,abs(w[0].x)<=10_000_000,abs(w[0].y)<=100_000,abs(w[0].z)<=10_000_000,
              w[1]==row(0),w[2]==row(3),w[3]==row(6),w[4] == .zero,w[5]==row(9),
              (0..<4).allSatisfy({abs(w[6][$0])<=10_000_000}),w[7]==SIMD4(0.64,10.6,0,0),w[8] == .zero,
              (0...1).contains(w[9].x),w[9].y==0,w[9].z==0,w[9].w==0,w[10] == .zero,w[11] == .zero,
              (0...1_000_000).contains(w[12].x),(0...1_000_000).contains(w[12].y),w[12].z==wet,w[12].w==0,
              w[13]==SIMD4(305.76,660.04,palette[14],0),w[14]==SIMD4(0,0,0,38),w[15] == .zero else{throw CityHeliosProductMaterialErrorX44.palette}
        let legacy=[170,171,188,189].contains(owner)
        let old:CityStockTerrainUniforms?
        do {
            old=try CityStockTerrainUniforms.clearHeliosFourTileChase(w.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:x,sourceZ:z)
        }catch CityStockTerrainError.unsupported{old=nil}
        guard (old != nil)==legacy,old.map({$0.vectors==w}) ?? true else{throw CityHeliosProductMaterialErrorX44.palette}
        scopeID=owner;words=w;self.palette=palette;oldTypedABI=old
        if wet>0.15{band = .activeCaustic}
        else if wet>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged{band = .overHistoricalEnvelope}
        else{band = legacy ? .legacyFourTile:.expandedBelowHistoricalEnvelope}
    }
    /// A legacy diagnostic ABI remains available only through the original
    /// successful four-tile constructor. It is NOT a composited draw lease.
    func existingEncoderABIForDiagnostic()throws->CityStockTerrainUniforms {
        guard let oldTypedABI else{throw CityHeliosProductMaterialErrorX44.legacyEncoderUnavailable}
        return oldTypedABI
    }
    /// Controlled original stationary source lane stays a numeric proof,
    /// not an actual Stage, camera owner, material frame or encoder permit.
    static func controlledProof(world:CityAdvancedChaseWorld,x:Double,z:Double,bearing:Double)throws->Self {
        let source=try CityHeliosControlledSourceView.sample(world:world,x:x,z:z,bearing:bearing)
        return try .init(x:x,z:z,palette:source.palette,derived:source.words)
    }
}

struct CityHeliosProductMaterialFrameX44 {
    let id:UUID
    let camera:CityAdvancedChaseFrame
    let sourceClock,sourceTideTime:Double
    let material:CityHeliosProductMaterialX44
    fileprivate let owner:UUID
    fileprivate init(owner:UUID,camera:CityAdvancedChaseFrame,sourceClock:Double,sourceTideTime:Double,material:CityHeliosProductMaterialX44){
        self.owner=owner;self.camera=camera;self.sourceClock=sourceClock;self.sourceTideTime=sourceTideTime;self.material=material;id=UUID()
    }
    var productionAvailable:Bool {false}
}

/// Created exactly once by the X43 actual same-Stage source bridge for its
/// own camera. No independent physical session, timer or raw source input.
/// The Stage rechecks actual interval/run/epoch/readout as well as this
/// owner's current camera gate before exposing a structural receipt.
@MainActor final class CityHeliosProductMaterialOwnerX44 {
    private weak var camera:CityAdvancedChaseCamera?
    private let id=UUID(),initialContinuity:UUID
    private var current:CityHeliosProductMaterialFrameX44?
    private var clock=0.0,lastIndex:UInt64?,lastCamera:UUID?,lastTick:Int?,lastTime:Double?
    private var retired=false,busy=false
    init(camera:CityAdvancedChaseCamera){self.camera=camera;initialContinuity=camera.initialSourceContinuity}
    func retire()throws {
        guard !busy else{throw CityHeliosProductMaterialErrorX44.nested}
        current=nil;camera=nil;retired=true
    }
    /// Only actual accepted typed current camera source is consumed. The
    /// X43 raw structural words are not an input; compare them separately.
    func sample(_ requested:CityAdvancedChaseFrame)throws->CityHeliosProductMaterialFrameX44? {
        guard !retired else{throw CityHeliosProductMaterialErrorX44.retired}
        guard !busy else{throw CityHeliosProductMaterialErrorX44.nested}
        guard let camera else{current=nil;return nil}
        busy=true;defer{busy=false}
        return try camera.withAccepted(requested){actual in
            guard lastCamera != actual.id else{throw CityHeliosProductMaterialErrorX44.discontinuous}
            let pose=actual.pose.pose,s=pose.snapshot,p=s.pose,b=p.body,eye=actual.view.eye,t=actual.terrainInput,dt=actual.displaySeconds
            let next=clock+dt,tide=p.time*0.31
            guard actual.sourceContinuity==initialContinuity,
                  lastIndex.map({$0<UInt64.max && actual.presentationIndex==$0+1}) ?? (actual.presentationIndex==0 && actual.resetView && dt==0),
                  dt.isFinite,(0...0.1).contains(dt),lastCamera != nil || dt==0,
                  s.ticks>=0,lastTick.map({s.ticks >= $0}) ?? true,p.time.isFinite,p.time>=0,lastTime.map({p.time >= $0 && (lastTick != s.ticks || p.time == $0)}) ?? true,
                  s.trafficHistory != nil,s.recoveryWarp != nil,!b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,
                  (0...1).contains(pose.braking),t.x==b.x,t.z==b.z,t.tick==s.ticks,t.width==actual.width,t.height==actual.height,t.eye==[eye.x,eye.y,eye.z],t.reach==305.76,
                  next.isFinite,next<=1_000_000,tide.isFinite,tide<=1_000_000 else{throw CityHeliosProductMaterialErrorX44.discontinuous}
            // Consume exactly once. A source-material rejection cannot be
            // replayed later or silently reset the source clock.
            current=nil;lastIndex=actual.presentationIndex;lastCamera=actual.id;lastTick=s.ticks;lastTime=p.time;clock=next
            let v=try CityHeliosControlledSourceView.x43SourcePaletteWords(x:b.x,z:b.z),m=pose.sprung,y=0.680/2+0.690/2,z=2.230/2+2.228/2
            let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))
            // Semantic derivation from original camera/physical owner and
            // original scoped palette, not from X43 materialWords or tape.
            let words:[SIMD4<Float>]=[SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),0),SIMD4(v[0],v[1],v[2],0),SIMD4(v[3],v[4],v[5],0),SIMD4(v[6],v[7],v[8],0),.zero,SIMD4(v[9],v[10],v[11],0),lamp,
                SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,SIMD4(Float(pose.braking),0,0,0),.zero,.zero,SIMD4(Float(next),Float(tide),v[12],v[13]),SIMD4(305.76,660.04,v[14],0),SIMD4(0,0,0,38),.zero]
            let material=try CityHeliosProductMaterialX44(x:b.x,z:b.z,palette:v,derived:words)
            let frame=CityHeliosProductMaterialFrameX44(owner:id,camera:actual,sourceClock:next,sourceTideTime:tide,material:material)
            current=frame;return frame
        }
    }
    func accepted(for requested:CityAdvancedChaseFrame)throws->CityHeliosProductMaterialFrameX44? {
        guard !busy else{throw CityHeliosProductMaterialErrorX44.nested}
        guard !retired,let camera,let current,current.camera.id==requested.id else{return nil}
        busy=true;defer{busy=false}
        return try camera.withAccepted(requested){actual in actual.id==current.camera.id ? current:nil} ?? nil
    }
    func accepts(_ frame:CityHeliosProductMaterialFrameX44)throws->Bool {
        guard frame.owner==id else{return false}
        return try accepted(for:frame.camera)?.id==frame.id
    }
}
