import Foundation

enum SoloAcademy {
    static let lessons=[
        ["Break traction","Start a controlled slide","Turn right and tap E-brake"],
        ["Find the angle","Hold 12–32° for 0.25 s","Ease off E-brake and feed in gas"],
        ["Catch the rear","Countersteer, then straighten","Turn opposite the slide"],
        ["Switch sides","Link two opposite slides","Cross neutral and slide the other way"],
        ["Connect bends","Link the first two bends","Right bend, then left"],
        ["Carry speed","Slide at 65+ km/h for 0.25 s","Add gas as the rear steps out"],
        ["Perfect lap","Drive 1.68 km without a hit","Brake before the next bend"],
        ["Follow the ghost","Match the lead slide for 0.15 s","Turn right together and tap E-brake"]
    ]
    static func lessonMask(_ stored:Int)->Int{(0..<256).contains(stored) ? stored:0}
    static let courseLength=1680.0
    private static let bends:[[Double]]=[[0,0],[32,0],[120,0.76],[244,-0.70],[349,0.56],[430,-0.13],[510,-0.86],[647,0.85],[703,0.77],[826,-0.68],[885,0.04],[984,0.82],[1130,-0.92],[1180,-0.92],[1285,0.33],[1345,-0.4],[1460,0.88],[1604,-0.78],[1680,0]]
    #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    static func heading(_ distance:Double)->Double {
        let s=(distance.truncatingRemainder(dividingBy:courseLength)+courseLength).truncatingRemainder(dividingBy:courseLength)
        let i=bends.indices.dropFirst().first{bends[$0][0]>=s}!
        let a=bends[i-1],b=bends[i],t=(s-a[0])/(b[0]-a[0])
        return a[1]+(b[1]-a[1])*t*t*(3-2*t)
    }
    #endif
    static func curvature(_ distance:Double)->Double {
        let s=(distance.truncatingRemainder(dividingBy:courseLength)+courseLength).truncatingRemainder(dividingBy:courseLength)
        let i=bends.indices.dropFirst().first{bends[$0][0]>=s}!
        let a=bends[i-1],b=bends[i],t=(s-a[0])/(b[0]-a[0])
        return (b[1]-a[1])*6*t*(1-t)/(b[0]-a[0])
    }
}
struct AcademyInput:Codable {
    let steer,throttle,brake,handbrake:Double
    func valid()->Bool{steer.isFinite && abs(steer)<=1 && [throttle,brake,handbrake].allSatisfy{$0.isFinite && (0...1).contains($0)}}
}
struct AcademyPace:Codable {let drifting:Bool;let s,x,slip,v:Double}
struct AcademyObservation:Codable {
    let p:SoloDriftPose
    let dt,time,entry,grace,curvature:Double
    let hits,direction,links,switches:Int
    let drifting,rejoin:Bool
    let input:AcademyInput
    /// Pace car AFTER the actual independent source drive step; no synthetic motion.
    let pace:AcademyPace?
}
struct AcademyLesson: Encodable, Equatable {
    let index:Int
    private(set) var started=false,complete=false,failed=false,progress=0.0,held=0.0,peak=0.0,topSpeed=0.0,initiated=false,countered=false,right=false,linked=false
    private(set) var steer=0.0,throttle=0.0,brake=0.0,handbrake=0.0
    init(index:Int)throws{guard SoloAcademy.lessons.indices.contains(index) else{throw SoloEventFault.unsupported};self.index=index}
    /// The common owner positions lesson 4's car at s=96 before creating its physical session.
    var startStation:Double{index==4 ? 96:0}
    var demandsIndependentPace:Bool{index==7}
    static func paceInput(time:Double)->AcademyInput{
        time<50.0/120 ? .init(steer:0.6,throttle:0,brake:0,handbrake:1)
        :time<117.0/120 ? .init(steer:-0.33,throttle:0.4,brake:0,handbrake:0)
        :.init(steer:0,throttle:0.2,brake:0,handbrake:0)
    }
    mutating func activate(_ input:AcademyInput)throws->Bool{
        guard input.valid() else{throw SoloEventFault.invalidObservation}
        if !started && (abs(input.steer)>0.08 || input.throttle>0.05 || input.brake>0.05 || input.handbrake>0.05){started=true}
        return started
    }
    private mutating func hold(_ condition:Bool,_ dt:Double,_ goal:Double){held=condition ? held+dt:0;progress=held/goal}
    mutating func tick(_ o:AcademyObservation)throws{
        if complete || failed || !started{return}
        guard o.p.valid(),o.input.valid(),[o.dt,o.time,o.entry,o.grace,o.curvature].allSatisfy({$0.isFinite}),
              o.dt>0,o.dt<=0.05,o.time>=0,o.hits>=0,(-1...1).contains(o.direction),o.links>=0,o.switches>=0 else{throw SoloEventFault.invalidObservation}
        if index==7 && o.hits==0 && !o.p.recovering && !o.rejoin {
            guard let p=o.pace,[p.s,p.x,p.slip,p.v].allSatisfy({$0.isFinite}) else{throw SoloEventFault.unsupported}
        }
        let p=o.p,input=o.input,angle=abs(p.slip)*(180/Double.pi),kmh=p.v*3.6
        steer=input.steer;throttle=input.throttle;brake=input.brake;handbrake=input.handbrake
        if o.hits>0 || p.recovering || o.rejoin{failed=true;return}
        if o.drifting {initiated=true;peak=max(peak,angle);topSpeed=max(topSpeed,kmh);if input.steer*p.slip < -0.018{countered=true}}
        switch index {
        case 0: progress=o.drifting ? 1:o.entry/0.13
        case 1: hold(o.drifting && angle>=12 && angle<=32,o.dt,0.25)
        case 2:
            if initiated && angle>6 && input.steer*p.slip < -0.018{countered=true}
            progress=countered ? 0.7:initiated ? 0.4:0
            if countered && angle<5 && abs(p.heading)<0.32 && kmh>36 && o.grace>0{progress=1}
            if o.direction==0{initiated=false;countered=false}
        case 3: progress=o.switches != 0 ? 1:o.direction != 0 ? 0.5:0
        case 4:
            if o.direction==0{right=false;linked=false}
            if o.drifting && p.slip>0 && o.curvature>0.004 && p.s<120{right=true}
            if right && o.links != 0 && o.direction<0{linked=true}
            progress=linked ? 0.76:right ? 0.45:0
            if linked && o.drifting && p.slip<0 && o.curvature < -0.003{progress=1}
            if p.s>208 && progress<1{failed=true}
        case 5: hold(o.drifting && kmh>=65,o.dt,0.25)
        case 6: progress=p.s/SoloAcademy.courseLength
        case 7:
            let pace=o.pace!,gap=pace.s-p.s
            hold(o.drifting && pace.drifting && gap>=4.5 && gap<=16 && abs(p.x-pace.x)<3.2 &&
                 abs(p.slip-pace.slip)<0.27 && p.slip*pace.slip>0 && abs(p.v-pace.v)<5,o.dt,0.15)
            if o.time>1.6 && progress<1{failed=true}
        default:preconditionFailure("Validated lesson")
        }
        if progress>=1-1e-8 && !failed{progress=1;complete=true}
    }
    func cue(_ o:AcademyObservation,thumb:Bool)->String {
        let launch=thumb ? "Steer right + pull down firmly":"Steer right + tap E-brake"
        if failed{return o.hits>0 ? "Guardrail contact":o.p.recovering ? "Slide went too far":"Missed the window"}
        if complete{return "Clean run"}
        if index==6 {
            let c=SoloAcademy.curvature(o.p.s+25)
            return "\(Int(floor(o.p.s))) / 1680 m  ·  "+(abs(c)<0.003 ? "Straight":c>0 ? "Right  ›":"‹  Left")
        }
        if !started{return launch}
        if index==7{return !initiated ? launch:"Match the cyan car"}
        if index==4{return !right ? launch:"‹  Slide left into the next corner"}
        if index==3 && o.direction != 0{return o.direction==1 ? "‹  Now slide left":"Now slide right  ›"}
        if index==2 && countered{return "Ease the wheel back to centre"}
        if !initiated && !o.drifting{return launch}
        if abs(o.p.slip)>0.57{return "Countersteer to reduce the angle"}
        return SoloAcademy.lessons[index][2]
    }
}
