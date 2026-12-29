import Foundation

struct NativeLightCue:Equatable,Codable {
    let kind,field,unit,stage,title,info:String
    var charge:Double?=nil
    var remaining:Int?=nil;var total:Int?=nil;var opponent:Int?=nil
    var incoming:Bool?=nil
}
extension NativeLightRound {
    static func cueName(_ id:Int)->String{
        let names=["Juno","Vox","Nyx","Echo","Sora","Iris","Chrome","Muse","Lumen"]
        return id==0 ? "You":(4..<13).contains(id) ? names[id-4]:"Driver"
    }
    /// Pure original cue projection; not a second event loop or input sink.
    func cue(driver:LightDriverObservation)->NativeLightCue? {
        guard let h=readout,let c=h.cars.first,let a=captain,
              driver.point.x.isFinite,driver.point.z.isFinite,abs(driver.point.x)<=1080,abs(driver.point.z)<=1080 else{return nil}
        let solo=h.cars.count==1,ring=LightPoint(x:h.ringX,z:h.ringZ)
        func gap(_ p:LightPoint)->Double{Self.distance(driver.point,p)}
        func metres(_ v:Double)->String{String(Int(ceil(v)))+" m"}
        func seconds(_ v:Double)->String{String(Int(max(0,ceil(v))))+" s"}
        let unit=solo ? "Cells":"Left",field=solo ? "\(c.pickups) / 3":"\(h.alive) / \(h.cars.count)"
        if let result {
            let win=result.place==1 && result.out.isEmpty
            let titles=["duel":"Lost the duel","storm":"Storm drained your charge","left":"Left the course","finish":"Another driver won","timeout":"Time ran out"]
            let detail=solo ? "\(c.pickups) "+(c.pickups==1 ? "cell":"cells"):"\(result.wins) "+(result.wins==1 ? "duel won":"duels won")
            return .init(kind:win ? "victory":"out",field:solo ? field:"#\(result.place)",unit:solo ? unit:"Finish",stage:"Free drive in "+seconds(result.until-time),
                         title:win ? (solo ? "Storm cleared":"Last Light · Won"):(titles[result.out] ?? "Eliminated"),info:detail+" · "+String(format:"%.1f",locale:Locale(identifier:"en_US_POSIX"),result.time)+" s")
        }
        let nav=navigation(driver.point)
        let zone=gap(ring)-h.radius,remain=max(0,a.deadline-h.elapsed)
        func make(_ kind:String,_ stage:String,_ title:String,_ info:String,opponent:Int?=nil,incoming:Bool?=nil)->NativeLightCue{
            .init(kind:kind,field:field,unit:unit,stage:stage,title:title,info:info,charge:c.charge/9,
                  remaining:solo ? min(3,c.pickups):h.alive,total:solo ? 3:h.cars.count,opponent:opponent,incoming:incoming)
        }
        if h.finish==nil,nav?.kind=="ring",zone>=(-8){
            let danger=zone>0
            return make(danger ? "danger":"edge",a.opponent != nil ? "Duel · "+seconds(remain):"Shrinking ring",
                        danger ? "Get inside · "+metres(zone):"Turn back inside",
                        danger ? "Storm drains you in "+seconds(c.charge/(1+min(0.72,zone/320))):"Stay out of the storm")
        }
        if h.finish != nil,let nav{
            return make("final",(solo ? "Storm Run":"Final sprint")+" · "+seconds(remain),solo ? "Reach the gold gate":"Race to the gold gate","Finish · "+metres(gap(nav.point)))
        }
        if let opponent=a.opponent,let rival=h.cars.first(where:{$0.id==opponent}),let nav,nav.kind=="goal"{
            let target=gap(nav.point),lead=Int(floor(Self.distance(.init(x:rival.x,z:rival.z),nav.point)-target+0.5))
            let opening=remain>36
            let split=abs(lead)<3 ? "Side by side":"\(abs(lead)) m "+(lead>0 ? "ahead":"behind")
            // Native text avoids emoji-capable flag glyph; the actual UI
            // may draw a vector icon independent of authored text.
            return make("sprint",(opening ? (a.incoming ? "Incoming duel":"Duel started"):"Knockout")+" · "+seconds(remain),
                        (opening ? "Race ":"Beat ")+Self.cueName(opponent),(opening ? "Gold gate":split)+" · "+metres(target),opponent:opponent,incoming:a.incoming)
        }
        let destination=nav.flatMap{$0.kind=="ring" ? nil:"Charge · "+metres(gap($0.point))} ?? "Stay inside the ring"
        if solo{return make("charge","Storm Run · "+seconds(90-h.elapsed),"Grab 3 green cells",destination)}
        if a.ready>h.elapsed,c.wins>0{return make("survived","Duel won · LV \(c.rank)","You stay in",destination)}
        if let near=a.nearby,let rival=h.cars.first(where:{$0.id==near}){
            return make("challenge","Knockout · "+metres(gap(.init(x:rival.x,z:rival.z))),"Honk to race "+Self.cueName(near),"First to the gate stays in")
        }
        return make("charge","Last Light · LV \(c.rank)",missed ? "Find a free rival":h.elapsed<8 ? "Honk to start a duel":destination,
                    missed || h.elapsed<8 ? "Free rival within 48 m":c.rank==5 ? "Max power · Stay inside":"Green cells boost power")
    }
}

#if canImport(UIKit)
import UIKit
/// Passive, safe-area content: no clock, layout override, touch capture
/// or control mutation. The owning City stage chooses HUD placement.
@MainActor final class NativeLightHUD:UIView {
    private let field=UILabel(),stage=UILabel(),title=UILabel(),detail=UILabel(),charge=UIProgressView(progressViewStyle:.default)
    private var current:NativeLightCue?
    private let isCurrent:@MainActor ()->Bool
    init(isCurrent:@escaping @MainActor ()->Bool){
        self.isCurrent=isCurrent
        super.init(frame:.zero);isUserInteractionEnabled=false;isHidden=true
        backgroundColor=UIColor.black.withAlphaComponent(0.64);layer.cornerRadius=9
        field.font = .monospacedDigitSystemFont(ofSize:16,weight:.medium)
        stage.font = .preferredFont(forTextStyle:.caption1);title.font = .preferredFont(forTextStyle:.headline);detail.font = .preferredFont(forTextStyle:.caption1)
        for label in [field,stage,title,detail]{label.textColor = .white;label.numberOfLines=1;label.adjustsFontSizeToFitWidth=true;label.minimumScaleFactor=0.7}
        charge.progressTintColor = .systemGreen
        let box=UIStackView(arrangedSubviews:[field,stage,title,detail,charge]);box.axis = .vertical;box.spacing=2;box.translatesAutoresizingMaskIntoConstraints=false
        addSubview(box);NSLayoutConstraint.activate([box.leadingAnchor.constraint(equalTo:leadingAnchor,constant:9),box.trailingAnchor.constraint(equalTo:trailingAnchor,constant:-9),box.topAnchor.constraint(equalTo:topAnchor,constant:5),box.bottomAnchor.constraint(equalTo:bottomAnchor,constant:-5)])
    }
    @available(*,unavailable) required init?(coder:NSCoder){fatalError()}
    func present(_ next:NativeLightCue?){
        guard isCurrent(),let next else{retire();return}
        guard current != next else{return}
        current=next;field.text=next.field+" "+next.unit;stage.text=next.stage;title.text=next.title;detail.text=next.info
        charge.isHidden=next.charge==nil
        if let f=next.charge{charge.setProgress(Float(f),animated:false)}
        charge.progressTintColor=next.kind=="danger" ? .systemPink:.systemGreen
        isHidden=false
    }
    func retire(){current=nil;isHidden=true;charge.isHidden=true}
}
#endif
