#if canImport(UIKit)
import UIKit

/// A snapshot-only child of the *existing* Native Lab local board. Opening
/// does not decode a ghost, scan storage, change a route or start the renderer.
/// The host loads the bounded snapshot off its hot driving path.
@MainActor final class NativeSoloRecordBoardController:UIViewController {
    enum Display {
        case pass(key:NativePassBoardKey, snapshot:NativeSoloPassSnapshot)
        case city(division:NativeCityRecordDivision, snapshot:NativeSoloCitySnapshot)
    }
    private let content:Display
    private let current:@MainActor ()->Bool
    private let didClose:()->Void
    private let list=UIStackView()
    private var selected=0
    private var open=true
    private var changing=false
    private init(content:Display,current:@escaping @MainActor ()->Bool,didClose:@escaping ()->Void) {
        self.content=content;self.current=current;self.didClose=didClose;super.init(nibName:nil,bundle:nil)
    }
    @available(*,unavailable) required init?(coder:NSCoder){ fatalError() }
    static func attach(to parent:UIViewController,content:Display,isCurrent:@escaping @MainActor ()->Bool,
                       didClose:@escaping ()->Void={}) throws -> NativeSoloRecordBoardController {
        guard isCurrent(),!parent.children.contains(where:{ $0 is NativeSoloRecordBoardController }) else { throw NativeSoloRecordError.stale }
        let child=NativeSoloRecordBoardController(content:content,current:isCurrent,didClose:didClose)
        parent.addChild(child);child.view.translatesAutoresizingMaskIntoConstraints=false;parent.view.addSubview(child.view)
        NSLayoutConstraint.activate([child.view.leadingAnchor.constraint(equalTo:parent.view.leadingAnchor),
                                     child.view.trailingAnchor.constraint(equalTo:parent.view.trailingAnchor),
                                     child.view.topAnchor.constraint(equalTo:parent.view.topAnchor),
                                     child.view.bottomAnchor.constraint(equalTo:parent.view.bottomAnchor)])
        child.didMove(toParent:parent)
        return child
    }
    override func viewDidLoad() {
        super.viewDidLoad();view.backgroundColor = .systemBackground
        let outer=UIStackView();outer.axis = .vertical;outer.spacing=8;outer.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(outer)
        let safe=view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([outer.leadingAnchor.constraint(equalTo:safe.leadingAnchor,constant:12),
                                     outer.trailingAnchor.constraint(equalTo:safe.trailingAnchor,constant:-12),
                                     outer.topAnchor.constraint(equalTo:safe.topAnchor,constant:8),
                                     outer.bottomAnchor.constraint(equalTo:safe.bottomAnchor,constant:-8)])
        let title: String, tabs:[String]
        switch content {
        case .pass(let k,_):
            let route=NativeSoloRecordCatalog.route(k.index)!.name
            title=route+" · "+(k.mode == .city ? "City" : "Solo")+" · "+(k.direction == .downhill ? "Downhill" : "Uphill")+" · "+k.division.rawValue+(k.previous ? " · Previous layout" : "")
            tabs=["Time","Drift"]
        case .city(let d,_):
            title="City · "+d.rawValue.capitalized
            tabs=["Speed","Pulse","Slalom","Drift","Line","Flight"]
        }
        let header=UILabel();header.font = .preferredFont(forTextStyle:.headline);header.adjustsFontForContentSizeCategory=true
        header.numberOfLines=0;header.text=title
        let close=UIButton(type:.system);close.setTitle("Back",for:.normal);close.accessibilityIdentifier="solo.records.close"
        close.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        close.addAction(UIAction{[weak self] _ in self?.close() },for:.primaryActionTriggered)
        let top=UIStackView(arrangedSubviews:[header,close]);top.spacing=8;outer.addArrangedSubview(top)
        let segments=UISegmentedControl(items:tabs);segments.selectedSegmentIndex=0;segments.accessibilityLabel="Local record category"
        segments.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        segments.addAction(UIAction{[weak self,weak segments] _ in
            guard let self,let segments,self.open,self.current() else { return }
            self.selected=segments.selectedSegmentIndex;self.drawRows()
        },for:.valueChanged)
        outer.addArrangedSubview(segments)
        let scroll=UIScrollView();scroll.translatesAutoresizingMaskIntoConstraints=false
        list.axis = .vertical;list.spacing=8;list.translatesAutoresizingMaskIntoConstraints=false
        scroll.addSubview(list);outer.addArrangedSubview(scroll)
        NSLayoutConstraint.activate([list.leadingAnchor.constraint(equalTo:scroll.contentLayoutGuide.leadingAnchor),
                                     list.trailingAnchor.constraint(equalTo:scroll.contentLayoutGuide.trailingAnchor),
                                     list.topAnchor.constraint(equalTo:scroll.contentLayoutGuide.topAnchor),
                                     list.bottomAnchor.constraint(equalTo:scroll.contentLayoutGuide.bottomAnchor),
                                     list.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor)])
        drawRows()
    }
    private func time(_ ms:Int)->String {
        let s=ms/1000;return String(format:"%d:%02d.%03d",s/60,s%60,ms%1000)
    }
    private func label(_ text:String,secondary:Bool=false)->UILabel {
        let v=UILabel();v.text=text;v.numberOfLines=0;v.adjustsFontForContentSizeCategory=true
        v.font = .preferredFont(forTextStyle:secondary ? .footnote : .body)
        v.textColor=secondary ? .secondaryLabel : .label;return v
    }
    private func model(_ key:String)->String {
        // Old result key remains Skyfin; display the current Bingo nameplate.
        key=="Skyfin" ? "Bingo" : key
    }
    private func row(_ n:Int,_ name:String,_ score:String,_ context:String) {
        let scoreLabel=label(score);scoreLabel.textAlignment = .right
        scoreLabel.setContentCompressionResistancePriority(.required,for:.horizontal)
        let header=UIStackView(arrangedSubviews:[label("\(n). "+name),scoreLabel]);header.spacing=6
        let line=UIView();line.backgroundColor = .separator;line.heightAnchor.constraint(equalToConstant:1).isActive=true
        let stack=UIStackView(arrangedSubviews:[header,label(context,secondary:true),line]);stack.axis = .vertical;stack.spacing=3
        list.addArrangedSubview(stack)
    }
    private func drawRows() {
        guard !changing,open,current() else{return};changing=true;defer{changing=false}
        for v in list.arrangedSubviews { list.removeArrangedSubview(v);v.removeFromSuperview() }
        switch content {
        case .pass(let k,let s):
            let metric:NativePassMetric=selected==1 ? .drift : .time,rows=s.board.rows(metric)
            if rows.isEmpty { list.addArrangedSubview(label("No local records yet.")) }
            for (i,r) in rows.enumerated() {
                let trace = !k.previous && s.film(row:r,metric:metric) != nil ? " · Local visual trace saved" : ""
                row(i+1,r.name,metric == .time ? time(r.time) : "\(r.drift) pts",model(r.car)+" · "+r.handling.rawValue+trace)
            }
        case .city(_,let s):
            let kinds=NativeCityRecordKind.allCases;guard kinds.indices.contains(selected)else{return}
            let kind=kinds[selected],rows=s.records.rank(kind)
            if rows.isEmpty { list.addArrangedSubview(label("No local records yet.")) }
            for (i,r) in rows.enumerated() {
                let value:String
                switch kind {
                case .radar:value=String(format:"%.1f km/h",Double(r.value)/10)
                case .jump:value=String(format:"%.1f m",Double(r.value)/10)
                case .pulse,.slalom:value=String(format:"%.3f s",Double(r.value)/1000)
                default:value="\(r.value) pts"
                }
                row(i+1,r.name,value,(r.car.map(model) ?? "Original model unknown")+" · Last attempt")
            }
        }
        list.addArrangedSubview(label("Local only · no online ranking",secondary:true))
    }
    func close() {
        guard open else{return};open=false
        if parent != nil { willMove(toParent:nil);view.removeFromSuperview();removeFromParent() }
        didClose()
    }
    override func willMove(toParent parent:UIViewController?) {
        if parent==nil { open=false }
        super.willMove(toParent:parent)
    }
}
#endif
