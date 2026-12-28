import Foundation
import CryptoKit
import simd

@main enum ZxcBodyPresentationChecks {
    struct Failure:Error {let message:String}
    struct Oracle:Decodable {
        struct Row:Decodable {let arch:Int;let angle:Double;let matrices:[[Double]];let centers:[[Double]]}
        struct SpinRow:Decodable {
            let arch:Int
            let angle,frontSpin,rearSpin:Double
            let matrices:[[Double]],centers:[[Double]]
        }
        let rows:[Row],spinRows:[SpinRow]
        let stockBodySHA256,withoutWingSHA256:String
    }
    static func check(_ yes:@autoclosure ()->Bool,_ message:String)throws {if !yes(){throw Failure(message:message)}}
    static func hash(_ indices:[UInt32])->String {
        let data=indices.withUnsafeBufferPointer{Data(buffer:$0)}
        return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
    }
    static func values(_ m:simd_float4x4)->[Float]{
        [m.columns.0,m.columns.1,m.columns.2,m.columns.3].flatMap{[$0.x,$0.y,$0.z,$0.w]}
    }
    static func matrix(_ v:[Double])->simd_float4x4 {
        func column(_ i:Int)->SIMD4<Float>{SIMD4(Float(v[i]),Float(v[i+1]),Float(v[i+2]),Float(v[i+3]))}
        return simd_float4x4(columns:(column(0),column(4),column(8),column(12)))
    }
    static func main()throws {
        let args=CommandLine.arguments
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        let base=try ZxcMaterialResource.load(baseURL:URL(fileURLWithPath:args[2]),sidecarURL:URL(fileURLWithPath:args[3]),
            revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        let before=hash(base.opaqueIndices),optics=hash(base.opticalIndices),actual=try ZxcBodyPresentation.winglessBodyIndices(base)
        try check(hash(Array(base.opaqueIndices.prefix(45_948)))==o.stockBodySHA256,"stock body differs")
        try check(hash(actual)==o.withoutWingSHA256 && actual.count==45_600,"actual wing mask differs")
        try check(hash(base.opaqueIndices)==before && hash(base.opticalIndices)==optics,"stock indices or optics mutated")
        let stance=[0.0,0.028,0.067,0.073,0.067]
        let pose=simd_float4x4(simd_quatf(angle:0.31,axis:simd_normalize(SIMD3<Float>(0.6,0.1,0.8))))
        var rolled=pose;rolled.columns.3=SIMD4(16,3,-22,1)
        let vp=simd_float4x4(diagonal:SIMD4(1,2,3,1))
        var maximum=0.0, checked=0, stockCases=0
        try check(o.rows.count==75,"75 source samples")
        for row in o.rows {
            let rack=try ZxcNativeWheelRack(angle:row.angle)
            for transform in [matrix_identity_float4x4,rolled] {
                let u=ZxcMaterialUniforms(viewProjection:vp,model:transform,eyeBrake:SIMD4(0,3,-5,0.7),
                    paint:SIMD4(0.1,0.6,0.3,1),rim:SIMD4(0.2,0.3,0.4,1))
                let s=try ZxcBodyPresentation.widenedWheelUniforms(stance:stance[row.arch],rack:rack,chassis:u)
                if row.arch==0 {try check(s==nil,"stock fast path");stockCases+=1;continue}
                guard let s else{throw Failure(message:"widened wheel plan absent")}
                for (i,w) in [s.frontLeft,s.frontRight,s.rearLeft,s.rearRight].enumerated() {
                    let expected=transform*matrix(row.matrices[i])
                    for (a,b) in zip(values(w.model),values(expected)) {maximum=max(maximum,Double(abs(a-b)))}
                    try check(values(w.viewProjection)==values(vp) && w.eyeBrake==u.eyeBrake && w.paint==u.paint && w.rim==u.rim,"shared frame uniforms changed")
                    // Stock neutral center transformed to the actual relocated
                    // source wheel center: proves opposite sides and rear split.
                    let sign:Float=i%2==0 ? -1:1
                    let center=SIMD4(sign*(i<2 ? 0.849:0.87),0.339,i<2 ? -1.38:1.38,1)
                    let target=row.centers[i]
                    let expectedCenter=transform*SIMD4(Float(target[0]),Float(target[1]),Float(target[2]),1)
                    try check(simd_length(w.model*center-expectedCenter)<0.000005,"wrong visual wheel center")
                    checked+=1
                }
            }
        }
        try check(maximum<0.000004 && checked==480 && stockCases==30,"source matrix acceptance \(maximum)")
        // Actual City pose owner already samples the independent axle
        // phases. Validate the Double local transform before any world
        // matrix or Float32 uniform; never replace the source spin with zero.
        var spinMax=0.0,spinCompared=0,spinStock=0
        try check(o.spinRows.count==450,"450 actual wheel phase rows")
        for row in o.spinRows {
            let rack=try ZxcNativeWheelRack(angle:row.angle)
            let local=try ZxcBodyPresentation.widenedLocalWheels(stance:stance[row.arch],rack:rack,
                frontSpin:row.frontSpin,rearSpin:row.rearSpin)
            if row.arch==0 {try check(local==nil,"stock spin fast path");spinStock+=1;continue}
            guard let local else{throw Failure(message:"missing spin-capable widened transform")}
            for (i,t) in [local.frontLeft,local.frontRight,local.rearLeft,local.rearRight].enumerated() {
                let r=t.axes.right,u=t.axes.up,b=t.axes.back,p=t.translation
                let actual=[r.x,r.y,r.z,0,u.x,u.y,u.z,0,b.x,b.y,b.z,0,p.x,p.y,p.z,1]
                for (a,e) in zip(actual,row.matrices[i]) {spinMax=max(spinMax,abs(a-e))}
                let front=i<2,sign:Double=i%2==0 ? -1:1
                let origin=SIMD3(Double(Float(sign*(front ? 0.849:0.87))),Double(Float(0.339)),
                                 Double(Float(front ? -1.38:1.38)))
                let expected=row.centers[i]
                let center=r*origin.x+u*origin.y+b*origin.z+p
                try check(simd_length(center-SIMD3(expected[0],expected[1],expected[2]))<0.000002,"spin changed wheel center")
                spinCompared+=1
            }
        }
        try check(spinCompared==1440 && spinStock==90 && spinMax<0.000002,"source axle spin parity \(spinMax)")
        for bad in [Double.nan,Double.infinity,2*Double.pi+0.001,-2*Double.pi-0.001] {
            do {
                _=try ZxcBodyPresentation.widenedLocalWheels(stance:0.073,rack:nil,frontSpin:bad,rearSpin:0)
                throw Failure(message:"invalid axle phase accepted")
            }catch ZxcBodyPresentation.Failure.incompatible {}
        }
        let u=ZxcMaterialUniforms(viewProjection:vp,model:rolled,eyeBrake:SIMD4(0,0,0,0),paint:SIMD4(repeating:1),rim:SIMD4(repeating:1))
        for bad in [-0.01,0.04,Double.nan,Double.infinity] {
            do {
                _=try ZxcBodyPresentation.widenedWheelUniforms(stance:bad,rack:nil,chassis:u)
                throw Failure(message:"invalid stance accepted")
            }catch ZxcBodyPresentation.Failure.incompatible {}
        }
        let noRack=try ZxcBodyPresentation.widenedWheelUniforms(stance:0.073,rack:nil,chassis:u)
        let neutral=try ZxcBodyPresentation.widenedWheelUniforms(stance:0.073,rack:ZxcNativeWheelRack(angle:0),chassis:u)
        guard let noRack,let neutral else{throw Failure(message:"missing neutral")}
        try check(values(noRack.frontLeft.model)==values(neutral.frontLeft.model) &&
                  values(noRack.frontRight.model)==values(neutral.frontRight.model) &&
                  values(noRack.rearLeft.model)==values(neutral.rearLeft.model) &&
                  values(noRack.rearRight.model)==values(neutral.rearRight.model),"nil and neutral rack differ")
        print("NATIVE_ZXC_BODY_PRESENTATION_PASS matrices=\(checked) stockFastPaths=\(stockCases) maxError=\(maximum) wingIndices=\(actual.count) negativeStance=4 spinMatrices=\(spinCompared) spinStock=\(spinStock) spinMaxError=\(spinMax) negativeSpin=4")
    }
}
