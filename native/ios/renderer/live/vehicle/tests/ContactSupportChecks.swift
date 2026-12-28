import Foundation

/// Host-only exact equipped native geometry and actual live physics-owner
/// witnesses. No Metal module, shader pixels, iPhone FPS or curved-asphalt
/// raster collision claim. The asset digests/actual Three source hierarchy
/// are verified independently by the pinned JS producer and existing tests.
@main
@MainActor
enum ContactSupportChecks {
    struct Failure: Error, CustomStringConvertible { let description:String; init(_ text:String){description=text} }
    struct Base: Decodable {let sourceRevision:String;let vehicleId:Int;let vertices:[[Float]]}
    struct Side: Decodable {
        struct Optical: Decodable {let attributes:[[Float]]}
        let sourceRevision:String;let vehicleId:Int;let optical:Optical
    }
    struct Oracle: Decodable {let pin,tree,baseHash,sideHash:String;let queries:[Query];let cases:[PoseCase]}
    struct Query: Decodable {let bodyNormal,wheelNormal:[Double];let body,wheel:Double}
    struct Axes: Decodable {
        let right,up,back:[Double]
        var native:NativeContactAxes {.init(right:v(right),up:v(up),back:v(back))}
    }
    struct Input: Decodable {
        let axes:Axes
        let rigidRoll,springPitch,springRoll,travel,airY,gx,gz:Double
    }
    struct Expected: Decodable {
        let axes:Axes;let cgDelta,correction:[Double]
        let bodyMinimum,wheelMinimum,clearance:Double
    }
    struct Source: Decodable {
        let localAxes:Axes
        let dx,dz,webLift,station,lateral,heading,worldYaw,grade,airPitch:Double
        let airborne:Bool
    }
    struct PoseCase: Decodable {let name:String;let tick:Int;let input:Input;let expected:Expected;let source:Source?}
    struct Mesh {
        let body,optics,wheels:[SIMD3<Float>]
        var spring:[SIMD3<Float>] {body+optics} // only constructed once in main
    }
    nonisolated static func require(_ yes:@autoclosure ()->Bool,_ why:@autoclosure ()->String)throws {
        if !yes(){throw Failure(why())}
    }
    nonisolated static func v(_ a:[Double])->SIMD3<Double> {SIMD3(a[0],a[1],a[2])}
    static func wide(_ a:SIMD3<Float>)->SIMD3<Double>{SIMD3(Double(a.x),Double(a.y),Double(a.z))}
    static func narrow(_ a:SIMD3<Double>)->SIMD3<Float>{SIMD3(Float(a.x),Float(a.y),Float(a.z))}
    static func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double {a.x*b.x+a.y*b.y+a.z*b.z}
    static func close(_ a:Double,_ b:Double,_ why:@autoclosure ()->String,tolerance:Double=1e-10)throws {
        try require(a.isFinite&&b.isFinite&&abs(a-b)<=tolerance,"\(why()) Swift \(a) vs independent source/native \(b), limit \(tolerance)")
    }
    static func close(_ a:SIMD3<Double>,_ b:SIMD3<Double>,_ why:String,tolerance:Double=1e-10)throws {
        for i in 0..<3 {try close(a[i],b[i],why+" component \(i)",tolerance:tolerance)}
    }
    static func brute(_ points:[SIMD3<Float>],_ n:SIMD3<Double>)->Double {
        var value=Double.infinity
        for p in points {value=min(value,n.x*Double(p.x)+n.y*Double(p.y)+n.z*Double(p.z))}
        return value
    }
    static func percentile<T:Comparable>(_ values:[T],_ q:Double)->T {
        let sorted=values.sorted();return sorted[min(sorted.count-1,Int(Double(sorted.count-1)*q))]
    }
    static func project(_ support:ZxcNativeContactSupport,_ p:Input,axes:NativeContactAxes?=nil,gx:Double?=nil,gz:Double?=nil)throws -> ZxcNativeContactSupport.Projection {
        try support.project(axes:axes ?? p.axes.native,rigidRoll:p.rigidRoll,springPitch:p.springPitch,
            springRoll:p.springRoll,travel:p.travel,airY:p.airY,gx:gx ?? p.gx,gz:gz ?? p.gz)
    }
    static func check(_ actual:ZxcNativeContactSupport.Projection,_ expected:Expected,_ why:String)throws {
        try close(actual.axes.right,v(expected.axes.right),why+" right")
        try close(actual.axes.up,v(expected.axes.up),why+" up")
        try close(actual.axes.back,v(expected.axes.back),why+" back")
        try close(actual.cgDelta,v(expected.cgDelta),why+" cgDelta")
        try close(actual.correction,v(expected.correction),why+" correction")
        try close(actual.bodyMinimum,expected.bodyMinimum,why+" brute body")
        try close(actual.wheelMinimum,expected.wheelMinimum,why+" brute wheels")
        try close(actual.clearance,expected.clearance,why+" clearance")
        try require(actual.clearance >= -1e-10,why+" analytic tangent penetration")
    }

    // Independent composed Float transform of ALL actual native material
    // vertices: the parent/chassis and original sprung child matrix, both
    // evaluated after quantization as in the actual shader input. Retain
    // the committed double-world plane origin. This measures tangent-plane
    // clearance only (Float rounding near large world coordinates is not
    // the piecewise curved road mesh).
    static func floatClearance(_ p:Input,_ output:ZxcNativeContactSupport.Projection,
                               body:[SIMD3<Float>],wheels:[SIMD3<Float>],ground:SIMD3<Double>)->Double {
        let r=narrow(output.axes.right),u=narrow(output.axes.up),b=narrow(output.axes.back)
        let position=narrow(ground+SIMD3<Double>(0,p.airY,0)+output.correction)
        func direction(_ x:SIMD3<Float>)->SIMD3<Float>{r*x.x+u*x.y+b*x.z}
        let pitch=Float(p.springPitch),roll=Float(p.springRoll),travel=Float(p.travel)
        let cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
        let localRight=SIMD3(cr,cp*sr,sp*sr),localUp=SIMD3(-sr,cp*cr,sp*cr),localBack=SIMD3<Float>(0,-sp,cp)
        let localTranslation=SIMD3<Float>(0,0.347+travel,0)-localUp*0.347
        let bodyRight=direction(localRight),bodyUp=direction(localUp),bodyBack=direction(localBack)
        let bodyPosition=position+direction(localTranslation),normal=SIMD3<Double>(-p.gx,1,-p.gz)
        var bottom=Double.infinity
        for vertex in wheels {
            let transformed=r*vertex.x+u*vertex.y+b*vertex.z+position
            bottom=min(bottom,dot(normal,wide(transformed)-ground))
        }
        for vertex in body {
            let transformed=bodyRight*vertex.x+bodyUp*vertex.y+bodyBack*vertex.z+bodyPosition
            bottom=min(bottom,dot(normal,wide(transformed)-ground))
        }
        return bottom
    }

    static func nativeAxes(_ p:GroundedRidePose)->NativeContactAxes {
        // Independent double basis for actual host-committed route state;
        // the production Metal adapter uses the existing Float basis.
        func unit(_ a:SIMD3<Double>)->SIMD3<Double>{a/sqrt(dot(a,a))}
        let d=p.yaw-p.roadHeading
        let f=unit(SIMD3(sin(p.yaw),p.roadGrade*cos(d),-cos(p.yaw)))
        let r0=SIMD3(cos(p.yaw),-p.roadGrade*sin(d),sin(p.yaw))
        let r=unit(r0-f*dot(r0,f))
        let u=unit(SIMD3(r.y*f.z-r.z*f.y,r.z*f.x-r.x*f.z,r.x*f.y-r.y*f.x))
        let cp=cos(p.airPitch),sp=sin(p.airPitch)
        return .init(right:r,up:u*cp-f*sp,back:-(f*cp+u*sp))
    }
    static func from(_ state:GroundedRideFrameState,_ support:ZxcNativeContactSupport)throws->ZxcNativeContactSupport.Projection {
        let p=state.pose,q=state.ride.ground.suspension
        return try support.project(axes:nativeAxes(p),rigidRoll:p.rigidRoll,springPitch:q.pitch,springRoll:q.roll,
            travel:q.deflection,airY:p.airY,gx:p.roadGrade*sin(p.roadHeading),gz:-p.roadGrade*cos(p.roadHeading))
    }
    static func bindingCheck(_ cases:[PoseCase],_ support:ZxcNativeContactSupport)throws {
        let table=Dictionary(uniqueKeysWithValues:cases.filter{$0.name=="right-physical"}.map{($0.tick,$0)})
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:true)
        guard let h=binding.attachForHostTest() else {throw Failure("host attach")}
        binding.foregrounded();binding.focusGained()
        let title=CGRect(x:56,y:8,width:214,height:46),pad=NativeInputPoint(x:120,y:120)
        try require(binding.certifyLayoutForHostTest(viewport:CGRect(x:0,y:0,width:896,height:414),safe:CGRect(x:56,y:8,width:784,height:377),
            occupied:[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],heading:title),"host surface")
        try require(binding.resume(),"explicit resume")
        guard let lease=binding.frameLease else {throw Failure("host lease")}
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        router.begin(1,control:.nitro,point:pad);_=binding.frame(at:0,lease:lease)
        var witnessed=0,residual=0
        for n in 1...400 {
            if n==311 {router.begin(2,control:.right,point:pad)}
            if n==361 {router.end(2,terminal:.ended,point:pad)}
            let f=binding.frame(at:Double(n)/120,lease:lease)
            try require(f.state.phase == .driving&&f.committedTicks==1&&f.command?.nitro==true,"real physical binding tick \(n)")
            if let oracle=table[n],let source=oracle.source {
                let frozen=binding.snapshot,correction=try from(frozen,support)
                try close(frozen.pose.s,source.station,"actual host station",tolerance:1e-7)
                try close(frozen.pose.airY,oracle.input.airY,"actual host altitude",tolerance:1e-7)
                try close(frozen.pose.rigidRoll,oracle.input.rigidRoll,"actual host roll",tolerance:1e-7)
                try close(correction.correction,v(oracle.expected.correction),"actual binding support",tolerance:1e-7)
                try require(binding.snapshot==frozen,"visual projection changed committed owner")
                if frozen.pose.rigidRoll==0 && frozen.pose.airPitch != 0 && correction.correction.y>0.02 {residual+=1}
                witnessed+=1
            }
        }
        try require(witnessed>50&&residual>0,"actual host residual pitch support")
        let frozen=binding.snapshot,before=try from(frozen,support)
        h.interrupted(.captureLost)
        try require(binding.frame(at:9,lease:lease).disposition == .ignored && binding.snapshot.pose==frozen.pose && binding.snapshot.ride==frozen.ride,
                    "stale lease/capture loss changed real physical pose")
        let after=try from(binding.snapshot,support)
        try require(before==after,"frozen support redraw changed immutable result")
        binding.focusGained();try require(binding.resume(),"explicit resume")
        try binding.reset();try require(binding.snapshot.pose.rigidRoll==0&&binding.snapshot.pose.airY==0&&binding.snapshot.pose.airPitch==0,
            "fresh grid leaked prior visual or physics roll")
        binding.leave()
        print("NATIVE_CONTACT_HOST_BINDING_PASS poseSamples=\(witnessed) residualSamples=\(residual) frozenExact=true")
    }

    static func main() throws {
        let args=CommandLine.arguments
        try require(args.count==4,"oracle, actual base and sidecar")
        let decoder=JSONDecoder(),oracle=try decoder.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        let base=try decoder.decode(Base.self,from:Data(contentsOf:URL(fileURLWithPath:args[2]))),side=try decoder.decode(Side.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try require(oracle.pin==GroundedPassConfiguration.sourceRevision&&base.sourceRevision==oracle.pin&&side.sourceRevision==oracle.pin&&base.vehicleId==31&&side.vehicleId==31,"pinned source identity")
        try require(base.vertices.count==24051&&side.optical.attributes.count==903,"actual vertex ranges")
        func points(_ a:ArraySlice<[Float]>)->[SIMD3<Float>] {a.map{SIMD3($0[0],$0[1],$0[2])}}
        let mesh=Mesh(body:points(base.vertices[0..<19024]),optics:points(side.optical.attributes[...]),wheels:points(base.vertices[19024..<23484]))
        let body=mesh.spring,wheels=mesh.wheels,support=try ZxcNativeContactSupport(body:mesh.body,optics:mesh.optics,wheels:wheels)
        try require(body.count==19927&&wheels.count==4460,"native actual body/optical/wheel split")
        do {_=try ZxcNativeContactSupport(body:Array(mesh.body.dropLast()),optics:mesh.optics,wheels:wheels);throw Failure("missing geometry admitted")}
        catch NativeContactSupportError.incompatibleGeometry {}
        var bad=mesh.body;bad[0].x = .nan
        do {_=try ZxcNativeContactSupport(body:bad,optics:mesh.optics,wheels:wheels);throw Failure("nonfinite geometry admitted")}
        catch NativeContactSupportError.incompatibleGeometry {}
        do {_=try support.extrema(sprungNormal:SIMD3(.infinity,0,0),wheelNormal:SIMD3(0,1,0));throw Failure("invalid support normal admitted")}
        catch NativeContactSupportError.invalidPose {}
        var fastNs=[UInt64](),bruteNs=[UInt64](),scans=[Int]()
        for row in oracle.queries {
            let bn=v(row.bodyNormal),wn=v(row.wheelNormal)
            let start=DispatchTime.now().uptimeNanoseconds
            let fast=try support.extrema(sprungNormal:bn,wheelNormal:wn)
            fastNs.append(DispatchTime.now().uptimeNanoseconds-start)
            let slowStart=DispatchTime.now().uptimeNanoseconds
            let bodyMin=brute(body,bn),wheelMin=brute(wheels,wn)
            bruteNs.append(DispatchTime.now().uptimeNanoseconds-slowStart)
            try close(bodyMin,row.body,"brute source asset body",tolerance:1e-12);try close(wheelMin,row.wheel,"brute source asset wheels",tolerance:1e-12)
            try close(fast.body.value,bodyMin,"cell minimum vs all native body/optical vertices",tolerance:1e-12)
            try close(fast.wheels.value,wheelMin,"cell minimum vs all native wheel vertices",tolerance:1e-12)
            scans.append(fast.body.verticesVisited+fast.wheels.verticesVisited)
        }
        try require(oracle.queries.count>=2000&&percentile(scans,0.95)<(body.count+wheels.count)/3,"bounded exact support scan work")
        // A genuine pinned trajectory, not a made-up rotated cube, is a
        // discriminating negative: keeping the CG pivot alone at the third
        // rolled landing puts native material geometry far below the plane.
        guard let landing=oracle.cases.first(where:{$0.name=="guided-prefix"&&$0.tick==2615}),
              let residualTail=oracle.cases.first(where:{$0.name=="right-soft-brake"&&$0.tick==372}) else {throw Failure("actual early touchdown and residual pose missing")}
        let resolved=try project(support,landing.input),candidate=landing.input
        let pivotOnly=candidate.airY+resolved.cgDelta.y-candidate.gx*resolved.cgDelta.x-candidate.gz*resolved.cgDelta.z+min(resolved.bodyMinimum,resolved.wheelMinimum)
        try require(pivotOnly < -0.3 && resolved.clearance > -1e-10,"actual pivot-only low-side penetration not discriminating")
        let residualResolved=try project(support,residualTail.input)
        try require(residualTail.input.rigidRoll==0 && residualTail.source?.webLift==0 && residualResolved.correction.y>0.2,
                    "zero-roll pitch tail must preserve actual native material clearance")
        print("NATIVE_CONTACT_NEGATIVE_POSES pivotOnlyMeters=\(pivotOnly) corrected=\(resolved.clearance) residualPitchLiftMeters=\(residualResolved.correction.y)")
        let route=try CanyonPassRoute(mode:GroundedZxcSportLab.configuration().drivetrainMode)
        var maxFloatPenetration=0.0,actualScans=[Int](),poses=0,sourcePivots=0,residual=0,maxWebNativeLiftDifference=0.0
        for c in oracle.cases {
            let result=try project(support,c.input),why="\(c.name)/\(c.tick)"
            try check(result,c.expected,why)
            var ground=SIMD3<Double>.zero
            if let source=c.source {
                let point=try route.point(at:source.station,lateral:source.lateral);ground=SIMD3(point.x,point.y,point.z)
                let local=try project(support,c.input,axes:source.localAxes.native,gx:0,gz:-source.grade)
                try close(local.cgDelta.x,source.dx,why+" actual source centerRollXZ x")
                try close(local.cgDelta.z,source.dz,why+" actual source centerRollXZ z")
                maxWebNativeLiftDifference=max(maxWebNativeLiftDifference,abs(local.correction.y-source.webLift))
                sourcePivots+=1;actualScans.append(result.verticesVisited)
                if c.input.rigidRoll==0 && abs(source.airPitch)>0 && result.correction.y>0.02 {residual+=1;try require(source.webLift==0,"source roll-zero early-out reference")}
            }
            let clearance=floatClearance(c.input,result,body:body,wheels:wheels,ground:ground)
            maxFloatPenetration=max(maxFloatPenetration,max(0,-clearance))
            try require(clearance >= -0.0005,why+" Float world-matrix tangent penetration \(clearance)")
            poses+=1
        }
        try require(poses>2000&&sourcePivots>1000&&residual>0&&percentile(actualScans,0.95)<1500,"genuine frames and exact typical per-pose scan budget")
        let sample=oracle.cases[0].input
        let reflected=NativeContactAxes(right:sample.axes.native.right,up:sample.axes.native.up,back:-sample.axes.native.back)
        do {_=try project(support,sample,axes:reflected);throw Failure("reflected basis admitted")}
        catch NativeContactSupportError.invalidPose {}
        try bindingCheck(oracle.cases,support)
        print("NATIVE_EQUIPPED_CONTACT_PASS vertices=\(body.count+wheels.count) directions=\(oracle.queries.count) poses=\(poses) sourcePivots=\(sourcePivots) residualPitchCases=\(residual) maxFloatTangentPenetrationMeters=\(maxFloatPenetration) observedWebNativeLiftDifferenceMeters=\(maxWebNativeLiftDifference)")
        print("NATIVE_CONTACT_CPU_MEASURE directionScanP50=\(percentile(scans,0.5)) directionScanP95=\(percentile(scans,0.95)) directionScanMax=\(scans.max()!) realPoseScanP50=\(percentile(actualScans,0.5)) realPoseScanP95=\(percentile(actualScans,0.95)) realPoseScanMax=\(actualScans.max()!) mapP50ns=\(percentile(fastNs,0.5)) mapP95ns=\(percentile(fastNs,0.95)) bruteP50ns=\(percentile(bruteNs,0.5)) bruteP95ns=\(percentile(bruteNs,0.95)); Linux/mac CPU microbench only, not phone FPS")
    }
}
