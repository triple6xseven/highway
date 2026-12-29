import Foundation

#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
/// Inactive, fixed-source material lane for only a genuine current advanced
/// stock, grounded Chase and actual Ashley owner. No Stage or app activation.
enum CityAdvancedClearMaterialError:Error,Equatable {case retired,nestedRead,invalidSample,duplicateSample,unsupportedRegion,unsupportedMaterial,unsupportedLook,unsupportedLane}
enum CityAdvancedClearLookLane:Equatable {case stockEcoReducedClear,rain,mist,otherWeather,otherQuality,otherMotion}
struct CityAdvancedClearSky {
    let zenith,haze,accent,groundTint:SIMD3<Float>
    let submerged,abyss,twilight,magic,clock,tideTime:Float
    let eye:SIMD3<Float>
}
struct CityAdvancedClearMaterialFrame {
    let id:UUID
    let camera:CityAdvancedChaseFrame
    let look:ZxcAppearanceSelectionOwner.Snapshot
    let sourceClock,sourceTideTime:Double
    let sky:CityAdvancedClearSky
    let uniform:CityStockTerrainUniforms
    var rawUniform:[[Float]] {uniform.vectors.map{[$0.x,$0.y,$0.z,$0.w]}}
    fileprivate let owner:UUID
    fileprivate init(id:UUID,camera:CityAdvancedChaseFrame,look:ZxcAppearanceSelectionOwner.Snapshot,sourceClock:Double,sourceTideTime:Double,sky:CityAdvancedClearSky,uniform:CityStockTerrainUniforms,owner:UUID){self.id=id;self.camera=camera;self.look=look;self.sourceClock=sourceClock;self.sourceTideTime=sourceTideTime;self.sky=sky;self.uniform=uniform;self.owner=owner}
}

// BEGIN EXACT LEGACY SCALAR (private, sealed copy for source-only isolation).
// Extraction of a common pure core requires owner approval before activation.
private enum CityAdvancedClearPalette {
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
        guard x.isFinite,z.isFinite,x>=(-120),x<120,z>=0,z<240 else{throw CityAdvancedClearMaterialError.unsupportedRegion}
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
        guard depth==0 else{throw CityAdvancedClearMaterialError.unsupportedMaterial}
        wet=Swift.max(wet,depth)
        let dusk=0.34+0.66*night
        let zenith=blend[0]*(0.54-0.18*dusk)
        let fog=blend[1],haze=SIMD3(fog.x*(0.52-0.26*dusk)+0.014,fog.y*(0.36-0.10*dusk)+0.025,fog.z*(0.50-0.14*dusk)+0.085)
        let groundTint=blend[3]*(0.64-0.17*dusk)
        return .init(zenith:zenith,haze:haze,accent:blend[2],groundTint:groundTint,submerged:wet,abyss:depth,twilight:dusk,magic:unit(wet*1.24))
    }
}

// END EXACT LEGACY SCALAR

/// No arbitrary uniforms, world/pose, FOV, dt, look callback, copied snapshot,
/// synthetic weather owner, or second physical simulation. The accepted
/// camera's real display interval and effective current stock Ashley look
/// must agree in the same read. This owner only controls visual clock and
/// receipt. Stage/epoch and GPU terminal ownership remain outside it.
@MainActor final class CityAdvancedClearMaterialOwner {
    private weak var camera:CityAdvancedChaseCamera?
    private weak var appearance:ZxcAppearanceSelectionOwner?
    private let owner=UUID(),initialContinuity:UUID
    private var clock=0.0,lastCamera:UUID?,lastIndex:UInt64?,lastTick:Int?,lastTime:Double?,current:CityAdvancedClearMaterialFrame?
    private var retired=false,busy=false
    init(camera:CityAdvancedChaseCamera,appearance:ZxcAppearanceSelectionOwner){self.camera=camera;self.appearance=appearance;initialContinuity=camera.initialSourceContinuity}
    var sourceClock:Double {clock}
    private func stock(_ snapshot:ZxcAppearanceSelectionOwner.Snapshot)->Bool {snapshot.prepared.descriptor.vehicleID==31 && snapshot.prepared.descriptor.equipped == .stock}
    func acceptsLook(_ snapshot:ZxcAppearanceSelectionOwner.Snapshot)->Bool {!retired && stock(snapshot) && appearance?.accepts(snapshot)==true}
    func invalidateFrame()throws {guard !busy else{throw CityAdvancedClearMaterialError.nestedRead};current=nil}
    func retire()throws {try invalidateFrame();retired=true;camera=nil;appearance=nil}
    /// A valid source presentation interval is consumed once, even when
    /// authentic region or current effective appearance cannot be drawn in
    /// this qualification. Invalid/foreign/stale camera or explicitly
    /// mismatched lane cannot advance this clock or invalidate today's frame.
    func sample(_ requested:CityAdvancedChaseFrame,lane:CityAdvancedClearLookLane = .stockEcoReducedClear)throws->CityAdvancedClearMaterialFrame? {
        guard !busy else{throw CityAdvancedClearMaterialError.nestedRead};guard !retired else{throw CityAdvancedClearMaterialError.retired}
        guard let camera,let appearance else{current=nil;return nil}
        busy=true;defer{busy=false}
        return try camera.withAccepted(requested){accepted -> CityAdvancedClearMaterialFrame? in
            guard lane == .stockEcoReducedClear else{throw CityAdvancedClearMaterialError.unsupportedLane}
            let pose=accepted.pose.pose,s=pose.snapshot,p=s.pose,b=p.body,t=accepted.terrainInput,eye=accepted.view.eye,dt=accepted.displaySeconds
            let reach=292+172*0.08,next=clock+dt,tide=p.time*0.31
            guard lastCamera != accepted.id else{throw CityAdvancedClearMaterialError.duplicateSample}
            // Source display clock starts with the camera's FIRST actual
            // accepted interval, not any later zero-dt/Recover/reselected view.
            // Every accepted source interval must be consumed exactly once;
            // skipped or failed camera continuity cannot be inferred later.
            guard accepted.sourceContinuity==initialContinuity,
                  lastIndex.map({$0<UInt64.max && accepted.presentationIndex==$0+1}) ?? (accepted.presentationIndex==0 && dt==0),
                  dt.isFinite,(0...0.1).contains(dt),lastCamera != nil || dt==0,
                  s.ticks>=0,lastTick.map({s.ticks >= $0}) ?? true,p.time.isFinite,p.time>=0,lastTime.map({p.time >= $0 && (lastTick != s.ticks || p.time == $0)}) ?? true,
                  s.trafficHistory != nil,s.recoveryWarp != nil,!b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,
                  (0...1).contains(pose.braking),t.x==b.x,t.z==b.z,t.tick==s.ticks,t.width==accepted.width,t.height==accepted.height,t.eye==[eye.x,eye.y,eye.z],t.reach==reach,
                  next.isFinite,next<=1_000_000,tide.isFinite,tide<=1_000_000 else{throw CityAdvancedClearMaterialError.invalidSample}
            // Fixed-session clear/stock support kernels enforce their actual
            // physical scope; they do not have a mutable weather field. This
            // lane never admits arbitrary external atmosphere uniforms. A
            // future Stage with independent weather must prove that owner too.
            lastCamera=accepted.id;lastIndex=accepted.presentationIndex;lastTick=s.ticks;lastTime=p.time;clock=next;current=nil
            guard let look=appearance.capture(),stock(look) else{throw CityAdvancedClearMaterialError.unsupportedLook}
            return try appearance.withAccepted(look){_,prepared in
                guard prepared.descriptor==look.prepared.descriptor else{throw CityAdvancedClearMaterialError.unsupportedLook}
                let c=try CityAdvancedClearPalette.sample(x:b.x,z:b.z)
                guard Float(c.submerged)<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged else{throw CityAdvancedClearMaterialError.unsupportedMaterial}
                let m=pose.sprung,y=0.680/2+0.690/2,z=2.230/2+2.228/2
                let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))
                let spread=SIMD4<Float>(Float(0.520/2+0.760/2),10.6,0,0)
                func f(_ a:SIMD3<Double>)->SIMD3<Float>{SIMD3(Float(a.x),Float(a.y),Float(a.z))}
                func row(_ a:SIMD3<Float>)->SIMD4<Float>{SIMD4(a.x,a.y,a.z,0)}
                let zenith=f(c.zenith),haze=f(c.haze),accent=f(c.accent),ground=f(c.groundTint),e=f(eye)
                let horizon=Swift.min(680,643+213*0.08)
                let vectors:[SIMD4<Float>]=[row(e),row(zenith),row(haze),row(accent),.zero,row(ground),lamp,spread,.zero,SIMD4(Float(pose.braking),0,0,0),.zero,.zero,
                     SIMD4(Float(next),Float(tide),Float(c.submerged),Float(c.abyss)),SIMD4(Float(reach),Float(horizon),Float(c.twilight),0),SIMD4(0,0,0,38),.zero]
                let uniform=try CityStockTerrainUniforms.clearHeliosFourTileChase(vectors.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:b.x,sourceZ:b.z)
                let sky=CityAdvancedClearSky(zenith:zenith,haze:haze,accent:accent,groundTint:ground,submerged:Float(c.submerged),abyss:Float(c.abyss),twilight:Float(c.twilight),magic:Float(c.magic),clock:Float(next),tideTime:Float(tide),eye:e)
                let frame=CityAdvancedClearMaterialFrame(id:UUID(),camera:accepted,look:look,sourceClock:next,sourceTideTime:tide,sky:sky,uniform:uniform,owner:owner)
                current=frame;return frame
            }
        } ?? nil
    }
    /// Hold both actual owners' read gates; a callback cannot equip, retire
    /// or re-sample either through this owner. As Stage physics may still
    /// change outside our authority, recheck both gates after the callback
    /// before returning a prepared object. This is not a GPU submission gate.
    func withAccepted<T>(_ requested:CityAdvancedClearMaterialFrame,_ read:(CityAdvancedClearMaterialFrame)throws->T)throws->T? {
        guard !busy else{throw CityAdvancedClearMaterialError.nestedRead};guard !retired else{return nil}
        guard let camera,let appearance else{current=nil;return nil}
        guard requested.owner==owner,let stable=current,stable.id==requested.id,acceptsLook(stable.look)else{return nil}
        busy=true;defer{busy=false}
        let admitted:T?? = try camera.withAccepted(stable.camera){actual -> T? in
            guard actual.id==stable.camera.id else{return nil}
            return try appearance.withAccepted(stable.look){_,_ in try read(stable)}
        }
        guard let result=admitted ?? nil,current?.id==stable.id,acceptsLook(stable.look),try camera.withAccepted(stable.camera,{_ in true})==true else{return nil}
        return result
    }
    #if HIGHWAY_CITY_ADVANCED_LOOK_HOST_ONLY
    // Test-only scalar projection. It mints no source/camera/material receipt.
    static func paletteForHost(x:Double,z:Double)throws->[Float]{try CityAdvancedClearPalette.sample(x:x,z:z).words}
    #endif
}
#endif
