import Foundation

/// Stable source modes and route IDs. Deliberately do not claim that common owner has installed them.
enum NativeSoloEventID:Equatable {
    case drift,academy(Int),stormRun,daily(Int),street(CityTimedKind)
    var stableID:String {
        switch self{case .drift:return "drift";case let .academy(i):return "academy/"+String(i)
        case .stormRun:return "storm-run";case let .daily(day):return "daily/"+String(day)
        case let .street(kind):return kind.rawValue}
    }
}
struct SoloEventHUDReadout:Equatable {
    let title,detail,footer:String
    let progress:Double?
    static func drift(_ j:SoloDriftJudge,time:Double)->Self{
        .init(title:"Drift",detail:String(j.score)+" pts  ·  ×"+String(j.multiplier),
              footer:"Best chain "+String(j.bestChain)+"  ·  "+j.feedback(at:time),progress:nil)
    }
    static func academy(_ lesson:AcademyLesson,cue:String)->Self{
        let row=SoloAcademy.lessons[lesson.index]
        return .init(title:row[0],detail:row[1],footer:cue,progress:soloClamp(lesson.progress,0,1))
    }
    static func storm(_ v:StormReadout)->Self{
        let detail=v.phase == .run ? String(v.pickups)+"/3 Cells":"Final dash"
        let footer=v.phase == .done ? (v.out?.rawValue.capitalized ?? "Finished"):
            String(format:"Charge %.1f  ·  Rank %d",locale:Locale(identifier:"en_US_POSIX"),v.charge,v.rank)
        return .init(title:"Storm Run",detail:detail,footer:footer,progress:v.phase == .run ? v.charge/9:nil)
    }
    static func daily(_ v:NativeDailyAttempt)->Self{
        .init(title:v.route.title,detail:v.status,footer:"Daily  ·  "+String(v.utcDay),progress:Double(v.readout.next)/Double(v.route.gates.count))
    }
    static func timed(_ v:NativeTimedStreet)->Self{
        .init(title:v.route.title,detail:v.readout.status,footer:String(v.readout.count)+"/"+String(v.route.gates.count)+" gates",progress:Double(v.readout.count)/Double(v.route.gates.count))
    }
}
#if canImport(UIKit)
import UIKit

/// Embedded safe-area HUD content only. No display link, timer, overlay intercept, scene/controller,
/// physical step, score persistence or launch. Host selects layout and may throttle UI publication.
@MainActor final class NativeSoloEventHUD:UIView {
    private let title=UILabel(),detail=UILabel(),footer=UILabel(),bar=UIProgressView(progressViewStyle:.default)
    private var current:SoloEventHUDReadout?
    private let isCurrent:@MainActor ()->Bool
    init(isCurrent:@escaping @MainActor ()->Bool) {
        self.isCurrent=isCurrent
        super.init(frame:.zero);isUserInteractionEnabled=false
        backgroundColor=UIColor.black.withAlphaComponent(0.58);layer.cornerRadius=9
        title.font = .preferredFont(forTextStyle:.headline);detail.font = .preferredFont(forTextStyle:.subheadline);footer.font = .monospacedDigitSystemFont(ofSize:12,weight:.regular)
        for label in [title,detail,footer]{label.textColor = .white;label.numberOfLines=1;label.adjustsFontSizeToFitWidth=true;label.minimumScaleFactor=0.7}
        bar.progressTintColor=UIColor.systemTeal
        let box=UIStackView(arrangedSubviews:[title,detail,footer,bar]);box.axis = .vertical;box.spacing=2;box.translatesAutoresizingMaskIntoConstraints=false
        addSubview(box);NSLayoutConstraint.activate([box.leadingAnchor.constraint(equalTo:leadingAnchor,constant:9),box.trailingAnchor.constraint(equalTo:trailingAnchor,constant:-9),box.topAnchor.constraint(equalTo:topAnchor,constant:5),box.bottomAnchor.constraint(equalTo:bottomAnchor,constant:-5)])
    }
    @available(*,unavailable) required init?(coder:NSCoder){fatalError()}
    func present(_ next:SoloEventHUDReadout) {
        guard isCurrent() else{retire();return}
        guard current != next else{return}
        current=next;title.text=next.title;detail.text=next.detail;footer.text=next.footer
        bar.isHidden=next.progress==nil
        if let p=next.progress,p.isFinite{bar.setProgress(Float(soloClamp(p,0,1)),animated:false)}
        isHidden=false
    }
    func retire(){current=nil;isHidden=true;bar.isHidden=true}
}
#endif
