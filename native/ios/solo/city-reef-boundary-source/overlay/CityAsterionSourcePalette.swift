import Foundation

/// Exact original clear atmosphere math for the sealed 36-owner physical
/// domain, independent of GPU admission. This is not a render receipt:
/// terrain, effective appearance, wet raster and shared renderer remain gated.
enum CityAsterionSourcePalette {
    enum Failure:Error {case scope,invalid}
    enum Band {case belowHistorical,overHistorical,caustic,abyss}
    struct Value {
        let owner:Int,words:[Float],masks:[Double],band:Band
    }
    private static let colours:[[UInt32]]=[
        [0x492484,0xff9ede,0xdc8bff,0x502779],[0x03082c,0x1385b0,0x62faff,0x075678],[0x260d60,0xcf478f,0xfe91d5,0x271f59],
        [0x23488c,0xffc398,0xffde88,0xc78770],[0x361374,0xff739b,0x7dffe7,0x48254e],[0x0d0e41,0x794ada,0x79d4ff,0x26255f],
        [0x111949,0x8263a8,0xff9973,0x272748],[0x6034a3,0xff9579,0xffcd8b,0xc16b7c],[0x080422,0x49266f,0xd7b4ff,0x351847]]
    private static let base=colours.map{$0.map(rgb)}
    private static let quarter:[[SIMD3<Double>]]=[[0x101947,0x829dcf,0xffcf78,0xc0d6ed],[0x181044,0x478880,0xff99ca,0x115358],[0x160e39,0xcf573e,0xffcb70,0x61365a]].map{($0 as [UInt32]).map(rgb)}
    private struct Biome {let x,z,night:Double;let palette:[SIMD3<Double>]}
    private static let biomes:[Biome]=[
        .init(x:-840,z:-660,night:0.84,palette:[0x241241,0x596ea0,0xffab78,0x176659].map(rgb)),
        .init(x:-840,z:60,night:1,palette:[0x160849,0x6462cb,0x96fff1,0x664a91].map(rgb)),
        .init(x:-840,z:780,night:0.92,palette:[0x210b39,0xf45949,0xffb665,0x933447].map(rgb)),
        .init(x:0,z:-900,night:1,palette:[0x040829,0x1747a2,0xec96ff,0x136398].map(rgb))]
    private struct Pocket{let x,z,rx,rz:Double;let palette:[SIMD3<Double>]}
    private static let pockets:[Pocket]=[
        .init(x:840,z:-960,rx:150,rz:105,palette:[0x28384e,0x59818d,0xc0f4eb,0x537884].map(rgb)),
        .init(x:840,z:240,rx:115,rz:125,palette:[0x2a2332,0xa16a4e,0xffcb76,0x6a513e].map(rgb)),
        .init(x:720,z:720,rx:110,rz:195,palette:[0x21243c,0x61718f,0xcdc6ff,0x767d94].map(rgb))]
    private static let wetBase:[Double]=[0.37,0,0,0,0,0.21,0,0,0.77]
    private static let nightBase:[Double]=[0,1,1,0,0,1,1,0,1]
    private static let tau=Double.pi*2/2160
    private static func rgb(_ c:UInt32)->SIMD3<Double>{SIMD3(Double(c>>16)/255,Double(c>>8&255)/255,Double(c&255)/255)}
    private static func clamp(_ n:Double)->Double {max(0,min(1,n))}
    private static func curve(_ n:Double)->Double{let t=clamp(n);return t*t*(3-2*t)}
    private static func axis(_ x:Double)->Double{abs(x)<=480 ? x/480:(x<0 ? -1:1)*(1+0.5*(abs(x)-480)/(1080-480))}
    private static func wrap(_ x:Double)->Double{CityTileGrid.wrap(x)}
    private static func mix(_ a:SIMD3<Double>,_ b:SIMD3<Double>,_ t:Double)->SIMD3<Double>{a+(b-a)*t}
    static func sample(snapshot:CitySessionSnapshot)throws->Value {
        guard snapshot.trafficHistory != nil,snapshot.recoveryWarp != nil else{throw Failure.scope}
        let b=snapshot.pose.body
        return try sample(x:b.x,z:b.z)
    }
    /// Coordinate-only source probe is not a Stage or a draw authorization.
    static func sample(x:Double,z:Double)throws->Value {
        guard x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z),
              let id=try? CityTileGrid.owner(x,z),CityTileGrid.asterionSceneIDs.contains(id) else{throw Failure.scope}
        return try evaluate(x:x,z:z,owner:id)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    static func observed91(readout:CityStageReadout,scope:CityObserved91ReefSourceScope)throws->Value {
        let id=try scope.owner(readout),b=readout.snapshot.pose.body
        return try evaluate(x:b.x,z:b.z,owner:id)
    }
    #endif
    private static func evaluate(x:Double,z:Double,owner id:Int)throws->Value {
        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)
        let wz=51*sin(x*tau*2+1.4)+14*cos((z*4-x*5)*tau)
        func influence(_ cx:Double,_ cz:Double,_ rx:Double=220,_ rz:Double=286)->Double{
            let dx=wrap(x-cx),dz=wrap(z-cz)
            if abs(dx)>rx+43 || abs(dz)>rz+43{return 0}
            let u=(dx+0.53*wx)/rx,v=(dz+0.56*wz)/rz
            return curve((1-u*u-v*v)*1.51)
        }
        let ax=axis(wrap(x+wx)),az=axis(wrap(z+wz)),col=Int(floor(ax)),row=Int(floor(az))
        let fx=curve((ax-Double(col)-0.105)/(0.895-0.105)),fz=curve((az-Double(row)-0.105)/(0.895-0.105))
        var blend=[SIMD3<Double>](repeating:.zero,count:4),wet=0.0,night=0.0
        for i in 0..<4{
            let n=(col+i%2+4)%3+3*((row+(i>>1)+4)%3)
            let w=(i%2 != 0 ? fx:1-fx)*(i>1 ? fz:1-fz)
            for j in 0..<4{blend[j]+=base[n][j]*w}
            wet+=w*wetBase[n];night+=w*nightBase[n]
        }
        let q=(Int(floor((z+660)/720+0.5))%3+3)%3
        let strength=influence(900,-660+720*Double(q),238,270)
        var masks=[strength]
        if strength>0{for j in 0..<4{blend[j]=mix(blend[j],quarter[q][j],strength)}}
        for b in biomes{
            let f=influence(b.x,b.z);masks.append(f)
            if f>0{for j in 0..<4{blend[j]=mix(blend[j],b.palette[j],f)};night+=(b.night-night)*f}
        }
        for b in pockets{
            let dx=wrap(x-b.x),dz=wrap(z-b.z),a=dx/b.rx,c=dz/b.rz
            let f=abs(dx)>=b.rx || abs(dz)>=b.rz ? 0:curve((1-a*a-c*c)*1.24)
            masks.append(f)
            if f>0{for j in 0..<4{blend[j]=mix(blend[j],b.palette[j],f*0.85)}}
        }
        let u=abs(wrap(x))-352+32,v=abs(wrap(z+840))-550+32
        let depth=1-curve((hypot(max(u,0),max(v,0))+min(max(u,v),0)-32+20)/25)
        masks.append(depth)
        blend[1]=mix(blend[1],rgb(0x085d86),depth*0.84)
        wet=max(wet,depth)
        let dusk=0.34+0.66*night
        let zenith=blend[0]*(0.54-0.18*dusk),f=blend[1]
        let haze=SIMD3(f.x*(0.52-0.26*dusk)+0.014,f.y*(0.36-0.10*dusk)+0.025,f.z*(0.50-0.14*dusk)+0.085)
        let accent=blend[2],ground=blend[3]*(0.64-0.17*dusk)
        let words=[zenith.x,zenith.y,zenith.z,haze.x,haze.y,haze.z,accent.x,accent.y,accent.z,ground.x,ground.y,ground.z,wet,depth,dusk,clamp(wet*1.24)].map(Float.init)
        guard words.allSatisfy({$0.isFinite && (0...1).contains($0)}),masks.allSatisfy({$0.isFinite && (0...1).contains($0)}) else{throw Failure.invalid}
        let band:Band=depth>0 ? .abyss:Float(wet)>0.15 ? .caustic:Float(wet)>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged ? .overHistorical:.belowHistorical
        return .init(owner:id,words:words,masks:masks,band:band)
    }
}
