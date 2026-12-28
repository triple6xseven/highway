import Foundation

/// Linux/macOS host qualification of actual source steering geometry and
/// dynamic support. No renderer clock, injected production frame or GPU claim.
@main
@MainActor
enum WheelRackChecks {
    struct Failure: Error,CustomStringConvertible { let description:String; init(_ text:String){description=text} }
    struct Base: Decodable {let sourceRevision:String;let vertices:[[Float]]}
    struct Side: Decodable {
        struct Optical:Decodable{let attributes:[[Float]]}
        let sourceRevision:String;let optical:Optical
    }
    struct Axes: Decodable {
        let right,up,back:[Double]
        var native:NativeContactAxes {.init(right:v(right),up:v(up),back:v(back))}
    }
    struct Row:Decodable {
        let name:String;let tick:Int;let rack,station,lateral,rigidRoll,springPitch,springRoll,travel,airY,airPitch,gx,gz:Double
        let axes:Axes;let transforms:[[Double]]
        let bodyBottom,wheelBottom,staticWheelBottom,lift,clearance:Double
    }
    struct Oracle:Decodable {let pin,tree:String;let rows:[Row];let maxStaticWheelError,maxStaticSupportError,minOldClearance:Double}
    nonisolated static func require(_ yes:@autoclosure ()->Bool,_ message:@autoclosure ()->String)throws {
        if !yes(){throw Failure(message())}
    }
    nonisolated static func v(_ a:[Double])->SIMD3<Double>{SIMD3(a[0],a[1],a[2])}
    static func close(_ a:Double,_ b:Double,_ message:@autoclosure ()->String,tolerance:Double=1e-10)throws {
        try require(a.isFinite&&b.isFinite&&abs(a-b)<=tolerance,"\(message()) actual=\(a) expected=\(b) tolerance=\(tolerance)")
    }
    static func lane(_ t:ZxcNativeWheelTransform)->[Double] {
        let a=t.axes,p=t.translation
        return [a.right.x,a.right.y,a.right.z,0,a.up.x,a.up.y,a.up.z,0,a.back.x,a.back.y,a.back.z,0,p.x,p.y,p.z,1]
    }
    static func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
    static func cast(_ a:SIMD3<Double>)->SIMD3<Float>{SIMD3(Float(a.x),Float(a.y),Float(a.z))}
    static func wide(_ a:SIMD3<Float>)->SIMD3<Double>{SIMD3(Double(a.x),Double(a.y),Double(a.z))}
    static func percentile<T:Comparable>(_ xs:[T],_ q:Double)->T{let a=xs.sorted();return a[Int(Double(a.count-1)*q)]}
    static func project(_ support:ZxcNativeContactSupport,_ p:Row,_ rack:ZxcNativeWheelRack?)throws->ZxcNativeContactSupport.Projection {
        try support.project(axes:p.axes.native,rigidRoll:p.rigidRoll,springPitch:p.springPitch,
            springRoll:p.springRoll,travel:p.travel,airY:p.airY,gx:p.gx,gz:p.gz,rack:rack)
    }

    /// Independent Float composition on actual native mesh positions, the
    /// same baked wheel-child transforms as the Metal uniform path. Compare
    /// to the physical tangent origin (large station coordinates included).
    static func floatClearance(_ p:Row,_ result:ZxcNativeContactSupport.Projection,_ rack:ZxcNativeWheelRack,
                               _ shell:[SIMD3<Float>],_ wheels:[SIMD3<Float>],_ ground:SIMD3<Double>)->Double {
        let r=cast(result.axes.right),u=cast(result.axes.up),b=cast(result.axes.back)
        let root=cast(ground+SIMD3<Double>(0,p.airY,0)+result.correction)
        func direction(_ x:SIMD3<Float>)->SIMD3<Float>{r*x.x+u*x.y+b*x.z}
        let cp=cos(Float(p.springPitch)),sp=sin(Float(p.springPitch)),cr=cos(Float(p.springRoll)),sr=sin(Float(p.springRoll))
        let br=direction(SIMD3(cr,cp*sr,sp*sr)),bu=direction(SIMD3(-sr,cp*cr,sp*cr)),bb=direction(SIMD3(0,-sp,cp))
        let bp=root+direction(SIMD3<Float>(0,0.347+Float(p.travel),0)-SIMD3(-sr,cp*cr,sp*cr)*0.347)
        let n=SIMD3<Double>(-p.gx,1,-p.gz)
        var minimum=Double.infinity
        func include(_ world:SIMD3<Float>){minimum=min(minimum,dot(n,wide(world)-ground))}
        for x in shell{include(br*x.x+bu*x.y+bb*x.z+bp)}
        let count=ZxcNativeWheelRack.verticesPerWheel
        for j in 0..<4 {
            var wr=r,wu=u,wb=b,wp=root
            if j<2 && rack.angle != 0 {
                let t=j==0 ? rack.left:rack.right
                wr=direction(cast(t.axes.right));wu=direction(cast(t.axes.up));wb=direction(cast(t.axes.back));wp=root+direction(cast(t.translation))
            }
            for x in wheels[(j*count)..<((j+1)*count)]{include(wr*x.x+wu*x.y+wb*x.z+wp)}
        }
        return minimum
    }

    // Independent double-precision tangent axes for source comparison of
    // the actual committed pose. Apple's real Float/Metal path is separate.
    static func axes(_ pose:GroundedRidePose)->NativeContactAxes {
        func unit(_ x:SIMD3<Double>)->SIMD3<Double> { x/sqrt(dot(x,x)) }
        func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double> {
            SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
        }
        let d=pose.yaw-pose.roadHeading,g=pose.roadGrade
        let f=unit(SIMD3(sin(pose.yaw),g*cos(d),-cos(pose.yaw)))
        let raw=SIMD3(cos(pose.yaw),-g*sin(d),sin(pose.yaw))
        let r=unit(raw-f*dot(raw,f)),u=unit(cross(r,f))
        let c=cos(pose.airPitch),s=sin(pose.airPitch)
        return .init(right:r,up:u*c-f*s,back:-(f*c+u*s))
    }
    static func bindingCheck(_ rows:[Row],support:ZxcNativeContactSupport,integrated:Bool=false)throws {
        let table=Dictionary(uniqueKeysWithValues:rows.filter{$0.name=="right"}.map{($0.tick,$0)})
        let reference:PassReferenceTrig=integrated ? .node24LinuxX64:.platform
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:true,
            foregroundGapPolicy:integrated ? .discardForegroundInterval:.interrupt,referenceTrig:reference)
        guard let h=binding.attachForHostTest()else{throw Failure("host attach")}
        binding.foregrounded();binding.focusGained()
        let title=CGRect(x:56,y:8,width:214,height:46),pad=NativeInputPoint(x:120,y:120)
        try require(binding.certifyLayoutForHostTest(viewport:CGRect(x:0,y:0,width:896,height:414),safe:CGRect(x:56,y:8,width:784,height:377),
            occupied:[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],heading:title),"host layout")
        try require(binding.resume(),"physical resume")
        guard let lease=binding.frameLease else{throw Failure("frame lease")}
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        let config=try GroundedZxcSportLab.configuration()
        func fresh()throws->GroundedCanyonRide {
            try GroundedCanyonRide(vehicleID:31,configuration:config,allowsPracticeBacking:true,
                allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:reference)
        }
        var direct=try fresh()
        let presentationRoute=try CanyonPassRoute(mode:config.drivetrainMode,referenceTrig:reference)
        // Actual aggregate model, synthetic monotonic host times only. The
        // source stamp is a test token, not a purported app/build identity.
        let token=String(repeating:"a",count:40)
        let capture=NativePracticeDiagnostics(at:0,sourceRevision:token,
            physicsReferenceRevision:GroundedPassConfiguration.sourceRevision)!
        var now=0.0,offset=0.0
        if integrated {
            capture.active(true,at:0)
            binding.onDiagnosticInput={kind in
                if let mapped=PracticeDiagnosticInput(rawValue:kind.rawValue) {capture.input(mapped,at:now)}
            }
        }
        func record(_ f:GroundedRideFrame)throws {
            guard integrated else {return}
            guard let kind=PracticeDiagnosticFrame(rawValue:String(describing:f.disposition)) else {
                throw Failure("unmapped frame diagnostic")
            }
            capture.frame(callbackAt:now,finishedAt:now,kind:kind,scheduledTicks:f.scheduledTicks,
                attemptedTicks:f.attemptedTicks,committedTicks:f.committedTicks,observedContacts:f.state.input.liveCount)
        }
        router.begin(1,control:.nitro,point:pad);try record(binding.frame(at:0,lease:lease))
        var checked=0,supported=0
        for i in 1...400 {
            now=Double(i)/120+offset
            if i==311{router.begin(2,control:.right,point:pad)}
            if i==361{router.end(2,terminal:.ended,point:pad)}
            let f=binding.frame(at:now,lease:lease)
            try record(f)
            try require(f.state.phase == .driving&&f.committedTicks==1,"actual host tick \(i)")
            if integrated {
                let cmd=PassAssistCommand(steer:(311...360).contains(i) ? 1:0,throttle:1,brake:0,handbrake:0,nitro:true)
                try require(direct.step(cmd).disposition == .advanced && f.state.ride==direct.snapshot,
                    "bound reference profile differs from exact direct owner at \(i)")
                let grade=try presentationRoute.grade(at:f.state.pose.s)
                let point=try presentationRoute.point(at:f.state.pose.s,lateral:f.state.pose.lateral)
                try require(f.state.pose.roadGrade==grade && f.state.pose.groundY==point.y &&
                            f.state.pose.rigidRoll==direct.snapshot.ground.suspension.tumbleRoll,
                            "committed reference route/rigid pose mismatch")
            }
            if let row=table[i] {
                let state=binding.snapshot,rack=try ZxcNativeWheelRack(angle:state.ride.ground.assists.wheelAngle)
                try close(state.pose.s,row.station,"genuine binding station \(i)",tolerance:1e-7)
                for (j,m) in [rack.left,rack.right].enumerated(){for (k,x) in lane(m).enumerated(){
                    try close(x,row.transforms[j][k],"source host rack \(i)/\(j)/\(k)",tolerance:1e-7)
                }}
                if integrated {
                    let p=state.pose,s=state.ride.ground.suspension
                    let result=try support.project(axes:axes(p),rigidRoll:p.rigidRoll,springPitch:s.pitch,
                        springRoll:s.roll,travel:s.deflection,airY:p.airY,gx:p.roadGrade*sin(p.roadHeading),
                        gz:-p.roadGrade*cos(p.roadHeading),rack:rack)
                    try close(result.wheelMinimum,row.wheelBottom,"live rack/support wheel bottom",tolerance:1e-7)
                    try close(result.correction.y,row.lift,"live rolled tangent support",tolerance:1e-7)
                    try require(result.clearance >= -1e-10,"actual native tangent penetration")
                    if p.rigidRoll != 0 && rack.angle != 0 {supported+=1}
                }
                try require(binding.snapshot==state,"visual math altered committed owner")
                checked+=1
            }
            if integrated && i==350 {
                let before=binding.snapshot,rack=try ZxcNativeWheelRack(angle:before.ride.ground.assists.wheelAngle)
                try require(before.pose.airborne && before.pose.rigidRoll != 0 && rack.angle != 0 &&
                            before.input.liveCount==2,"no genuine rolled two-contact rack witness")
                offset+=0.75;now=Double(i)/120+offset
                let gap=binding.frame(at:now,lease:lease)
                try record(gap)
                try require(gap.disposition == .schedulerGap && gap.scheduledTicks==0 && gap.attemptedTicks==0 &&
                            gap.committedTicks==0 && gap.command==nil && gap.state.ride==before.ride &&
                            gap.state.pose==before.pose && gap.state.input==before.input && binding.frameLease==lease &&
                            gap.state.discardedForegroundGaps==before.discardedForegroundGaps+1 &&
                            gap.state.fractionalTicks==0,"foreground gap mutated rolled state or debt")
                let frozen=try ZxcNativeWheelRack(angle:gap.state.ride.ground.assists.wheelAngle)
                try require(frozen==rack,"gap changed committed rack")
            }
        }
        let freeze=binding.snapshot,rack=try ZxcNativeWheelRack(angle:freeze.ride.ground.assists.wheelAngle)
        binding.pause();_=binding.frame(at:8,lease:lease)
        try require(binding.snapshot.ride==freeze.ride,"paused clock cannot advance rack")
        let frozenRack=try ZxcNativeWheelRack(angle:binding.snapshot.ride.ground.assists.wheelAngle)
        try require(rack==frozenRack,"frozen rack must be deterministic without draw history")
        try require(binding.resume(),"explicit resume")
        if integrated {
            let report=capture.report(at:now)
            try require(report.valid && report.sourceRevision==token &&
                        report.physicsReferenceRevision==GroundedPassConfiguration.sourceRevision &&
                        report.frameCounts["advanced"]==400 && report.frameCounts["schedulerGap"]==1 &&
                        report.eventCounts["schedulerGap"]==1 && report.committedTicks==400 &&
                        report.scheduledTicks==400 && report.attemptedTicks==400 &&
                        report.inputCounts["beginGranted"]==2 && report.inputCounts["ended"]==1 &&
                        report.peakObservedContacts==2 && supported>20,"aggregate rolled host capture counts")
            capture.active(false,at:now)
            let frozen=binding.snapshot
            try require(binding.frame(at:.nan,lease:lease).disposition == .ignored && binding.snapshot==frozen,
                        "stale timestamp corrupted resumed rolled owner")
            _=h.begin(.gas,pad,lease)
            try require(capture.report(at:now).inputCounts["staleOrIneligible"]==1,
                        "stale input diagnostic category disappeared")
        }
        try binding.reset();try require(binding.snapshot.ride.ground.assists.wheelAngle==0,"reset leaked steering rack")
        if integrated {
            direct=try fresh()
            try require(binding.snapshot.ride==direct.snapshot && binding.snapshot.discardedForegroundGaps==0 &&
                        binding.snapshot.pose.rigidRoll==0,"fresh reset lost reference or retained gap/roll")
            guard let freshLease=binding.frameLease else{throw Failure("reset lease")}
            var next=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
            now=10
            next.begin(3,control:.nitro,point:pad);_=binding.frame(at:now,lease:freshLease)
            for i in 1...100 {
                now=10+Double(i)/120
                let f=binding.frame(at:now,lease:freshLease)
                let c=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:true)
                try require(direct.step(c).disposition == .advanced && f.committedTicks==1 && f.state.ride==direct.snapshot,
                            "reset switched exact reference profile at \(i)")
            }
            capture.stop(at:now)
            print("NATIVE_INTEGRATED_ROLLED_HOST_PASS exactTicks=500 activeRackSupport=\(supported) schedulerGap=1 aggregateTicks=400 ignoredStale=true resetReferenceExact=true")
        }
        binding.leave();try require(checked>80,"actual source rack trace coverage")
        try require(binding.onDiagnosticInput==nil,"retired host retained diagnostic callback")
        print("NATIVE_WHEEL_HOST_BINDING_PASS checked=\(checked) frozenExact=true resetExact=true reference=\(reference)")
    }

    static func main()throws {
        let a=CommandLine.arguments,d=JSONDecoder()
        try require(a.count==4,"oracle base sidecar")
        let oracle=try d.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let base=try d.decode(Base.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let side=try d.decode(Side.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try require(oracle.pin==GroundedPassConfiguration.sourceRevision&&base.sourceRevision==oracle.pin&&side.sourceRevision==oracle.pin,
            "source revision identity")
        try require(PassAssistData.profiles[31].lock==ZxcNativeWheelRack.sourceLock,"qualified stock source steering lock")
        func points(_ xs:ArraySlice<[Float]>)->[SIMD3<Float>]{xs.map{SIMD3($0[0],$0[1],$0[2])}}
        let body=points(base.vertices[0..<19024]),optics=points(side.optical.attributes[...]),wheels=points(base.vertices[19024..<23484]),shell=body+optics
        let support=try ZxcNativeContactSupport(body:body,optics:optics,wheels:wheels,steeredWheels:true)
        let baseline=try ZxcNativeContactSupport(body:body,optics:optics,wheels:wheels)
        let route=try CanyonPassRoute(mode:GroundedZxcSportLab.configuration().drivetrainMode)
        try require(oracle.maxStaticWheelError>0.1&&oracle.maxStaticSupportError>0.0003&&oracle.minOldClearance < -0.0001,
            "static wheel and old support counterexamples")
        var maxResidual=0.0,maxOldResidual=0.0,maxFloatPenetration=0.0,visits=[Int](),measured=[UInt64](),baselineTimes=[UInt64]()
        var count=0
        for p in oracle.rows {
            let rack=try ZxcNativeWheelRack(angle:p.rack)
            for (j,m) in [rack.left,rack.right].enumerated(){for (k,x) in lane(m).enumerated(){
                try close(x,p.transforms[j][k],"actual source matrix \(p.name)/\(p.tick)/\(j)/\(k)",tolerance:1e-12)
            }}
            let t0=DispatchTime.now().uptimeNanoseconds
            let result=try project(support,p,rack)
            measured.append(DispatchTime.now().uptimeNanoseconds-t0)
            let t1=DispatchTime.now().uptimeNanoseconds
            let old=try project(baseline,p,nil)
            baselineTimes.append(DispatchTime.now().uptimeNanoseconds-t1)
            try close(result.wheelMinimum,p.wheelBottom,"actual separately steered wheel minimum")
            try close(result.bodyMinimum,p.bodyBottom,"unchanged body and optics")
            try close(result.correction.y,p.lift,"actual dynamic support lift")
            try close(result.clearance,p.clearance,"actual dynamic tangent clearance")
            try close(old.wheelMinimum,p.staticWheelBottom,"static negative control")
            maxResidual=max(maxResidual,abs(result.wheelMinimum-p.wheelBottom))
            maxOldResidual=max(maxOldResidual,abs(old.wheelMinimum-p.wheelBottom))
            let point=try route.point(at:p.station,lateral:p.lateral)
            // Bound actual shader-style Float transform with station-scale
            // translation at the real committed lateral coordinate.
            // This is not curved/asphalt collision.
            let clearance=floatClearance(p,result,rack,shell,wheels,SIMD3(point.x,point.y,point.z))
            maxFloatPenetration=max(maxFloatPenetration,max(0,-clearance))
            try require(clearance >= -0.0005,"Float tangent-plane penetration \(p.name)/\(p.tick): \(clearance)")
            visits.append(result.verticesVisited);count+=1
        }
        guard let p=oracle.rows.first else{throw Failure("missing rows")}
        do{_=try project(support,p,nil);throw Failure("dynamic support accepted static transform") }catch NativeContactSupportError.invalidPose{}
        do{_=try project(baseline,p,ZxcNativeWheelRack(angle:p.rack));throw Failure("static support accepted steered transform") }catch NativeContactSupportError.invalidPose{}
        for bad in [Double.nan,.infinity,1,-1] {
            do{_=try ZxcNativeWheelRack(angle:bad);throw Failure("bad rack admitted")}catch NativeContactSupportError.invalidPose{}
        }
        // Zero rack preserves exact neutral maps mathematically (same
        // actual vertex set, even though independently partitioned).
        let n=SIMD3<Double>(0.12,1,0.23),zero=try ZxcNativeWheelRack(angle:0)
        let z=try support.extrema(sprungNormal:n,wheelNormal:n,rack:zero),zOld=try baseline.extrema(sprungNormal:n,wheelNormal:n)
        try require(z.body.value==zOld.body.value&&z.wheels.value==zOld.wheels.value,"neutral wheel minimum changed")
        try require(count>2500&&maxOldResidual>0.0003&&percentile(visits,0.95)<1800,"genuine steering, baseline discrimination, bounded support scans")
        try bindingCheck(oracle.rows,support:support)
        try bindingCheck(oracle.rows,support:support,integrated:true)
        print("NATIVE_STEERED_WHEEL_PASS samples=\(count) maxDynamicError=\(maxResidual) maxStaticError=\(maxOldResidual) maxFloatTangentPenetration=\(maxFloatPenetration) visitedP50=\(percentile(visits,0.5)) visitedP95=\(percentile(visits,0.95)) visitedMax=\(visits.max()!) dynamicP50ns=\(percentile(measured,0.5)) dynamicP95ns=\(percentile(measured,0.95)) staticP50ns=\(percentile(baselineTimes,0.5)) staticP95ns=\(percentile(baselineTimes,0.95)); CPU only, not device FPS")
    }
}
