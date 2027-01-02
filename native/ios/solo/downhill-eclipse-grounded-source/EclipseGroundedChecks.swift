import Foundation

/// Original source-only layout3 ground replay. Separate beyond-normal-step
/// input proves the source's previous-corridor ownership without claiming reachability.
@main enum EclipseGroundedChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    typealias Comparison=EmberChecks.Comparison
    struct Identity:Decodable{let id:String,index,layout,direction:Int}
    struct TableRow:Decodable{let station:Double,xBits,zBits:String}
    struct Fork:Decodable{let half,halfSlope,spread,spreadSlope:Double,branchRows:[EclipseCorridor],actualCorridors:[[Double]],divider,halfGap:Double}
    struct Probe:Decodable{let kind:String,s,x:Double,direction:Int,road:EclipseRoadContext,point:EclipseRoadPoint,surface:EclipseRoadSurface,corridor:EclipseCorridor,fork:Fork}
    struct RenderRow:Decodable{let s:Double,coords:[Double],points:[[Float]],heading,bank:Double}
    struct Geometry:Decodable {let schemaVersion:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,tableRows:[TableRow],probes:[Probe],renderRows:[RenderRow]}
    struct SourceState:Decodable {let bank:Double?,ground:GroundedPassState,history:GroundedRideHistory,crest:CanyonCrestState}
    struct Pose:Decodable {let s,x,v,vx,yaw,heading,slip,yawRate,longitudinal,lateral,rollRate,pitchRate:Double;let support:Double,bank,railGap:Double?,airborne:Bool}
    struct Clock:Decodable {let hits:Int,cooldown,impactPeak:Double}
    struct Rail:Decodable{let fromX,curvature:Double,bound,naiveBound:EclipseCorridor,before,after:Pose,preHistory,postHistory:Clock,touched,sloped:Bool}
    struct Step:Decodable {let command:PassAssistCommand,expected:SourceState,world:EclipseRoadPoint,actualPrePostRail:Rail,targetX:Double}
    struct Divided:Decodable {let laneSamples:[String:Int],forkLanes:[[String:Int]],wrongLane,slopedChecks,slopedTouch,slopedNoTouch,innerTouches,outerTouches,slopedLongVelocityChanges,slopedLateralVelocityChanges,slopedYawChanges,naiveChanging:Int}
    struct Summary:Decodable {
        struct Seam:Decodable {let tick:Int,station:Double}
        let scenario:String,ticks,hits,takeoffs,landings,rolled,endOver,bodyEntryTicks,contactTicks:Int
        let firstSeam:Seam,firstHit:Int?,station,maxSpeed:Double,divided:Divided,actualSourceTwin,observerStateUnchangedAgainstUninstrumentedTwin,productActivation:Bool
    }
    struct Drive:Decodable{let schema:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,initial:SourceState,steps:[Step],summary:Summary}
    struct NegState:Decodable{let s,x,v,vx,yaw,yawRate,heading,slip:Double,railGap:Double?,hit:Int,cooldown,impact:Double}
    struct NegRow:Decodable{let direction:Int,physical:Double,ownerLane:Int,prev:Double,before:NegState,correctCorridor,wrongCorridor:EclipseCorridor,correct,wrong:Bool,after,naive:NegState}
    struct Negative:Decodable{let sourceRevision,sourceTree,ruleset:String,sourceOnly,syntheticBeyondNormalTick,actualDrive,productActivation:Bool,rows:[NegRow]}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws{if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws{do{try body()}catch{return};throw Fault(description:"unsupported scope accepted")}
    static func identity(_ s:Identity)throws{try require(s.id=="ridge15" && s.index==15 && s.layout==3 && s.direction==1,"foreign route")}
    static func scalar(_ cmp:inout Comparison,_ a:Double,_ b:Double,_ label:String)throws{try cmp.scalar(a,b,label,geometry:false)}
    static func sourceStep(_ ride:GroundedEclipseRide,_ r:EclipseGroundedReceipt,_ s:Step,_ tick:Int,_ cmp:inout Comparison)throws{
        try require(r.disposition == .advanced && r.attemptedTick==tick && r.committedTick==tick && !r.scoringAvailable && r.takeoff?.wouldLiftOff==false && ride.snapshot.crest==nil,"actual divided grounded at \(tick) \(r.disposition) \(r.component ?? "")")
        let v=s.actualPrePostRail
        try require(!s.expected.crest.airborne && s.expected.crest.airY==0 && s.expected.crest.landings==0 && s.expected.bank==nil,"source remained flat grounded")
        let got=ride.snapshot
        try cmp.all(got.ground,s.expected.ground,"ground \(tick)",geometry:false)
        try cmp.all(got.history,s.expected.history,"history \(tick)",geometry:false)
        try cmp.all(ride.worldPoint(),s.world,"world \(tick)",geometry:false)
        guard let owner=r.actualOwner,let p=r.preRail,let rail=r.rail,let lift=r.takeoff else{throw Fault(description:"missing actual owner or contact receipt \(tick)")}
        try cmp.all(owner,v.bound,"previous x corridor \(tick)",geometry:false)
        try require(v.sloped==(owner.minSlope != 0 || owner.maxSlope != 0) && rail.touched==v.touched && rail.newHit==(v.postHistory.hits>v.preHistory.hits),"exact branch and hit \(tick)")
        let pre=v.before
        let pairs:[(Double,Double,String)]=[(p.motion.s,pre.s,"pre station"),(p.motion.x,pre.x,"pre lateral"),(p.motion.v,pre.v,"pre speed"),(p.motion.vx,pre.vx,"pre vx"),(p.motion.yaw,pre.yaw,"pre yaw"),(p.motion.heading,pre.heading,"pre heading"),(p.motion.slip,pre.slip,"pre slip"),(p.motion.longitudinal,pre.longitudinal,"pre body longitudinal"),(p.motion.lateral,pre.lateral,"pre body lateral"),(p.motion.yawRate,pre.yawRate,"pre yawRate"),(p.rollRate,pre.rollRate,"pre rollRate"),(p.pitchRate,pre.pitchRate,"pre pitchRate"),(p.input.fromX,v.fromX,"actual previous owner x"),(p.input.curvature,v.curvature,"arrival curvature"),(lift.support,pre.support,"pre support")]
        for (x,y,label) in pairs{try scalar(&cmp,x,y,"\(label) \(tick)")}
        let a=got.ground.motion,b=v.after,w=got.ground.suspension
        let after:[(Double,Double,String)]=[(a.s,b.s,"post station"),(a.x,b.x,"post lateral"),(a.v,b.v,"post speed"),(a.vx,b.vx,"post vx"),(a.yaw,b.yaw,"post yaw"),(a.heading,b.heading,"post heading"),(a.slip,b.slip,"post slip"),(a.longitudinal,b.longitudinal,"post longitudinal"),(a.lateral,b.lateral,"post body lateral"),(a.yawRate,b.yawRate,"post yawRate"),(w.rollRate,b.rollRate,"post rollRate"),(w.pitchRate,b.pitchRate,"post pitchRate"),(got.history.cooldown,v.postHistory.cooldown,"post cooldown"),(got.history.impactPeak,v.postHistory.impactPeak,"post peak")]
        for (x,y,label) in after{try scalar(&cmp,x,y,"\(label) \(tick)")}
        try cmp.all(got.history.railGap as Any,b.railGap as Any,"post rail gap \(tick)",geometry:false)
        try require(got.history.hits==v.postHistory.hits && a.x>=owner.min-1e-8 && a.x<=owner.max+1e-8,"post state retained owner \(tick)")
    }
    static func syntheticState(_ p:NegState)->PassRailState {.init(body:.init(s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,rollRate:0,pitchRate:0,impact:p.impact,impactSpeed:0,railGap:p.railGap,airborne:false,prototype:false,bodyContact:false,tumbleRoll:0,tumblePitch:0),dynamics:.init(yawRate:p.yawRate,longitudinal:0,lateral:0,frontFlex:0,rearFlex:0),chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),hits:p.hit,cooldown:p.cooldown,impactPeak:0)}
    static func syntheticCompare(_ p:PassRailState,_ b:NegState,_ cmp:inout Comparison)throws{let a=p.body;for (x,y,n) in [(a.s,b.s,"s"),(a.x,b.x,"x"),(a.v,b.v,"v"),(a.vx,b.vx,"vx"),(a.yaw,b.yaw,"yaw"),(a.heading,b.heading,"heading"),(a.slip,b.slip,"slip"),(p.dynamics.yawRate,b.yawRate,"yawRate"),(p.cooldown,b.cooldown,"cooldown"),(a.impact,b.impact,"impact")]{try scalar(&cmp,x,y,"synthetic \(n)")};try cmp.all(a.railGap as Any,b.railGap as Any,"synthetic gap",geometry:false);try require(p.hits==b.hit,"synthetic hits")}
    static func main()throws {
        let args=CommandLine.arguments;try require(args.count==2 || args.count==3,"source fixture root [single actual scenario]")
        let root=URL(fileURLWithPath:args[1]),dec=JSONDecoder(),geo=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent("eclipse-geometry/oracle.json")))
        try identity(geo.route);try require(geo.schemaVersion==1 && geo.sourceRevision==EclipseDividedRoute.sourceRevision && geo.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && geo.ruleset==StockPassMode.supportedRuleset,"source identity")
        let mode=try StockPassMode(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true),route=try EclipseDividedRoute(mode:mode)
        try require(route.id=="ridge15" && route.index==15 && route.layout==3 && route.direction==1 && route.divided && !route.banked && geo.tableRows.count==4801 && geo.probes.count==21186 && geo.renderRows.count==1201,"frozen source scope")
        for (i,row) in geo.tableRows.enumerated(){let p=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==p.x.bitPattern && UInt64(row.zBits,radix:16)==p.z.bitPattern,"table \(i)")}
        var geometry=Comparison(),count=0,uphill=0,split=0
        for p in geo.probes {
            if p.direction != 1 {uphill+=1;continue};count+=1
            try geometry.all(route.context(at:p.s),p.road,"road \(p.kind)",geometry:true);try geometry.all(route.point(at:p.s,lateral:p.x),p.point,"point \(p.kind)",geometry:true);try geometry.all(route.surface(at:p.s,lateral:p.x),p.surface,"surface \(p.kind)",geometry:true);try geometry.all(route.corridor(at:p.s,lateral:p.x),p.corridor,"corridor \(p.kind)",geometry:true)
            let shape=try route.shape(at:p.s),f=p.fork
            for (a,b,n) in [(shape.half,f.half,"half"),(shape.halfSlope,f.halfSlope,"halfSlope"),(shape.spread,f.spread,"spread"),(shape.spreadSlope,f.spreadSlope,"spreadSlope"),(shape.half+shape.spread*0.5,f.divider,"divider"),(shape.spread*0.5,f.halfGap,"halfGap")]{try geometry.scalar(a,b,n,geometry:true)}
            for i in [-1,0,1]{try geometry.all(route.branch(at:p.s,lane:i),f.branchRows[i+1],"branch \(i)",geometry:true)}
            let intervals=try route.corridors(at:p.s);try require(intervals.count==f.actualCorridors.count,"divider topology \(p.s)");if intervals.count==3{split+=1}
            for (a,b) in zip(intervals,f.actualCorridors){try require(a.count==2&&b.count==2,"interval count");for (x,y) in zip(a,b){try geometry.scalar(x,y,"actual interval",geometry:true)}}
        }
        try require(count==20343 && uphill==843 && split>0,"all downhill fork controls")
        var renderWords=0;for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.coords.count==9 && row.points.count==9 && row.bank==0,"render row identity");for (x,expected) in zip(row.coords,row.points){let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original three strips Float32 row \(i)");renderWords+=3}}
        try require(renderWords==32427 && route.context(at:2400).height == -152,"source drop and render words")
        print("ECLIPSE_NATIVE_DIVIDED_GEOMETRY_PASS table=4801 downhillProbes=\(count) uphillExcluded=\(uphill) threeCorridorProbes=\(split) renderWords=\(renderWords) numeric=\(geometry.numeric) max=\(geometry.maxAbsolute) productActivation=false")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        for i in [-1,0,6,8,9,10,11,12,13,14,16,Int.max]{try reject{_=try EclipseDividedRoute(mode:mode,index:i)}}
        for l in [0,1,2]{try reject{_=try EclipseDividedRoute(mode:mode,layout:l)}};try reject{_=try EclipseDividedRoute(mode:mode,direction:-1)};try reject{_=try EclipseDividedRoute(mode:mode,version:3)};try reject{_=try route.branch(at:0,lane:2)};try reject{_=try route.point(at:.nan,lateral:0)}
        try reject{_=try GroundedEclipseRide(vehicleID:1,configuration:cfg)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,layout:2)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,direction:-1)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,event:"attack")};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,forecast:"rain")};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)};try reject{_=try GroundedEclipseRide(vehicleID:31,configuration:cfg,allowsPracticePureRoll:true)}
        try reject{_=try NativeDownhillPracticeRoute(index:15,layout:3,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:15,layout:2,direction:1)};try reject{_=try SaltglassPassRoute(mode:mode,index:15,layout:3)}
        let old=try dec.decode(Negative.self,from:Data(contentsOf:root.appendingPathComponent("eclipse-divider-owner-synthetic-negative.json")))
        try require(old.sourceRevision==geo.sourceRevision && old.sourceTree==geo.sourceTree && old.ruleset==geo.ruleset && old.sourceOnly && old.syntheticBeyondNormalTick && !old.actualDrive && !old.productActivation && old.rows.count==4,"explicit separate synthetic owner control")
        let rail=try NativeEclipseDividedRail(vehicleID:31,mode:mode,route:route);var ne=Comparison(),negatives=0
        for row in old.rows where row.direction==1 {let p=row.before;var correct=syntheticState(p),wrong=correct;let curvature=try route.curvature(at:p.s);try ne.all(rail.owner(station:p.s,previousX:row.prev),row.correctCorridor,"correct owner",geometry:false);try ne.all(rail.owner(station:p.s,previousX:p.x),row.wrongCorridor,"naive owner",geometry:false);let a=try rail.resolve(state:&correct,input:.init(fromX:row.prev,curvature:curvature)),b=try rail.resolve(state:&wrong,input:.init(fromX:p.x,curvature:curvature));try require(a.touched && a.newHit && !b.touched && !b.newHit && row.correct && !row.wrong && row.correctCorridor.lane==row.ownerLane,"actual source counterexample")
            try syntheticCompare(correct,row.after,&ne);try syntheticCompare(wrong,row.naive,&ne);negatives+=1}
        try require(negatives==3,"three downhill synthetic controls");print("ECLIPSE_NATIVE_SYNTHETIC_PREVIOUS_OWNER_NEGATIVE_PASS downhill=3 uphillExcluded=1 actualDrive=false numeric=\(ne.numeric) max=\(ne.maxAbsolute) correctTouches=3 naiveTouches=0")
        let cases:[(String,Int,Int,Int,Int,Int?,Int,Int)]=[("center",10985,10550,0,0,nil,2175,0),("left",10953,10519,0,0,nil,6683,0),("right",10950,10517,0,0,nil,6672,0),("plaza-switch",10955,10522,0,0,nil,6680,0),("inner-left-rail",11406,10973,3,180,1335,7135,180),("inner-right-rail",11409,10976,2,46,1312,7131,46),("outer-left-rail",10966,10533,1,5,1405,6694,5),("high-right",6606,6350,0,0,nil,3943,0),("divider-refusal",11030,10596,1,3566,983,4420,0)]
        var total=0,words=0,maxDelta=0.0,totalSloped=0,totalSlopedTouches=0
        for (name,ticks,seamExpected,hitsExpected,touchesExpected,firstHitExpected,slopedExpected,slopedTouchesExpected) in cases where args.count==2 || args[2]==name {
            let tape=try dec.decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent("eclipse-\(name).json")));try identity(tape.route)
            let d=tape.summary;try require(tape.schema==1 && tape.sourceRevision==geo.sourceRevision && tape.sourceTree==geo.sourceTree && tape.ruleset==geo.ruleset && tape.steps.count==ticks && d.actualSourceTwin && d.observerStateUnchangedAgainstUninstrumentedTwin && !d.productActivation,"exact actual source tape")
            try require(d.scenario==name && d.ticks==ticks && d.firstSeam.tick==seamExpected && d.hits==hitsExpected && d.contactTicks==touchesExpected && d.firstHit==firstHitExpected && d.takeoffs==0 && d.landings==0 && d.rolled==0 && d.divided.slopedChecks==slopedExpected && d.divided.slopedTouch==slopedTouchesExpected,"frozen actual source case")
            var ride=try GroundedEclipseRide(vehicleID:31,configuration:cfg),cmp=Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,sloped=0,slopedTouches=0,maxSpeed=0.0,inner=0,outer=0,lanes:[String:Int]=[:],forkLanes:[[String:Int]]=[[:],[:]],dividerRefusal=0,longChanges=0,lateralChanges=0,yawChanges=0
            try cmp.all(ride.snapshot.ground,tape.initial.ground,"initial ground",geometry:false);try cmp.all(ride.snapshot.history,tape.initial.history,"initial history",geometry:false)
            for (i,s) in tape.steps.enumerated(){let tick=i+1,r=ride.step(s.command);try sourceStep(ride,r,s,tick,&cmp);let p=ride.snapshot.ground.motion,b=r.actualOwner!,pre=r.preRail!.motion,shape=try route.shape(at:p.s)
                if shape.spread>0{let key=String(b.lane);lanes[key,default:0]+=1;let q=p.s-2400*floor(p.s/2400),fork=q<1120 ? 0:1;forkLanes[fork][key,default:0]+=1;let desired=name=="center" ? 0 : (name=="plaza-switch" ? (fork==0 ? -1:1) : (["left","inner-left-rail","outer-left-rail"].contains(name) ? -1:1));if b.lane != desired{dividerRefusal+=1}}
                if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;firstHit=firstHit ?? tick};if seam==nil && p.s>=2400{seam=tick};maxSpeed=max(maxSpeed,p.v)
                if b.minSlope != 0 || b.maxSlope != 0 {sloped+=1;if r.rail?.touched==true{slopedTouches+=1;let correction=pre.x-p.x;try require(abs(correction)>1e-10,"actual sloped touch has explicit correction side");let side=correction>0 ? 1:-1;if side==b.lane{outer+=1}else{inner+=1};if abs(p.v-pre.v)>1e-10{longChanges+=1};if abs(p.vx-pre.vx)>1e-10{lateralChanges+=1};if abs(p.yawRate-pre.yawRate)>1e-10{yawChanges+=1}}}
            }
            try require(seam==seamExpected && hits==hitsExpected && touches==touchesExpected && firstHit==firstHitExpected && ride.snapshot.ground.motion.s>=2500,"actual physical terminal \(name)")
            try require(abs(ride.snapshot.ground.motion.s-d.station)<1e-6 && abs(maxSpeed-d.maxSpeed)<1e-6 && sloped==slopedExpected && slopedTouches==slopedTouchesExpected && lanes==d.divided.laneSamples && forkLanes==d.divided.forkLanes,"source topology and sloped ownership \(name) lanes=\(lanes) source=\(d.divided.laneSamples)")
            // Contact side derives from the actual native signed penetration correction, not a lane ID or expected result.
            try require(dividerRefusal==d.divided.wrongLane && inner==d.divided.innerTouches && outer==d.divided.outerTouches && longChanges==d.divided.slopedLongVelocityChanges && lateralChanges==d.divided.slopedLateralVelocityChanges && yawChanges==d.divided.slopedYawChanges,"explicit source divider refusal, inner/outer sides and impulse effects \(name)")
            total+=ticks;words+=cmp.numeric;maxDelta=max(maxDelta,cmp.maxAbsolute);totalSloped+=sloped;totalSlopedTouches+=slopedTouches
            print("ECLIPSE_NATIVE_ACTUAL_DIVIDED_GROUNDED_PASS scenario=\(name) ticks=\(ticks) seam=\(seam!) hits=\(hits) touches=\(touches) slopedChecks=\(sloped) slopedTouches=\(slopedTouches) inner=\(inner) outer=\(outer) lanes=\(lanes) words=\(cmp.numeric) max=\(cmp.maxAbsolute) speed=\(maxSpeed) normalSpeedChanges=\(longChanges),\(lateralChanges),\(yawChanges) dividerRefusal=\(dividerRefusal) productActivation=false")
        }
        if args.count==2{try require(total==95260 && totalSloped==51533 && totalSlopedTouches==231,"all actual divided drives");print("ECLIPSE_NATIVE_FULL_DIVIDED_GROUNDED_PASS ticks=\(total) slopedChecks=\(totalSloped) slopedTouches=\(totalSlopedTouches) numeric=\(words) max=\(maxDelta) nativeFlightAdmission=false productActivation=false")}
    }
}
