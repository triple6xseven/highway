import Foundation

// X37 source math candidate; deliberately separate from live typed ownership.
// Scalar from X32 exact legacy source, scoped to proven no-mask 13 tile domain.
// Existing palette and material acceptance remain entirely unmodified.
enum CityHeliosSourceViewError:Error,Equatable {case scope,mode,material,unsupportedMaterial}
private enum CityHeliosExpandedPalette {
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
        guard CityHeliosControlledSourceView.owner(x:x,z:z) != nil else{throw CityHeliosSourceViewError.scope}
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
        guard depth==0 else{throw CityHeliosSourceViewError.material}
        wet=Swift.max(wet,depth)
        let dusk=0.34+0.66*night
        let zenith=blend[0]*(0.54-0.18*dusk)
        let fog=blend[1],haze=SIMD3(fog.x*(0.52-0.26*dusk)+0.014,fog.y*(0.36-0.10*dusk)+0.025,fog.z*(0.50-0.14*dusk)+0.085)
        let groundTint=blend[3]*(0.64-0.17*dusk)
        return .init(zenith:zenith,haze:haze,accent:blend[2],groundTint:groundTint,submerged:wet,abyss:depth,twilight:dusk,magic:unit(wet*1.24))
    }
}

/// Controlled stationary source view only, not a live City/appearance lease.
/// No API accepts a caller's material words, camera matrices or pixel claims.
struct CityHeliosControlledSourceView {
    enum MaterialStatus:Equatable {case oldFourTileTypeChecked,belowHistoricalEnvelope,overEnvelope,causticUnqualified}
    enum Lane:Equatable {case stockEcoReducedClear,nightWeather,highQuality,nonReduced,otherVehicle}
    let camera:CityAdvancedChaseMath.Result
    let words:[SIMD4<Float>],palette:[Float]
    let status:MaterialStatus
    let scopeID:Int
    static let sourceWetBound:Float=0.327 // conservative outward bound, not a GPU admission
    static func owner(x:Double,z:Double)->Int?{
        guard x.isFinite,z.isFinite,(-240..<240).contains(x),(-240..<240).contains(z) else{return nil}
        let tile=Int(floor((x+1080)/120))+18*Int(floor((z+1080)/120))
        return CityHeliosFacadeSupplement.expandedIDs.contains(tile) ? tile:nil
    }
    private init(camera:CityAdvancedChaseMath.Result,words:[SIMD4<Float>],palette:[Float],status:MaterialStatus,scopeID:Int){
        self.camera=camera;self.words=words;self.palette=palette;self.status=status;self.scopeID=scopeID
    }
    static func sample(world:CityAdvancedChaseWorld,x:Double,z:Double,bearing:Double,tick:Int=0,lane:Lane = .stockEcoReducedClear)throws->Self{
        guard let id=owner(x:x,z:z) else{throw CityHeliosSourceViewError.scope}
        guard lane == .stockEcoReducedClear,bearing.isFinite,abs(bearing)<=2*Double.pi,tick>=0 else{throw CityHeliosSourceViewError.mode}
        let base=try world.baseHeight(x:x,z:z),camera=try CityAdvancedChaseMath.project(world:world,x:x,z:z,bearing:bearing,base:base,grade:0,dt:0,reset:true,priorBoom:nil,width:896,height:414,reach:305.76,tick:tick)
        let v=try CityHeliosExpandedPalette.sample(x:x,z:z)
        guard v.submerged.isFinite,v.submerged>=0,Float(v.submerged)<=sourceWetBound,v.abyss==0 else{throw CityHeliosSourceViewError.material}
        // Original controlled stationary heading with stock vehicle and no
        // sprung pitch/roll or ride offset. This is not a running chassis
        // pose. See source mesh matrix in SourceMaterial witness.
        let sn=sin(-bearing),cs=cos(-bearing),lampZ=2.230/2+2.228/2
        let lamp=SIMD4(Float(x+lampZ*sn),Float(z+lampZ*cs),Float(cs),Float(-sn))
        func row(_ a:SIMD3<Double>)->SIMD4<Float>{SIMD4(Float(a.x),Float(a.y),Float(a.z),0)}
        let wet=Float(v.submerged),vectors:[SIMD4<Float>]=[row(camera.view.eye),row(v.zenith),row(v.haze),row(v.accent),.zero,row(v.groundTint),lamp,
            SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,.zero,.zero,.zero,SIMD4(0,0,wet,0),SIMD4(305.76,660.04,Float(v.twilight),0),SIMD4(0,0,0,38),.zero]
        let status:MaterialStatus
        if [170,171,188,189].contains(id){
            // Exact old material admission still executes in its own real
            // typed implementation for the old four tiles.
            let check=try CityStockTerrainUniforms.clearHeliosFourTileChase(vectors.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:x,sourceZ:z)
            guard check.vectors==vectors else{throw CityHeliosSourceViewError.material}
            status = .oldFourTileTypeChecked
        }else if wet>0.15{status = .causticUnqualified}
        else if wet>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged{status = .overEnvelope}
        else{status = .belowHistoricalEnvelope}
        return .init(camera:camera,words:vectors,palette:v.words,status:status,scopeID:id)
    }
    /// Structural geometry plan only; requires typed live material, accepted
    /// pose/camera/appearance and epoch at integration. Refuse even host
    /// material-plan preparation where old GPU material was not qualified.
    func boundedPlan(_ pack:CityHeliosFacadeSupplement)throws->CityHeliosFacadeHostPlan{
        guard status == .oldFourTileTypeChecked || status == .belowHistoricalEnvelope else{throw CityHeliosSourceViewError.unsupportedMaterial}
        return try CityHeliosFacadeHostPlan(pack:pack,input:camera.terrainInput,clip:camera.view.clip)
    }
}
