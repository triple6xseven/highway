import Foundation
private struct Oracle:Decodable{
    struct Road:Decodable {
        struct Sample:Decodable{let d,x:Double;let roadside:Bool;let point:[Double]}
        let station:Double,seed:UInt32,wide,reverse:Bool,samples:[Sample]
    }
    struct Stage:Decodable{let s:Double,start,district:Int,label:String,sea,magic:Double}
    struct Prism:Decodable{let seed:UInt32,i:Int,s,x:Double}
    struct Pose:Decodable{let input,matrix:[Double]}
    struct Run:Decodable{
        struct Snapshot:Decodable{let tick,rampID:Int,nextRamp:Double,traffic:[SoloHighwayNPC],ramps:[SoloHighwayRamp]}
        let seed:UInt32,modern:Bool,snapshots:[Snapshot]
    }
    struct Event:Decodable {
        let kind:String,inputs:[Double],score,lastAward,combo,bestCombo:Int,comboTime:Double,multiplier,prisms,triples,collectedInSet:Int,lastMove:String,tank:Double,empty:Bool
    }
    let roadCases:[Road],stages:[Stage],sample:[Prism],heights:[[Double]],poses:[Pose],trafficRuns:[Run],awardRun:[Event]
}

@main struct SoloHighwayChecks{
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:dir.appendingPathComponent("oracle.json")))
        let bin=try Data(contentsOf:dir.appendingPathComponent("ribbons.bin"))
        let u16=try Data(contentsOf:dir.appendingPathComponent("indices.bin"))
        let ribbon=SoloHighwayRibbon(),n=241*14*5
        var refusals=0,exact=0,near=0,narrowDiff=0,maxRoad=0.0,maxTraffic=0.0,trafficFields=0,trafficTicks=0,awardTicks=0
        var updates=ribbon.updates
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted invalid request")}catch{refusals+=1}}
        func close(_ a:Double,_ b:Double,_ tolerance:Double,_ message:@autoclosure()->String){
            precondition(a.isFinite&&b.isFinite&&abs(a-b)<=tolerance,"\(message()) actual=\(a), source=\(b)")
        }
        precondition(bin.count==o.roadCases.count*n*4)
        for (i,c) in o.roadCases.enumerated(){
            let frame=SoloHighwayRibbon.Frame(station:c.station,seed:c.seed,width:c.wide ? .freeRide8:.causeway4,reverse:c.reverse)
            let changed=try ribbon.update(frame);precondition(changed);updates+=1
            ribbon.withVertices{vs in
                precondition(vs.count==n)
                bin.withUnsafeBytes {buf in
                    for j in 0..<n {
                        let expect=Float(bitPattern:UInt32(littleEndian:buf.loadUnaligned(fromByteOffset:(i*n+j)*4,as:UInt32.self)))
                        if expect.bitPattern==vs[j].bitPattern{exact+=1}else{
                            if !c.wide{narrowDiff+=1}
                            let d=abs(Double(expect)-Double(vs[j]));maxRoad=max(maxRoad,d)
                            close(Double(vs[j]),Double(expect),0.00006,"ribbon case \(i) field \(j)");near+=1
                        }
                    }
                }
            }
            let unchanged=try ribbon.update(frame);precondition(!unchanged)
            precondition(ribbon.updates==updates)
            for s in c.samples{
                let got=try ribbon.sample(distance:s.d,lateral:s.x,roadside:s.roadside)
                for k in 0..<3{close(got[k],s.point[k],0.00015,"source road interpolation")}
            }
        }
        precondition(u16.count==SoloHighwayRibbon.indices.count*2)
        u16.withUnsafeBytes{ (b:UnsafeRawBufferPointer) in
            for (i,x) in SoloHighwayRibbon.indices.enumerated(){precondition(x==UInt16(littleEndian:b.loadUnaligned(fromByteOffset:2*i,as:UInt16.self)))}
        }
        for r in o.stages{
            let v=try SoloHighwayRoute.atmosphere(station:r.s,start:SoloHighwayDistrict(rawValue:r.start)!)
            precondition(v.district.rawValue==r.district&&v.district.sourceLabel==r.label);close(v.sea,r.sea,1e-12,"sea");close(v.magic,r.magic,1e-12,"magic")
        }
        for r in o.sample{let s=try SoloHighwayRoute.prismStation(r.i),x=try SoloHighwayRoute.prismLane(seed:r.seed,index:r.i);precondition(s==r.s&&x==r.x)}
        for a in o.heights{close(SoloHighwayRoute.height(a[0]),a[1],1e-11,"arcade height")}
        for p in o.poses{
            let a=p.input,m=try SoloHighwayTraffic.roadFrame(x:a[0],y:a[1],z:a[2],fx:a[3],fz:a[4],gx:a[5],gz:a[6])
            for i in 0..<16{close(m[i],p.matrix[i],1e-12,"traffic frame")}
        }
        func compare(_ t:SoloHighwayTraffic,_ s:Oracle.Run.Snapshot){
            precondition(t.rampID==s.rampID&&t.traffic.count==40&&s.traffic.count==40&&t.ramps.count==s.ramps.count)
            func check(_ got:Double,_ expected:Double,_ field:String){
                maxTraffic=max(maxTraffic,abs(got-expected));close(got,expected,2e-8,"traffic tick \(s.tick) \(field)");trafficFields+=1
            }
            check(t.nextRamp,s.nextRamp,"ramp schedule")
            for (a,b) in zip(t.ramps,s.ramps){
                precondition(a.id==b.id&&a.truck==b.truck)
                check(a.s,b.s,"ramp station");check(a.x,b.x,"lane");check(a.v,b.v,"ramp speed");check(a.height,b.height,"ramp height");check(a.length,b.length,"ramp length")
            }
            for (a,b) in zip(t.traffic,s.traffic){
                precondition(a.id==b.id&&a.lane==b.lane&&a.generation==b.generation&&a.passed==b.passed&&a.over==b.over,"traffic slot at tick \(s.tick)")
                check(a.s,b.s,"station");check(a.x,b.x,"lateral");check(a.v,b.v,"speed");check(a.speed,b.speed,"pace")
                check(a.airY,b.airY,"lift");check(a.airPitch,b.airPitch,"pitch");check(a.brake,b.brake,"brake");check(a.closest,b.closest,"closest")
            }
        }
        let dt=SoloHighwayTraffic.stepSeconds
        for r in o.trafficRuns{
            let t=SoloHighwayTraffic(seed:r.seed,arc:r.modern ? .worldFlight:.legacy)
            var cursor=0,station=0.0
            compare(t,r.snapshots[cursor]);cursor+=1
            for i in 0..<12000{
                let time=Double(i)*dt
                let v=i%2400<240 ? 0:min(83,max(3,43+40*sin(time*0.078)+14*cos(time*0.55)))
                station+=v*dt
                let p=SoloHighwayPlayerObservation(s:station,x:13.6*sin(time*0.57),v:v,vx:7.752*cos(time*0.57),
                                                  yaw:0.38*cos(time*0.49),airY:max(0,2.1*sin(time*1.41)-0.6))
                try t.step(afterPlayer:p);trafficTicks+=1
                if cursor<r.snapshots.count&&i+1==r.snapshots[cursor].tick{
                    compare(t,r.snapshots[cursor]);cursor+=1
                }
            }
            precondition(cursor==r.snapshots.count)
        }
        var state=SoloHighwayAwards(),tank=SoloHighwayPrismTank(fill:0.15,empty:true)
        for e in o.awardRun{
            let f=e.inputs
            if e.kind=="collect"{_=try state.collect(seed:963,start:f[0],station:f[1],x:f[2],invulnerable:f[3] != 0,tank:&tank)}
            else if e.kind=="award"{try state.note([.jump,.airPass,.nearMiss,.cleanPass][Int(f[0])],flightSeconds:f[1],station:f[2])}
            else if e.kind=="clock"{for _ in 0..<Int(f[0]){try state.stepClock();awardTicks+=1}}
            else{fatalError("unknown fixture")}
            precondition(state.score==e.score&&state.lastAward==e.lastAward&&state.combo==e.combo&&state.bestCombo==e.bestCombo&&state.multiplier==e.multiplier&&state.prisms==e.prisms&&state.triples==e.triples&&state.collectedInSet==e.collectedInSet&&state.lastMove==e.lastMove&&tank.empty==e.empty)
            close(state.comboTime,e.comboTime,1e-12,"combo clock");close(tank.fill,e.tank,1e-12,"tank")
        }
        let current=ribbon.current,revision=ribbon.updates
        refuse{_=try ribbon.update(.init(station:.infinity,seed:0,width:.freeRide8,reverse:false))}
        refuse{_=try ribbon.update(.init(station:1e9+1,seed:0,width:.freeRide8,reverse:false))}
        refuse{_=try ribbon.sample(distance:.nan,lateral:0)}
        refuse{_=try ribbon.sample(distance:2049,lateral:0)}
        refuse{_=try ribbon.sample(distance:0,lateral:2049)}
        refuse{_=try SoloHighwayRibbon().sample(distance:0,lateral:0)}
        refuse{_=try ribbon.rampMatrix(station:0,lateral:0,height:1,length:0)}
        refuse{_=try SoloHighwayRoute.prismStation(-1)}
        refuse{_=try SoloHighwayRoute.prismLane(seed:0,index:10_000_001)}
        refuse{_=try SoloHighwayRoute.atmosphere(station:.nan,start:.neonDeep)}
        refuse{_=try SoloHighwayTraffic.visiblePrisms(seed:0,station:-1)}
        refuse{_=try SoloHighwayTraffic.roadFrame(x:0,y:0,z:0,fx:0,fz:0,gx:0,gz:0)}
        precondition(ribbon.current==current&&ribbon.updates==revision)
        let t=SoloHighwayTraffic(seed:1,arc:.worldFlight),original=t.traffic,ramps=t.ramps
        refuse{try t.step(afterPlayer:.init(s:100,x:0,v:100,vx:0,yaw:0,airY:0))}
        refuse{try t.step(afterPlayer:.init(s:0,x:0,v:141,vx:0,yaw:0,airY:0))}
        refuse{try t.step(afterPlayer:.init(s:0,x:0,v:0,vx:0,yaw:0,airY:0),dt:0.1)}
        precondition(t.traffic==original&&t.ramps==ramps&&t.ticks==0)
        print("SOLO_HIGHWAY_SWIFT_PASS ribbons=\(updates) exactFloats=\(exact) closeFloats=\(near) narrowBitDifferences=\(narrowDiff) maxRoadError=\(maxRoad) indexCorners=\(SoloHighwayRibbon.indices.count) trafficTicks=\(trafficTicks) trafficFields=\(trafficFields) maxTrafficError=\(maxTraffic) awards=\(o.awardRun.count) scoringClockTicks=\(awardTicks) refusals=\(refusals) actualIntegratedPlayer=false")
    }
}
