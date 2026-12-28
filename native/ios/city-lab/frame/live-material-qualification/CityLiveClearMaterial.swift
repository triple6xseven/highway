import Foundation

#if HIGHWAY_CITY_CHASE_VIEW
/// Inactive original fixed mobile Eco clear, reduced-motion material lane.
/// No extra sky renderer, physics, state import, climate or quality owner.
enum CityLiveClearMaterialError:Error,Equatable {case retired,invalidSample,duplicateSample,unsupportedRegion,unsupportedMaterial}
/// A fresh stage must explicitly select the newly proven region envelope.
/// The historical finite sampled lane remains the default; no live change
/// of qualification, automatic fallback, or implicit broader admission.
enum CityLiveClearMaterialQualification:Equatable {
    case sampledChase,canonicalFourTileChase
}

/// These are the *actual source sky inputs*, not an approximation of its
/// rendered dome, cloud shader, particles, sky geometry or a color texture.
struct CityLiveClearSky {
    let zenith,haze,accent,groundTint:SIMD3<Float>
    let submerged,abyss,twilight,magic:Float
    let clock,tideTime:Float
    let eye:SIMD3<Float>
}
struct CityLiveClearMaterialFrame {
    let id,viewID:UUID
    let tick:Int
    let qualification:CityLiveClearMaterialQualification
    let sourceClock,sourceTideTime:Double
    let sky:CityLiveClearSky
    let uniform:CityStockTerrainUniforms
    var rawUniform:[[Float]] {uniform.vectors.map{[$0.x,$0.y,$0.z,$0.w]}}
    fileprivate let owner:UUID
    // Copy only the current view ID/tick and small material values. A
    // retained diagnostic receipt does not retain a world window or plan.
    fileprivate init(id:UUID,view:CitySharedChaseView,owner:UUID,qualification:CityLiveClearMaterialQualification,sourceClock:Double,sourceTideTime:Double,sky:CityLiveClearSky,uniform:CityStockTerrainUniforms) {
        self.id=id;self.viewID=view.id;self.owner=owner;self.tick=view.cameraFrame.pose.snapshot.ticks
        self.qualification=qualification;self.sourceClock=sourceClock;self.sourceTideTime=sourceTideTime;self.sky=sky;self.uniform=uniform
    }
}

/// The exact source region/palette scalar path. The source outlying masks
/// provably contribute zero in this four-tile canonical region: x[-120,120)
/// and z[0,240). No general City biome/quarter/pocket/reef port or wrapping
/// beyond this source qualification. The original source JS oracle checks
/// all genuine trajectories and a dense 3m lattice including seam edges.
private enum CityLiveClearPalette {
    private static let colours:[[UInt32]]=[
        [0x492484,0xff9ede,0xdc8bff,0x502779], [0x03082c,0x1385b0,0x62faff,0x075678], [0x260d60,0xcf478f,0xfe91d5,0x271f59],
        [0x23488c,0xffc398,0xffde88,0xc78770], [0x361374,0xff739b,0x7dffe7,0x48254e], [0x0d0e41,0x794ada,0x79d4ff,0x26255f],
        [0x111949,0x8263a8,0xff9973,0x272748], [0x6034a3,0xff9579,0xffcd8b,0xc16b7c], [0x080422,0x49266f,0xd7b4ff,0x351847]
    ]
    private static let palette=colours.map{$0.map{rgb($0)}}
    private static let waterTint:[Double]=[0.37,0,0,0,0,0.21,0,0,0.77]
    private static let moonlight:[Double]=[0,1,1,0,0,1,1,0,1]
    private static func rgb(_ c:UInt32)->SIMD3<Double>{SIMD3(Double(c>>16)/255,Double(c>>8&255)/255,Double(c&255)/255)}
    private static func unit(_ n:Double)->Double{Swift.max(0,Swift.min(1,n))}
    private static func smooth(_ a:Double,_ b:Double,_ n:Double)->Double{let t=unit((n-a)/(b-a));return t*t*(3-2*t)}
    private static func skyAxis(_ x:Double)->Double {abs(x)<=480 ? x/480:(x<0 ? -1:1)*(1+0.5*(abs(x)-480)/(1080-480))}
    struct Value {
        let zenith,haze,accent,groundTint:SIMD3<Double>
        let submerged,abyss,twilight,magic:Double
        var words:[Float] { [zenith.x,zenith.y,zenith.z,haze.x,haze.y,haze.z,accent.x,accent.y,accent.z,groundTint.x,groundTint.y,groundTint.z,submerged,abyss,twilight,magic].map(Float.init) }
    }
    static func sample(x:Double,z:Double)throws->Value {
        guard x.isFinite,z.isFinite,x>=(-120),x<120,z>=0,z<240 else{throw CityLiveClearMaterialError.unsupportedRegion}
        let tau=Double.pi*2/2160
        // Preserve the actual source order of city/biomes.js warp and
        // city/air.js skyAxis, weights, vector accumulation and dusk grade.
        let warpX=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)
        let warpZ=51*sin(x*tau*2+1.4)+14*cos((z*4-x*5)*tau)
        let ax=skyAxis(CityTileGrid.wrap(x+warpX)),az=skyAxis(CityTileGrid.wrap(z+warpZ))
        let col0=Int(floor(ax)),row0=Int(floor(az)),fx=smooth(0.105,0.895,ax-Double(col0)),fz=smooth(0.105,0.895,az-Double(row0))
        var blend=[SIMD3<Double>](repeating:.zero,count:4),wet=0.0,night=0.0
        for i in 0..<4 {
            let n=(col0+i%2+4)%3+3*((row0+(i>>1)+4)%3)
            let w=(i%2 != 0 ? fx:1-fx)*(i>1 ? fz:1-fz)
            for j in 0..<4 {blend[j]+=palette[n][j]*w}
            wet+=w*waterTint[n];night+=w*moonlight[n]
        }
        // All original quarter and biome influence bounds and scenic pocket
        // ellipses pretest outside this canonical region; no active source
        // mask contributions or substituted palette. Reef depth is still
        // evaluated by the exact original signed rounded-rectangle rule.
        let a=abs(CityTileGrid.wrap(x))-352+32,b=abs(CityTileGrid.wrap(z+840))-550+32
        let reef=hypot(Swift.max(a,0),Swift.max(b,0))+Swift.min(Swift.max(a,b),0)-32
        let depth=1-smooth(-20,5,reef)
        guard depth==0 else{throw CityLiveClearMaterialError.unsupportedMaterial}
        wet=Swift.max(wet,depth)
        let dusk=0.34+0.66*night
        let zenith=blend[0]*(0.54-0.18*dusk)
        let fog=blend[1],haze=SIMD3(fog.x*(0.52-0.26*dusk)+0.014,fog.y*(0.36-0.10*dusk)+0.025,fog.z*(0.50-0.14*dusk)+0.085)
        let groundTint=blend[3]*(0.64-0.17*dusk)
        return .init(zenith:zenith,haze:haze,accent:blend[2],groundTint:groundTint,submerged:wet,abyss:depth,twilight:dusk,magic:unit(wet*1.24))
    }
}

/// One presentation-only owner for the exact actual stage-owned current
/// shared Chase. The enclosing stage supplies the SAME display dt used by
/// its one source camera/pose sample (the camera's private generation does
/// not expose dt). No arbitrary coordinates/clock injection or standalone
/// pose creation. Make one owner for a fresh source scene; camera cuts and
/// pause/resume invalidate a sample, not the live source visual clock.
@MainActor final class CityLiveClearMaterialOwner {
    // The stage owns this genuine shared owner and its resources. We do
    // not keep them alive through a copied material receipt or retired lane.
    private weak var shared:CitySharedChaseViewOwner?
    private let id=UUID()
    let qualification:CityLiveClearMaterialQualification
    private struct Current {let frame:CityLiveClearMaterialFrame;let view:CitySharedChaseView}
    private var clock=0.0,lastView:UUID?,lastTick:Int?,lastPhysicalTime:Double?,current:Current?
    private var retired=false
    init(shared:CitySharedChaseViewOwner,qualification:CityLiveClearMaterialQualification = .sampledChase){self.shared=shared;self.qualification=qualification}
    var sourceClock:Double {clock}
    func invalidateFrame(){current=nil}
    func retire(){retired=true;current=nil;shared=nil}
    /// A valid actual source presentation interval is consumed once, even
    /// when its genuine palette lies outside the qualified material band.
    /// Such a sample publishes no uniform or fallback. Invalid/stale/foreign
    /// view or time never consumes any interval and never affects physics.
    func sample(view:CitySharedChaseView,displaySeconds dt:Double)throws->CityLiveClearMaterialFrame? {
        guard !retired else{throw CityLiveClearMaterialError.retired}
        // Old foreign/stale capabilities cannot turn malformed timing into
        // a current-stage material refusal.
        guard let shared else{current=nil;return nil}
        guard let accepted=try shared.withAccepted(view,width:view.width,height:view.height,{$0})else{return nil}
        guard dt.isFinite,(0...0.1).contains(dt),lastView != nil || dt==0 else{throw CityLiveClearMaterialError.invalidSample}
        guard accepted.id != lastView else{throw CityLiveClearMaterialError.duplicateSample}
        let pose=accepted.cameraFrame.pose,snapshot=pose.snapshot,p=snapshot.pose,b=p.body,tick=snapshot.ticks
        let tide=p.time*0.31,nextClock=clock+dt
        guard tick>=0,lastTick.map({tick >= $0}) ?? true, p.time.isFinite,p.time>=0,
              lastPhysicalTime.map({p.time >= $0 && (lastTick != tick || p.time == $0)}) ?? true,
              tide<=1_000_000,nextClock.isFinite,nextClock<=1_000_000,
              accepted.plan.tileIDs==CityTileGrid.scopeIDs,!b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,
              (0...1).contains(pose.braking) else{throw CityLiveClearMaterialError.invalidSample}
        // Consume a genuine valid presentation interval independently of
        // GPU submission. Never re-use a rejected source material sample.
        lastView=accepted.id;lastTick=tick;lastPhysicalTime=p.time;clock=nextClock;current=nil
        let colour=try CityLiveClearPalette.sample(x:b.x,z:b.z)
        let maximum=qualification == .canonicalFourTileChase ? CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged:CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged
        guard Float(colour.submerged)<=maximum else{throw CityLiveClearMaterialError.unsupportedMaterial}
        let eye=accepted.eye,m=pose.sprung
        // Actual original shape31 `illumination.js::lampAnchor`. The source
        // makeCar neutral body mesh world matrix is exactly identity; the
        // qualified sprung model is therefore the actual moved source mesh.
        let lampY=0.680/2+0.690/2,lampZ=2.230/2+2.228/2
        let lamp=SIMD4(Float(m.position.x+lampY*m.up.x+lampZ*m.back.x),Float(m.position.z+lampY*m.up.z+lampZ*m.back.z),Float(m.right.x),Float(m.right.z))
        let spread=SIMD4<Float>(Float(0.520/2+0.760/2),10.6,0,0)
        func f(_ a:SIMD3<Double>)->SIMD3<Float>{SIMD3(Float(a.x),Float(a.y),Float(a.z))}
        func row(_ a:SIMD3<Float>)->SIMD4<Float>{SIMD4(a.x,a.y,a.z,0)}
        let zenith=f(colour.zenith),haze=f(colour.haze),accent=f(colour.accent),groundTint=f(colour.groundTint)
        // Actual fixed source iOS mobile Eco, saved default Auto visibility
        // with adaptiveQuality explicitly disabled, pressure zero, original
        // default simple reflections and player shadow off, PC and optics
        // off, grounded reduced source (no rain/choir/court effects).
        let factor=0.08,reach=292+172*factor,horizon=Swift.min(680,643+213*factor)
        let vectors:[SIMD4<Float>]=[
            SIMD4(eye.x,eye.y,eye.z,0),row(zenith),row(haze),row(accent),.zero,row(groundTint),lamp,spread,.zero,
            SIMD4(Float(pose.braking),0,0,0),.zero,.zero,
            SIMD4(Float(nextClock),Float(tide),Float(colour.submerged),Float(colour.abyss)),
            SIMD4(Float(reach),Float(horizon),Float(colour.twilight),0),SIMD4(0,0,0,38),.zero
        ]
        let words=vectors.map{[$0.x,$0.y,$0.z,$0.w]}
        let uniform:CityStockTerrainUniforms
        switch qualification {
        case .sampledChase:uniform=try CityStockTerrainUniforms.clearHeliosChase(words)
        case .canonicalFourTileChase:uniform=try CityStockTerrainUniforms.clearHeliosFourTileChase(words,sourceX:b.x,sourceZ:b.z)
        }
        let sky=CityLiveClearSky(zenith:zenith,haze:haze,accent:accent,groundTint:groundTint,submerged:Float(colour.submerged),abyss:Float(colour.abyss),twilight:Float(colour.twilight),magic:Float(colour.magic),clock:Float(nextClock),tideTime:Float(tide),eye:eye)
        let frame=CityLiveClearMaterialFrame(id:UUID(),view:accepted,owner:id,qualification:qualification,sourceClock:nextClock,sourceTideTime:tide,sky:sky,uniform:uniform)
        current = .init(frame:frame,view:accepted);return frame
    }
    /// A retained material frame is not authority after the joined stage
    /// view changes. Synchronous rechecks, no sampling or clock mutation.
    func withAccepted<T>(_ frame:CityLiveClearMaterialFrame,_ body:(CityLiveClearMaterialFrame)throws->T)throws->T? {
        guard !retired else{return nil}
        guard let shared else{current=nil;return nil}
        guard frame.owner==id,let current,current.frame.id==frame.id,
              try shared.withAccepted(current.view,width:current.view.width,height:current.view.height,{_ in true})==true else{return nil}
        return try body(current.frame)
    }
    #if HIGHWAY_CITY_LIVE_MATERIAL_HOST_ONLY
    // Independent source-wide scalar qualification only. No app entrypoint
    // can supply arbitrary positions or construct a drawing receipt here.
    static func paletteForHost(x:Double,z:Double)throws->[Float] {try CityLiveClearPalette.sample(x:x,z:z).words}
    #endif
}
#endif
