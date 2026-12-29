import Foundation
@main enum WideLensHostChecks {
    struct Fixture:Decodable {
        struct Case:Decodable {
            struct Sample:Decodable {let uv,lookup,projected:[Double]}
            let fov,capture,k:Double
            let strength,w,h:Int
            let sensor:[Double],samples:[Sample]
        }
        let cases:[Case]
    }
    static func main()throws {
        let f=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var assertions=0,plans=0,off=0,samples=0
        func check(_ actual:Bool,_ line:Int=#line){precondition(actual,"failed at line \(line), count \(assertions)");assertions+=1}
        func near(_ a:Double,_ b:Double,_ line:Int=#line){check(abs(a-b)<2e-12,line)}
        func rejected(_ body:()throws->Void){do{try body();fatalError("invalid optical plan admitted")}catch{assertions+=1}}
        for c in f.cases {
            var s=NativeSoloSettings();s.wideStrength=c.strength
            let plan=try NativeWideLensPlan.make(settings:s,width:c.w,height:c.h,baseFOV:c.fov)
            if c.k==0{check(plan==nil);off+=1;continue}
            guard let plan else{fatalError("original Wide missing")}
            plans+=1
            near(plan.captureFOV,c.capture);near(plan.coefficient,c.k);near(plan.sensor.x,c.sensor[0]);near(plan.sensor.y,c.sensor[1])
            check(plan.bytes==c.w*c.h*4)
            for x in c.samples {
                let p=try plan.lookup(SIMD2(x.uv[0],x.uv[1]))
                near(p.x,x.lookup[0]);near(p.y,x.lookup[1])
                let inv=try plan.project(p*2-1)
                near(inv.x,x.projected[0]);near(inv.y,x.projected[1])
                check((-2e-15...1+2e-15).contains(p.x) && (-2e-15...1+2e-15).contains(p.y))
                samples+=1
            }
        }
        var s=NativeSoloSettings();check(s.lens == .wide && s.wideStrength==70)
        for base in [53.0,64,68]{
            let p=try NativeWideLensPlan.make(settings:s,width:896,height:414,baseFOV:base)!
            check(p.captureFOV>base);check(p.coefficient>0)
            let centre=try p.lookup(SIMD2(0.5,0.5));check(centre==SIMD2(0.5,0.5))
            rejected{_=try p.lookup(SIMD2(-0.1,0.5))}
            rejected{_=try p.project(SIMD2(.nan,0))}
        }
        for (w,h) in [(0,1),(4097,4097),(4096,4096),(100,1),(-1,300)]{rejected{_=try NativeWideLensPlan.make(settings:s,width:w,height:h,baseFOV:53)}}
        for fov in [Double.nan,0,180,-5]{rejected{_=try NativeWideLensPlan.make(settings:s,width:896,height:414,baseFOV:fov)}}
        let cap=try NativeWideLensPlan.make(settings:s,width:2100,height:2000,baseFOV:53)!
        check(cap.bytes==16_800_000)
        rejected{_=try NativeWideLensPlan.make(settings:s,width:2101,height:2000,baseFOV:53)}
        s.wideStrength=101;rejected{_=try NativeWideLensPlan.make(settings:s,width:896,height:414,baseFOV:53)}
        s.wideStrength=70
        s.lens = .og;rejected{_=try NativeWideLensPlan.make(settings:s,width:896,height:414,baseFOV:53)}
        s.lens = .off;check(try NativeWideLensPlan.make(settings:s,width:896,height:414,baseFOV:53)==nil)
        let flight=NativeWideLensFlight(),foreign=NativeWideLensFlight()
        for _ in 0..<1000 {
            let a=flight.begin()!,b=foreign.begin()!
            check(flight.busy);check(flight.begin()==nil);check(!flight.terminal(b))
            check(flight.terminal(a));check(!flight.busy)
            let later=flight.begin()!;check(!flight.terminal(a));check(flight.busy);check(flight.terminal(later))
            check(foreign.terminal(b))
        }
        print("ASHLEY_WIDE_HOST_PASS checks=\(assertions) activePlans=\(plans) offPlans=\(off) samples=\(samples) terminalCycles=1000")
    }
}
