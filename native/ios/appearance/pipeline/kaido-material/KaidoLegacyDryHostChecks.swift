import Foundation

@main struct KaidoLegacyDryHostChecks {
    static func main()throws {
        precondition(CommandLine.arguments.count==4)
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),out=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let v=try KaidoBaseResource.load(base:base,manifest:out.appendingPathComponent("Kaido.base.manifest.json"),
            body:out.appendingPathComponent("Kaido.body.native.bin"),wheel:out.appendingPathComponent("Kaido.wheel.native.bin"),
            revision:KaidoBaseResource.sourceRevision,vehicleID:1,materialProfile:KaidoBaseResource.materialProfile)
        let oracle=try KaidoDryOracleFile.read(URL(fileURLWithPath:CommandLine.arguments[3]))
        precondition(KaidoDryUniforms.abiValid && KaidoDryProbeInput.abiValid && MemoryLayout<KaidoDryProbeOutput>.stride==48)
        let inputs=try oracle.cases.map{try $0.input()}
        precondition(inputs.count==103)
        let cases=try (0...4).map { arch in
            try v.plan(vehicleID:1,kit:.stock.fitting(arch,at:.arches))
        }
        var rig=0
        for plan in cases {
            for rack in [-0.8552113334772214,0,0.8552113334772214]{
                for phase in [-2.7,0,3.8]{
                    _ = try KaidoDryWheelMatrices(v.wheelMatrices(plan:plan,rack:rack,frontSpin:phase,rearSpin:-phase*0.5))
                    rig+=1
                }
            }
        }
        var refusals=0
        func refuse(_ label:String,_ fn:()throws->Void){
            do{try fn();fatalError("incorrectly admitted "+label)}catch{refusals+=1}
        }
        func params(profile:String=KaidoDryUniforms.Profile.kaido.rawValue,vp:KaidoDryMatrix = .identity,model:KaidoDryMatrix = .identity,
            eye:SIMD3<Float> = SIMD3(1,2,3),braking:Float=0,paint:SIMD3<Float> = KaidoBaseResource.stockPaint,rim:SIMD3<Float> = KaidoBaseResource.stockRims)throws->KaidoDryUniforms{
            try .init(profile:profile,viewProjection:vp,model:model,eye:eye,braking:braking,paint:paint,rim:rim)
        }
        _=try params()
        refuse("period profile"){_ = try params(profile:"zxc.dry.opaque")}
        refuse("unknown profile"){_ = try params(profile:"other")}
        refuse("zero projection"){_ = try params(vp:.init(c0:.zero,c1:.zero,c2:.zero,c3:.zero))}
        refuse("nonfinite projection"){_ = try params(vp:.init(c0:SIMD4(.infinity,0,0,0),c1:.zero,c2:.zero,c3:.zero))}
        refuse("scaled chassis"){_ = try params(model:.init(c0:SIMD4(2,0,0,0),c1:SIMD4(0,1,0,0),c2:SIMD4(0,0,1,0),c3:SIMD4(0,0,0,1)))}
        refuse("mirrored chassis"){_ = try params(model:.init(c0:SIMD4(-1,0,0,0),c1:SIMD4(0,1,0,0),c2:SIMD4(0,0,1,0),c3:SIMD4(0,0,0,1)))}
        refuse("perspective chassis"){_ = try params(model:.init(c0:SIMD4(1,0,0,1),c1:SIMD4(0,1,0,0),c2:SIMD4(0,0,1,0),c3:SIMD4(0,0,0,1)))}
        refuse("camera NaN"){_ = try params(eye:SIMD3(.nan,0,0))}
        refuse("camera bound"){_ = try params(eye:SIMD3(11_000,0,0))}
        refuse("brake negative"){_ = try params(braking:-0.01)}
        refuse("brake overflow"){_ = try params(braking:1.01)}
        refuse("paint HDR"){_ = try params(paint:SIMD3(1.02,0,0))}
        refuse("rim negative"){_ = try params(rim:SIMD3(0,0,-0.01))}
        refuse("bad matrix arity"){_ = try KaidoDryMatrix([1,0])}
        let p=try v.wheelMatrices(plan:cases[0],rack:0,frontSpin:0,rearSpin:0)
        refuse("exchanged wheel"){_ = try KaidoDryWheelMatrices(.init(frontLeft:p.frontRight,frontRight:p.frontLeft,rearLeft:p.rearLeft,rearRight:p.rearRight))}
        let forged=KaidoBaseResource.WheelMatrix(right:SIMD4(1,0,0,0),up:p.frontLeft.up,back:p.frontLeft.back,translation:p.frontLeft.translation,mirrored:true)
        refuse("unbound wheel scale"){_ = try KaidoDryWheelMatrices(.init(frontLeft:forged,frontRight:p.frontRight,rearLeft:p.rearLeft,rearRight:p.rearRight))}
        print("KAIDO_DRY_HOST_PASS abi=176 probeABI=240 oracleCases=\(inputs.count) rig=\(rig) refusals=\(refusals)")
    }
}
