import Foundation

struct PhysicalTape:Decodable {
    struct Expected:Decodable {let ticks:Int,pose:CityMotionPose,recoveryWarp:Int}
    struct Row:Decodable {let command:PassAssistCommand,expected:Expected}
    struct Recover:Decodable {
        struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
        struct Selection:Decodable {let point:Point?}
        let tick:Int,selection:Selection,before,after:Expected
    }
    struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String}
    struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],recoveries:[Recover],blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
struct SourceTape:Decodable {
    struct Sample:Decodable {
        struct Pose:Decodable {
            let direction,bearing,base,frontSpin,rearSpin,rack,braking:Double
            let matrices:[[Double]]
        }
        let tick,warp:Int
        let time:Double,dt:Double?
        let phase:String,reason:String?,reset:Bool?,supported:Bool
        let pose:Pose?
        // The independent source producer may also qualify camera, terrain
        // or explicit reason. This test consumes pose only.
    }
    struct Trace:Decodable {let name:String,rows:[Sample]}
    let pin,tree,sourceDigest:String,traces:[Trace]
}
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
@main enum AdvancedPoseChecks {
    struct Stats {
        var ticks=0,warps=0,blocked=0,samples=0,resetWarps=0,models=0,words=0,scalars=0,negative=0,duplicate=0
        var maxScalar=0.0,maxMatrix=0.0
        mutating func compare(_ frame:CityAdvancedVehiclePoseBinding.Frame,_ sample:SourceTape.Sample,_ label:String)throws{
            guard let p=sample.pose else{throw Fail(label+" missing original source pose")}
            let f=frame.pose
            try require(f.snapshot.ticks==sample.tick&&f.snapshot.pose.time==sample.time&&f.snapshot.recoveryWarp==sample.warp&&frame.didReset==sample.reset&&frame.displaySeconds==sample.dt,label+" exact source warp/reset identity")
            let actual=[f.direction,f.sceneBearing,f.verticalBase,f.frontSpin,f.rearSpin,f.rack.angle,f.braking],want=[p.direction,p.bearing,p.base,p.frontSpin,p.rearSpin,p.rack,p.braking]
            for (g,w) in zip(actual,want){let e=abs(g-w);maxScalar=max(maxScalar,e);scalars+=1;try require(g.isFinite&&e<2e-8,label+" source scalar \(g) != \(w), \(e)")}
            let m=[f.chassis,f.sprung,f.frontLeft,f.frontRight,f.rearLeft,f.rearRight]
            try require(f.optics==f.sprung && p.matrices.count==6,label+" source body/optic identity")
            for (g,w) in zip(m,p.matrices) {
                try require(w.count==16,label+" source matrix size")
                for (a,b) in zip(g.columns,w){let e=abs(a-b);maxMatrix=max(maxMatrix,e);words+=1;try require(a.isFinite&&e<2e-8,label+" source matrix \(a) != \(b), \(e)")}
                models+=1
            }
            samples+=1
        }
    }
    @MainActor static func owner(_ start:CitySessionStart,_ archive:CityTileArchive,_ registry:CityTrafficRegistry)throws->CityVehicleSession {
        let tiles=(start == .trafficOncomingPass || start == .towerGraded) ? [169,170,187,188]:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
            checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    @MainActor static func frozen(_ s:CityVehicleSession,_ expected:CitySessionSnapshot,_ what:String)throws{
        try require(s.snapshot==expected&&s.wheelHistory(lease:s.lease)==expected.patch&&s.trafficHistory(lease:s.lease)==expected.trafficHistory&&s.streetHistory(lease:s.lease)==expected.streetHistory,what+" changed actual physical state")
    }
    @MainActor static func comparePhysical(_ s:CitySessionSnapshot,_ w:PhysicalTape.Expected,_ label:String)throws{
        try require(s.ticks==w.ticks&&s.pose.time==w.pose.time&&s.recoveryWarp==w.recoveryWarp,label+" real source time/warp")
        let p=s.pose,q=w.pose,a=p.body,b=q.body
        for (x,y) in zip([a.x,a.z,a.altitude,a.azimuth,a.v,p.s,p.frontWheel,p.rearWheel,p.airPitch,p.bank,p.grade,p.slip],[b.x,b.z,b.altitude,b.azimuth,b.v,q.s,q.frontWheel,q.rearWheel,q.airPitch,q.bank,q.grade,q.slip]){
            try require(abs(x-y)<2e-8,label+" independent physical source pose")
        }
    }
    @MainActor static func step(_ s:CityVehicleSession,_ row:PhysicalTape.Row)throws{
        let x=s.snapshot.pose.body.x,wanted=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:s.tileIDs
        if wanted != s.tileIDs{_=try s.admit(wanted,lease:s.lease)}
        let next=try s.step(row.command,lease:s.lease);try comparePhysical(next,row.expected,"tick\(next.ticks)")
    }
    @MainActor static func recover(_ s:CityVehicleSession,_ action:PhysicalTape.Recover)throws->CityRecoveryReceipt {
        try comparePhysical(s.snapshot,action.before,"before original Recover")
        guard let point=try s.recoveryPoint(lease:s.lease),let target=action.selection.point else{throw Fail("actual Recover selection missing")}
        try require(point.selection.point.x==target.x&&point.selection.point.z==target.z&&point.selection.point.azimuth==target.azimuth&&point.selection.point.s==target.s,"actual original recovery target")
        let before=s.snapshot,next=try s.recover(point,lease:s.lease)
        try comparePhysical(next,action.after,"after original Recover")
        try require(next.ticks==before.ticks&&next.pose.time==before.pose.time&&next.pose.s==before.pose.s&&next.recoveryWarp==before.recoveryWarp!+1,"actual same-clock travel")
        return point
    }
    @MainActor static func controls(_ tape:PhysicalTape,_ archive:CityTileArchive,_ east:CityTileArchive,_ registry:CityTrafficRegistry)throws {
        let tr=tape.traces.first{$0.name=="recover-west-reverse"}!
        let s=try owner(tr.start,archive,registry),other=try owner(tr.start,archive,registry)
        let old=try CityVehicleSession(archive:east,referenceTrig:.node24LinuxX64)
        func reject(_ expected:CityVehiclePoseError,_ label:String,_ body:()throws->Void)throws{
            do{try body()}catch let e as CityVehiclePoseError{try require(e==expected,label+" wrong error \(e)");return}
            throw Fail(label+" unexpectedly accepted")
        }
        try reject(.unavailableOwner,"legacy owner not advanced"){_=try CityAdvancedVehiclePoseBinding(session:old,lease:old.lease)}
        try reject(.unavailableOwner,"foreign lease"){_=try CityAdvancedVehiclePoseBinding(session:s,lease:other.lease)}
        let binding=try CityAdvancedVehiclePoseBinding(session:s,lease:s.lease),foreign=try CityAdvancedVehiclePoseBinding(session:other,lease:other.lease)
        var run=try binding.begin();let otherRun=try foreign.begin()
        try reject(.invalidSample,"second active epoch"){_=try binding.begin()}
        var f=try binding.sample(run:run,displaySeconds:0)
        try require(f.didReset && !f.didResetForWarp&&f.physicalOwner==ObjectIdentifier(s),"actual initial presentation owner")
        let foreignFrame=try foreign.sample(run:otherRun,displaySeconds:0)
        try require(try binding.withAccepted(foreignFrame,run:run){_ in true}==nil,"foreign frame same numeric pose")
        try reject(.staleSnapshot,"foreign run"){_=try binding.sample(run:otherRun,displaySeconds:0)}
        let before=tr.recoveries[0].tick
        for i in 0..<before {
            try step(s,tr.rows[i])
            if i%7==0 || i==before-1 {
                let prior=f
                f=try binding.sample(run:run,displaySeconds:1/60)
                try require(!f.didReset && !f.didResetForWarp,"ordinary driving must not reset wheel phase")
                try require(try binding.withAccepted(prior,run:run){_ in true}==nil,"new source pose superseded old")
            }
        }
        let frozenBefore=s.snapshot,oldFrame=f
        let phase=f.pose.frontSpin,actualOdometer=(s.snapshot.pose.s/CityVehiclePoseAsset.radius).truncatingRemainder(dividingBy:2*Double.pi)
        try require(abs(phase-actualOdometer)>1e-4 || abs(f.pose.rearSpin-actualOdometer)>1e-4,"real source reverse phase is a discriminating non-neutral witness")
        // Real explicit same-clock pause/resume stage cut preserves, not
        // recreates, rack phase. The old token is revoked.
        try binding.invalidate();try s.pause(lease:s.lease);run=try binding.begin()
        try require(try binding.withAccepted(oldFrame,run:run){_ in true}==nil,"retired pose run")
        try reject(.invalidSample,"paused positive display dt"){_=try binding.sample(run:run,displaySeconds:1/120)}
        let paused=try binding.sample(run:run,displaySeconds:0)
        try require(!paused.didReset&&paused.pose.frontSpin==phase&&paused.pose.rearSpin==f.pose.rearSpin,"pause must retain actual axle phase")
        try binding.invalidate();try s.resume(lease:s.lease);run=try binding.begin()
        f=try binding.sample(run:run,displaySeconds:0)
        try require(!f.didReset&&f.pose.frontSpin==phase&&f.pose.rearSpin==paused.pose.rearSpin,"resume must preserve axle phase")
        try frozen(s,frozenBefore,"presentation pause/resume")
        // Real consumed receipt and same-clock warp; do NOT distribute a
        // manual resetView flag. Invalid subsequent sample cannot consume
        // the committed reset.
        let consumed=try recover(s,tr.recoveries[0]),after=s.snapshot
        try require(try binding.withAccepted(f,run:run){_ in true}==nil,"same-clock Recover old frame")
        try reject(.invalidSample,"failed sample after real warp"){_=try binding.sample(run:run,displaySeconds:.nan)}
        // A genuine failed source Recover must not change actual warp/reset.
        do{_=try s.recover(consumed,lease:s.lease);throw Fail("consumed Recover accepted")}catch CityRecoverError.staleReceipt{}
        try frozen(s,after,"failed Recover")
        let recovered=try binding.sample(run:run,displaySeconds:0)
        try require(recovered.didReset&&recovered.didResetForWarp,"actual same-clock warp must force reset")
        try require(recovered.pose.frontSpin==actualOdometer&&recovered.pose.rearSpin==actualOdometer&&recovered.pose.sceneBearing==s.snapshot.pose.body.azimuth&&recovered.pose.verticalBase==s.snapshot.pose.body.altitude,"actual warp resets to source odometer/bearing/base")
        let same=try binding.sample(run:run,displaySeconds:0)
        try require(!same.didReset&&same.pose.frontSpin==recovered.pose.frontSpin,"duplicate post-Recover sample no reset/debt")
        try reject(.invalidSample,"invalid display dt leaves current"){_=try binding.sample(run:run,displaySeconds:0.100001)}
        try require(try binding.withAccepted(same,run:run){_ in
            try reject(.nestedEncoding,"nested sample"){_=try binding.sample(run:run,displaySeconds:0)}
            try reject(.nestedEncoding,"nested invalidate"){try binding.invalidate()}
            try reject(.nestedEncoding,"nested retire"){try binding.retire()}
            return true
        }==true,"rejected nested requests changed current pose")
        // Actual physical caller mutation during a read is detectable even
        // though this read owner cannot itself lock the Stage scheduler.
        let post:Bool?=try binding.withAccepted(same,run:run){_ in
            try step(s,tr.rows[before]);return true
        }
        try require(post==nil,"post-read actual physical change must reject old result")
        let advanced=try binding.sample(run:run,displaySeconds:1/120)
        let live=try binding.sample(run:run,displaySeconds:0,resetView:true)
        try require(live.didReset && !live.didResetForWarp && live.displaySeconds==0 && advanced.physicalOwner==live.physicalOwner,
                    "explicit view reselect retains actual owner and accepted display cadence")
        let physical=s.snapshot
        try binding.retire()
        try require(try binding.withAccepted(live,run:run){_ in true}==nil,"retired pose binding")
        try frozen(s,physical,"visual retirement")
        // Real replacement owner may start with identical numeric snapshot;
        // never reuse old binding identity or old camera pose.
        let replacement=try owner(tr.start,archive,registry),newBinding=try CityAdvancedVehiclePoseBinding(session:replacement,lease:replacement.lease),newRun=try newBinding.begin()
        let new=try newBinding.sample(run:newRun,displaySeconds:0)
        try require(new.physicalOwner != live.physicalOwner && new.didReset && !new.didResetForWarp,"actual replacement owner reset")
        try require(try newBinding.withAccepted(live,run:newRun){_ in true}==nil,"replacement refuses old source frame")
        _=try replacement.retire(lease:replacement.lease)
        try require(try newBinding.withAccepted(new,run:newRun){_ in true}==nil,"retired physical owner refuses current")
        try newBinding.retire();_=try s.retire(lease:s.lease)
        try foreign.retire();_=try other.retire(lease:other.lease);_=try old.retire(lease:old.lease)
        // Actual repeated same-clock/same-position Orbital travel at tick 0.
        let repeated=tape.traces.first{$0.name=="recover-initial-twice"}!,zero=try owner(repeated.start,archive,registry),z=try CityAdvancedVehiclePoseBinding(session:zero,lease:zero.lease)
        let zr=try z.begin()
        var zf=try z.sample(run:zr,displaySeconds:0)
        for action in repeated.recoveries {
            _=try recover(zero,action)
            try require(try z.withAccepted(zf,run:zr){_ in true}==nil,"actual repeated tick-zero warp retains old frame")
            zf=try z.sample(run:zr,displaySeconds:0)
            try require(zf.didResetForWarp&&zf.didReset,"each actual observed zero-clock warp resets")
        }
        try z.retire();_=try zero.retire(lease:zero.lease)
        print("X32_ADVANCED_POSE_CONTROL_PASS actual reverse phase, 3 same-clock Recover including twice at tick0; invalid/stale/nested/display failure; pause/resume epoch, post-read physical mutation, retired/replacement owner")
    }

    @MainActor static func replay(_ tape:PhysicalTape,_ oracle:SourceTape,_ archive:CityTileArchive,_ registry:CityTrafficRegistry)throws {
        var stats=Stats()
        try require(oracle.pin==tape.sourceRevision&&oracle.tree==tape.sourceTree&&oracle.sourceDigest=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7"&&tape.traces.map(\.name)==oracle.traces.map(\.name),"source trace identities")
        for (tr,o) in zip(tape.traces,oracle.traces) {
            let s=try owner(tr.start,archive,registry),binding=try CityAdvancedVehiclePoseBinding(session:s,lease:s.lease)
            var run=try binding.begin(),index=0,actionIndex=0,last:CityAdvancedVehiclePoseBinding.Frame?,lastWarp:Int?
            func consume(_ phase:String)throws {
                while index<o.rows.count {
                    let ref=o.rows[index];if ref.phase != phase || ref.tick != s.snapshot.ticks || ref.warp != s.snapshot.recoveryWarp{break}
                    index+=1
                    try require(ref.supported,tr.name+" unexpected unsupported committed source pose")
                    let now=s.snapshot
                    let prior=last,previousWarp=lastWarp
                    guard let dt=ref.dt else{throw Fail(tr.name+" source display interval missing")}
                    let f=try binding.sample(run:run,displaySeconds:dt,resetView:false)
                    // Oracle resets only first sample or actual committed
                    // travel; independent source reset is checked, never fed.
                    try require(f.didResetForWarp==(previousWarp.map{$0 != ref.warp} ?? false),tr.name+" real warp reset witness")
                    if f.didResetForWarp{stats.resetWarps+=1}
                    if let prior{
                        try require(try binding.withAccepted(prior,run:run){_ in true}==nil,tr.name+" previous pose current")
                        if prior.pose.snapshot.ticks==f.pose.snapshot.ticks{stats.duplicate+=1}
                    }
                    try stats.compare(f,ref,tr.name+"/\(phase)/\(ref.tick)")
                    try require(try binding.withAccepted(f,run:run){$0.sprung==f.pose.sprung}==true,tr.name+" fresh actual sample")
                    try frozen(s,now,tr.name+" source pose read");last=f;lastWarp=ref.warp
                }
            }
            func actions()throws {
                while actionIndex<tr.recoveries.count&&tr.recoveries[actionIndex].tick==s.snapshot.ticks {
                    try consume("beforeRecover")
                    let prior=last,point=try recover(s,tr.recoveries[actionIndex])
                    stats.warps+=1;actionIndex+=1
                    if let prior{try require(try binding.withAccepted(prior,run:run){_ in true}==nil,tr.name+" actual old warp receipt")}
                    let next=s.snapshot
                    do{_=try s.recover(point,lease:s.lease);throw Fail(tr.name+" accepted duplicate physical Recover")}catch CityRecoverError.staleReceipt{}
                    try frozen(s,next,tr.name+" duplicate Recover rejection")
                    // Explicit Stage cut preserves original axle history;
                    // wrapper still detects committed warp independently.
                    try binding.invalidate();run=try binding.begin()
                    try consume("afterRecover")
                }
            }
            try comparePhysical(s.snapshot,tr.initial,tr.name+"/initial")
            try consume("initial");try actions()
            if tr.name=="recover-missing-gradient" || tr.name=="recover-missing-center" {
                let before=s.snapshot
                do{let result=try s.recoveryPoint(lease:s.lease);try require(result==nil,tr.name+" fabricated unavailable recovery target")}
                catch CityCheckpointError.missingTerrain{}
                try frozen(s,before,tr.name+" missing physical selection")
                if let last{try require(try binding.withAccepted(last,run:run){_ in true}==true,tr.name+" failed selection reset current pose")}
            }
            for row in tr.rows {
                try step(s,row);stats.ticks+=1
                if let last{try require(try binding.withAccepted(last,run:run){_ in true}==nil,tr.name+" old physical tick current")}
                try consume("step");try consume("repeat");try actions()
            }
            if let stop=tr.blocked {
                let before=s.snapshot
                do{_=try s.step(stop.command,lease:s.lease);throw Fail(tr.name+" unsupported source step admitted")}
                catch CityWallError.unsupportedRounded{try require(stop.reason=="rounded",tr.name+" actual rounded refusal")}
                catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge",tr.name+" actual ridge refusal")}
                catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight",tr.name+" actual flight refusal")}
                catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock",tr.name+" actual line-lock refusal")}
                try frozen(s,before,tr.name+" rejected uncommitted source step")
                stats.blocked+=1
                while index<o.rows.count && o.rows[index].phase=="blocked" {
                    try require(!o.rows[index].supported && o.rows[index].pose==nil && o.rows[index].reason==stop.reason && o.rows[index].tick==stop.tick,tr.name+" blocked source pose fabricated")
                    index+=1
                }
                try binding.invalidate()
                if let last{try require(try binding.withAccepted(last,run:run){_ in true}==nil,tr.name+" refusal epoch old frame")}
            }
            try require(index==o.rows.count&&actionIndex==tr.recoveries.count,tr.name+" exact all source presentation samples")
            let end=s.snapshot;try binding.retire();try frozen(s,end,tr.name+" visual retirement")
            if let last{try require(try binding.withAccepted(last,run:run){_ in true}==nil,tr.name+" retired visual source")}
            _=try s.retire(lease:s.lease)
        }
        try require(stats.ticks==9686&&stats.warps==13&&stats.resetWarps==13&&stats.blocked==4&&stats.samples==3080&&stats.models==18480&&stats.words==295680&&stats.scalars==21560&&stats.duplicate==275,"complete actual source pose replay")
        print("X32_ADVANCED_POSE_SOURCE_PASS ticks=\(stats.ticks) Recover=\(stats.warps) resets=\(stats.resetWarps) blocked=\(stats.blocked) samples=\(stats.samples) sameTick=\(stats.duplicate) models=\(stats.models) matrixWords=\(stats.words) scalars=\(stats.scalars) maxMatrixAbs=\(stats.maxMatrix) maxScalarAbs=\(stats.maxScalar)")
    }

    @MainActor static func main() {
        do{
            let a=CommandLine.arguments;try require(a.count==5 || a.count==6,"expected legacy east, advanced west, registry, exact original recovery tape, optional pose tape")
            func data(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
            let east=try CityTileArchive(data:data(1)),west=try CityTileArchive(data:data(2),scope:.qualifiedWest),registry=try CityTrafficRegistry(data:data(3)),tape=try JSONDecoder().decode(PhysicalTape.self,from:data(4))
            try require(tape.sourceRevision==CityTileGrid.sourceRevision&&tape.sourceTree==CityTileGrid.sourceTree,"actual canonical source provenance")
            try controls(tape,west,east,registry)
            if a.count==6{try replay(tape,JSONDecoder().decode(SourceTape.self,from:data(5)),west,registry)}
        }catch{print("X32_ADVANCED_POSE_FAIL: \(error)");exit(1)}
    }
}
