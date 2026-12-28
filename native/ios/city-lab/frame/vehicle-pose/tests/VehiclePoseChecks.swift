import Foundation

private struct PoseOracle:Decodable {
    struct Corner:Decodable {let wheel:Int,point,expected:[Double]}
    struct Sample:Decodable {let tick:Int,dt:Double,reset:Bool,frontSpin,rearSpin,rack,braking,direction,bearing,base:Double;let matrices:[[Double]],corners:[Corner]}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],samples:[Sample]}
    struct Coverage:Decodable {let total,cornerCount,neutralCorners,negativeSpin,distinctSpins,nonzeroRoll,nonzeroBank,nonzeroRack,curb,seams:Int;let maxCorner,neutralMax:Double}
    let pin,tree,artPin:String,sourceDigests:[String:String],parts:[[Int]],opticalCount:Int,traces:[Trace],coverage:Coverage
}
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Fail(why)}}
private struct Counts {
    var models=0,corners=0,scalars=0,steps=0,maxMatrix=0.0,maxCorner=0.0,maxScalar=0.0
    mutating func compare(_ frame:CityVehiclePoseFrame,_ ref:PoseOracle.Sample,_ label:String)throws {
        let values=[frame.frontSpin,frame.rearSpin,frame.rack.angle,frame.braking,frame.direction,frame.sceneBearing,frame.verticalBase]
        let expected=[ref.frontSpin,ref.rearSpin,ref.rack,ref.braking,ref.direction,ref.bearing,ref.base]
        for (g,w) in zip(values,expected){let e=abs(g-w);maxScalar=max(maxScalar,e);try require(g.isFinite&&e<2e-8,"\(label) source rack/spin/bearing/base error \(g) vs \(w): \(e)");scalars+=1}
        let matrices=[frame.chassis,frame.sprung,frame.frontLeft,frame.frontRight,frame.rearLeft,frame.rearRight]
        try require(frame.optics==frame.sprung && ref.matrices.count==matrices.count,"real spring optical transform ownership")
        for (actual,source) in zip(matrices,ref.matrices){
            try require(source.count==16,"source matrix dimensions")
            for (g,w) in zip(actual.columns,source){let e=abs(g-w);maxMatrix=max(maxMatrix,e);try require(g.isFinite&&e<2e-8,"\(label) source matrix error \(g) vs \(w): \(e)")}
            models+=1
        }
        let wheels=Array(matrices.dropFirst(2))
        for corner in ref.corners {
            try require(wheels.indices.contains(corner.wheel)&&corner.point.count==3&&corner.expected.count==3,"source corner fixture")
            let x=wheels[corner.wheel].point(SIMD3<Double>(corner.point)),w=SIMD3<Double>(corner.expected),d=x-w,e=sqrt(d.x*d.x+d.y*d.y+d.z*d.z)
            maxCorner=max(maxCorner,e);try require(e<3e-6,"\(label) actual source indexed wheel vertex error \(e)");corners+=1
        }
    }
}
@main enum VehiclePoseChecks {
    @MainActor static func main() {do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==3,"world archive, source pose oracle")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),oracle=try JSONDecoder().decode(PoseOracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(oracle.pin==CityTileGrid.sourceRevision&&oracle.tree==CityTileGrid.sourceTree&&oracle.artPin==CityVehiclePoseAsset.sourceRevision,"exact source pins")
        try require(oracle.parts==[CityVehiclePoseAsset.bodyIndices,CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight].map{[$0.lowerBound,$0.count]} && oracle.opticalCount==CityVehiclePoseAsset.opticalIndices.count,"existing exact native opaque/optical index partitions")
        try require(oracle.coverage.neutralCorners==61_188&&oracle.coverage.neutralMax<2e-6,"current original all body/wheel/optical indexed corners match immutable native asset")
        try require(oracle.coverage.negativeSpin>0&&oracle.coverage.distinctSpins>0&&oracle.coverage.nonzeroRack>0&&oracle.coverage.nonzeroBank>0&&oracle.coverage.nonzeroRoll>0&&oracle.coverage.curb>0&&oracle.coverage.seams>0,"source covers reverse, distinct axle rotation, actual suspension, curb and tile seams")
        var counts=Counts(),sampleCount=0,duplicateTickSamples=0
        for trace in oracle.traces {
            let owner=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),lease=owner.lease
            let binding=try CityVehiclePoseBinding(session:owner,lease:lease)
            var frame:CityVehiclePoseFrame?
            for sample in trace.samples {
                let earlier=owner.snapshot.ticks
                while owner.snapshot.ticks<sample.tick {
                    _=try owner.step(trace.commands[owner.snapshot.ticks],lease:lease);counts.steps+=1
                    if let frame{try require(try binding.withAccepted(frame){_ in true}==nil,"old visual token after committed source step")}
                }
                if earlier==sample.tick && frame != nil{duplicateTickSamples+=1}
                let snapshot=owner.snapshot,history=try owner.wheelHistory(lease:lease)
                let next=try binding.sample(snapshot,lease:lease,displaySeconds:sample.dt,resetView:sample.reset)
                try counts.compare(next,sample,"\(trace.name)/tick\(sample.tick)/sample\(sampleCount)")
                try require(next.snapshot==snapshot&&owner.snapshot==snapshot&&history==(try owner.wheelHistory(lease:lease)),"visual sample did not step or mutate physical state")
                if let frame{try require(try binding.withAccepted(frame){_ in true}==nil,"old token after new visual generation")}
                for _ in 0..<2 {
                    let same=try binding.withAccepted(next){f in f.frontSpin==next.frontSpin&&f.rearSpin==next.rearSpin&&f.sprung==next.sprung&&f.sceneBearing==next.sceneBearing}
                    try require(same==true&&owner.snapshot==snapshot,"idempotent read/cancelled or repeated render")
                }
                frame=next;sampleCount+=1
            }
            try require(owner.snapshot.ticks==trace.commands.count,"actual source trace fully driven")
            try binding.retire()
            if let frame{try require(try binding.withAccepted(frame){_ in true}==nil,"retired binding cannot emit old pose")}
            try require(owner.snapshot.ticks==trace.commands.count,"visual retirement is not physical retirement")
        }
        try require(sampleCount==oracle.coverage.total&&counts.corners==oracle.coverage.cornerCount&&duplicateTickSamples>0,"all source matrix/corner samples, repeated same tick")
        // Negative admission tests at the actual session boundary. No
        // caller-provided pose can mutate the real physical state/history.
        let owner=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64),other=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64)
        let lease=owner.lease,binding=try CityVehiclePoseBinding(session:owner,lease:lease),initial=owner.snapshot
        func reject(_ name:String,_ error:CityVehiclePoseError,_ body:()throws->Void)throws {
            do{try body()}catch let e as CityVehiclePoseError where e==error{return};throw Fail("unexpected admission: "+name)
        }
        try reject("foreign lease at sample",.unavailableOwner){_=try binding.sample(initial,lease:other.lease,displaySeconds:0)}
        for dt in [-1,0.100001,Double.nan,Double.infinity]{try reject("invalid display dt",.invalidSample){_=try binding.sample(initial,lease:lease,displaySeconds:dt)}}
        let f=try binding.sample(initial,lease:lease,displaySeconds:0)
        _=try owner.step(.init(steer:0,throttle:0.6,brake:0,handbrake:0,nitro:false),lease:lease)
        try reject("stale committed sample",.staleSnapshot){_=try binding.sample(initial,lease:lease,displaySeconds:0)}
        let s=owner.snapshot,frame=try binding.sample(s,lease:lease,displaySeconds:1/120)
        try require(try binding.withAccepted(f){_ in true}==nil,"old token loses authority on step")
        // Construct a *forged* invalid snapshot value only for refusal;
        // neither the binding nor the simulation accepts caller pose data.
        func changed(body:CitySupportVehicleBody,roll:Double=0)->CitySessionSnapshot {
            let p=s.pose
            let pose=CityMotionPose(body:body,time:p.time,s:p.s,heading:p.heading,yaw:p.yaw,slip:p.slip,grade:p.grade,bank:p.bank,airPitch:p.airPitch,landAt:p.landAt,gear:p.gear,recovering:p.recovering,rearWheel:p.rearWheel,frontWheel:p.frontWheel,longitudinal:p.longitudinal,lateral:p.lateral,yawRate:p.yawRate,reverse:p.reverse,backTimer:p.backTimer,tumbleRoll:roll,tumblePitch:p.tumblePitch,bankRate:p.bankRate,endRate:p.endRate)
            return .init(ticks:s.ticks,pose:pose,ground:s.ground,controls:s.controls,tyres:s.tyres,ax:s.ax,ay:s.ay,forces:s.forces,patch:s.patch)
        }
        var body=s.pose.body;body.x=Double.nan
        try reject("nonfinite pose",.invalidSample){_=try binding.sample(changed(body:body),lease:lease,displaySeconds:0)}
        body=s.pose.body;body.airborne=true
        try reject("unsupported flight",.unsupportedPose){_=try binding.sample(changed(body:body),lease:lease,displaySeconds:0)}
        try reject("unsupported rigid roll",.unsupportedPose){_=try binding.sample(changed(body:s.pose.body,roll:0.2),lease:lease,displaySeconds:0)}
        body=s.pose.body;body.x+=0.1
        try reject("forged finite body",.staleSnapshot){_=try binding.sample(changed(body:body),lease:lease,displaySeconds:0)}
        try require(try binding.withAccepted(frame){actual in
            try reject("reentrant sample",.nestedEncoding){_=try binding.sample(s,lease:lease,displaySeconds:0)}
            try reject("nested encoding",.nestedEncoding){_=try binding.withAccepted(actual){_ in true}}
            try reject("reentrant invalidate",.nestedEncoding){try binding.invalidateFrame()}
            return actual.snapshot==s
        }==true,"rejected samples did not retire valid current frame")
        try require(owner.snapshot==s&&s.patch==(try owner.wheelHistory(lease:lease)),"rejected samples did not alter physical state")
        try owner.pause(lease:lease)
        try require(try binding.withAccepted(frame){_ in true}==nil,"paused phase invalidates running frame")
        try reject("paused positive presentation dt",.invalidSample){_=try binding.sample(s,lease:lease,displaySeconds:1/120)}
        let paused=try binding.sample(s,lease:lease,displaySeconds:0)
        try require(paused.frontSpin==frame.frontSpin&&paused.rearSpin==frame.rearSpin,"paused sample no simulation time debt")
        try owner.resume(lease:lease)
        try require(try binding.withAccepted(paused){_ in true}==nil,"resumed phase cannot reuse paused token")
        let resumed=try binding.sample(s,lease:lease,displaySeconds:0)
        try binding.invalidateFrame();try require(try binding.withAccepted(resumed){_ in true}==nil,"external stage epoch invalidate even same tick")
        let restored=try binding.sample(s,lease:lease,displaySeconds:0)
        try require(restored.frontSpin==resumed.frontSpin&&restored.rearSpin==resumed.rearSpin,"invalidation retains actual visual axle phase")
        let foreign=try CityVehiclePoseBinding(session:other,lease:other.lease),foreignFrame=try foreign.sample(other.snapshot,lease:other.lease,displaySeconds:0)
        try require(try binding.withAccepted(foreignFrame){_ in true}==nil,"different bound owner's frame refused")
        _=try owner.retire(lease:lease)
        try require(try binding.withAccepted(restored){_ in true}==nil,"retired physics owner cannot present")
        try reject("retired physics lease",.unavailableOwner){_=try binding.sample(s,lease:lease,displaySeconds:0)}
        print("CITY_VEHICLE_POSE_HOST_PASS sourceSteps=\(counts.steps) visualSamples=\(sampleCount) sameTick=\(duplicateTickSamples) matrixCount=\(counts.models) maxMatrixAbs=\(counts.maxMatrix) scalarCount=\(counts.scalars) maxScalarAbs=\(counts.maxScalar) indexedWheelCorners=\(counts.corners) maxCornerMetres=\(counts.maxCorner) actualSourceNegatives=\(oracle.coverage.negativeSpin) distinctAxleSamples=\(oracle.coverage.distinctSpins); lifecycle/refusal controls passed, no Apple GPU/camera projection claim")
    }
}
