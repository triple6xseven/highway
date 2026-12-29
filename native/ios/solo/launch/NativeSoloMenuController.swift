#if canImport(UIKit)
import UIKit

/// The exact original quick-picker bearing diagram, including Eclipse's six
/// authored branch subpaths. Source coordinate space is SVG 120×32. Mirror
/// horizontally for Uphill as the original CSS does. No runtime game mesh.
@MainActor private final class NativeSoloRouteArt: UIView {
    private struct Stroke { let path:CGPath; let color:UIColor; let width:CGFloat }
    private let strokes:[Stroke], mirrored:Bool
    init(row:NativeSoloRouteRow,direction:NativeSoloDirection){
        mirrored=direction == .uphill
        func path(_ text:String)->CGPath {
            let p=CGMutablePath();var first=true
            for word in text.split(separator:" ") {
                let xy=word.split(separator:",",omittingEmptySubsequences:false)
                guard xy.count==2,let x=Double(xy[0]),let y=Double(xy[1]),x.isFinite,y.isFinite else{continue}
                let point=CGPoint(x:x,y:y)
                if first{p.move(to:point);first=false}else{p.addLine(to:point)}
            }
            return p
        }
        func color(_ hex:String)->UIColor {
            guard let rgb=UInt32(hex.dropFirst(),radix:16) else{return .white}
            return UIColor(red:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
        }
        let accent=color([1,2].contains(row.index%4) ? "#ff81bd":"#79f4ff")
        strokes=[.init(path:path(row.line),color:accent.withAlphaComponent(row.branches.isEmpty ? 1:0.42),width:2)] + row.branches.map { .init(path:path($0.points),color:color($0.color),width:1.7) }
        super.init(frame:.zero);isOpaque=false;isUserInteractionEnabled=false;isAccessibilityElement=false
        contentMode = .redraw
    }
    required init?(coder:NSCoder){return nil}
    override func draw(_ rect:CGRect){
        guard let g=UIGraphicsGetCurrentContext(),bounds.width>0,bounds.height>0 else{return}
        let scale=min(bounds.width/120,bounds.height/32)
        g.saveGState();defer{g.restoreGState()}
        g.translateBy(x:(bounds.width-120*scale)/2,y:(bounds.height-32*scale)/2)
        g.scaleBy(x:scale,y:scale)
        if mirrored{g.translateBy(x:120,y:0);g.scaleBy(x:-1,y:1)}
        for s in strokes {g.addPath(s.path);g.setStrokeColor(s.color.cgColor);g.setLineWidth(s.width);g.strokePath()}
    }
}

/// Embedded in the existing Native Lab's one menu owner. The parent is in
/// charge of build identity, lifecycle, old-stage drain and actual allocation.
/// No UIWindow, application entry, Metal queue, save store, simulation clock or fake resume.
@MainActor final class NativeSoloMenuController: UIViewController {
    private enum Page {case home, passes, events, trials, hangar, academy}
    private let gate:NativeSoloLaunchGate
    private let requestGarage:((NativeSoloLaunchSnapshot)->Bool)?
    private let requestSettings:((NativeSoloLaunchSnapshot)->Bool)?
    private var page=Page.home, world:NativeSoloWorld, direction:NativeSoloDirection, objective=NativeSoloObjective.practice
    private var lastLightBots:Bool
    private var epoch=UUID(), columns=0
    private var shown:NativeSoloLaunchSnapshot?
    private var message=""
    private let top=UIStackView(), body=UIStackView(), scroll=UIScrollView(), header=UILabel(), subhead=UILabel(), status=UILabel()

    init(gate:NativeSoloLaunchGate,initialWorld:NativeSoloWorld = .isles,
         initialDirection:NativeSoloDirection = .downhill,initialLastLightBots:Bool=true,
         requestGarage:((NativeSoloLaunchSnapshot)->Bool)?=nil,
         requestSettings:((NativeSoloLaunchSnapshot)->Bool)?=nil) {
        self.gate=gate;world=initialWorld;direction=initialDirection;lastLightBots=initialLastLightBots;self.requestGarage=requestGarage;self.requestSettings=requestSettings
        super.init(nibName:nil,bundle:nil)
    }
    required init?(coder:NSCoder){return nil}
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor=UIColor(red:0.055,green:0.035,blue:0.12,alpha:1)
        view.accessibilityIdentifier="native.solo.menu"
        header.font=UIFont.systemFont(ofSize:26,weight:.heavy);header.textColor = .white;header.adjustsFontForContentSizeCategory=true
        subhead.font = .preferredFont(forTextStyle:.subheadline);subhead.textColor=UIColor(red:0.49,green:0.97,blue:1,alpha:1)
        subhead.adjustsFontForContentSizeCategory=true;subhead.numberOfLines=0
        status.font = .preferredFont(forTextStyle:.footnote);status.textColor=UIColor(red:0.98,green:0.70,blue:0.87,alpha:1)
        status.adjustsFontForContentSizeCategory=true;status.numberOfLines=0;status.accessibilityIdentifier="native.solo.status"
        for s in [top,body]{s.axis = .vertical;s.spacing=6;s.translatesAutoresizingMaskIntoConstraints=false}
        scroll.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(top);view.addSubview(scroll);scroll.addSubview(body)
        let safe=view.safeAreaLayoutGuide, c=scroll.contentLayoutGuide, f=scroll.frameLayoutGuide
        NSLayoutConstraint.activate([top.leadingAnchor.constraint(equalTo:safe.leadingAnchor,constant:12),top.trailingAnchor.constraint(equalTo:safe.trailingAnchor,constant:-12),top.topAnchor.constraint(equalTo:safe.topAnchor,constant:3),
            scroll.leadingAnchor.constraint(equalTo:top.leadingAnchor),scroll.trailingAnchor.constraint(equalTo:top.trailingAnchor),scroll.topAnchor.constraint(equalTo:top.bottomAnchor,constant:5),scroll.bottomAnchor.constraint(equalTo:safe.bottomAnchor,constant:-4),
            body.leadingAnchor.constraint(equalTo:c.leadingAnchor),body.trailingAnchor.constraint(equalTo:c.trailingAnchor),body.topAnchor.constraint(equalTo:c.topAnchor),body.bottomAnchor.constraint(equalTo:c.bottomAnchor),body.widthAnchor.constraint(equalTo:f.widthAnchor)])
        refreshOwner()
    }
    override func viewDidLayoutSubviews(){
        super.viewDidLayoutSubviews()
        let w=view.safeAreaLayoutGuide.layoutFrame.width
        let n=w>=1100 ? 5:w>=850 ? 4:w>=530 ? 3:2
        if columns != n {columns=n;render()}
    }
    /// Call from real parent on opening/returning to menu and any capability,
    /// profile, build or foreground change. No automatic frame polling.
    func refreshOwner(){shown=gate.present();message="";if isViewLoaded{render()}}
    /// Must be called by owner at lifecycle loss even if menu is not visible.
    func invalidateOwnerPresentation(){gate.invalidatePresentation();shown=nil;if isViewLoaded{render()}}
    /// This controller doesn't grant any permission after destruction.
    func retireOwner(){gate.retire();shown=nil;if isViewLoaded{render()}}

    private func clear(_ box:UIStackView){for x in box.arrangedSubviews{box.removeArrangedSubview(x);x.removeFromSuperview()}}
    private func row(_ views:[UIView])->UIStackView {
        let s=UIStackView(arrangedSubviews:views);s.axis = .horizontal;s.distribution = .fillEqually;s.spacing=6;return s
    }
    private func grid(_ views:[UIView],count:Int){
        for i in stride(from:0,to:views.count,by:count){
            var chunk=Array(views[i..<min(i+count,views.count)])
            while chunk.count<count{chunk.append(UIView())}
            body.addArrangedSubview(row(chunk))
        }
    }
    private func button(_ title:String,_ subtitle:String?=nil,id:String,enabled:Bool=true,chosen:Bool=false,
                        action:@escaping @MainActor ()->Void)->UIButton {
        let token=epoch,b=UIButton(type:.system);var config=UIButton.Configuration.tinted()
        config.title=title;config.subtitle=subtitle;config.titleAlignment = .leading;config.titlePadding=3
        config.cornerStyle = .medium;config.baseForegroundColor=enabled ? .white:UIColor(white:0.70,alpha:1)
        config.baseBackgroundColor=chosen ? UIColor(red:0.25,green:0.72,blue:0.68,alpha:1):UIColor(red:0.32,green:0.20,blue:0.54,alpha:1)
        config.contentInsets = .init(top:7,leading:9,bottom:7,trailing:9)
        b.configuration=config;b.accessibilityIdentifier=id;b.isEnabled=enabled
        b.titleLabel?.numberOfLines=0;b.titleLabel?.adjustsFontForContentSizeCategory=true
        if chosen{b.accessibilityTraits.insert(.selected)}
        b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        b.widthAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        b.addAction(UIAction{ [weak self] _ in
            guard let self,self.epoch==token,self.parent != nil || self.view.window != nil else{return}
            action()
        },for:.primaryActionTriggered)
        return b
    }
    private func choose(_ choice:NativeSoloChoice,title:String,detail:String)->UIButton {
        let snapshot=shown, qualification=snapshot?.offers[choice]
        let subtitle=detail+"\n"+(qualification?.label ?? "Not yet available in Native Lab")
        return button(title,subtitle,id:"native.solo.choice."+choice.stableID,enabled:qualification != nil){[weak self] in
            guard let self,let snapshot else{return}
            do{
                let result=try self.gate.request(choice,from:snapshot)
                self.shown=nil
                self.message=result == .acceptedForPreparation ? "Preparing selected mode…" : "Launch refused by the current stage owner."
            }catch{self.shown=self.gate.present();self.message="Selection expired or is not supported by this native build."}
            self.render()
        }
    }
    private func pageButton(_ row:NativeSoloMenuRow,_ next:Page)->UIButton {
        button(row.title,row.subtitle,id:"native.solo.page."+row.id){[weak self] in self?.show(next)}
    }
    private func show(_ p:Page){page=p;message="";render();scroll.setContentOffset(.zero,animated:false)}
    private func source(_ id:String)->NativeSoloMenuRow{NativeSoloLaunchSource.menuRows.first(where:{$0.id==id})!}
    private func worldPicker()->UIStackView {
        row(NativeSoloWorld.allCases.map { w in button(w.title,id:"native.solo.world."+w.rawValue,chosen:world==w){[weak self] in self?.world=w;self?.render()} })
    }
    private func render(){
        epoch=UUID();clear(top);clear(body)
        let title:String
        switch page{case .home:title="Highway Afterglow";case .passes:title="Mountain Passes";case .events:title="Events";case .trials:title="Mountain trials";case .hangar:title="Hangar";case .academy:title="Drift Academy"}
        header.text=title
        let driver=shown?.driver.vehicleID
        subhead.text=driver==31 ? "Solo · ZXC mobile" : driver.map { "Solo · Car ID \($0)" } ?? "Solo · No stage admission"
        if page == .home {subhead.text="Free Roam · "+(subhead.text ?? "Solo")}
        if page == .passes {subhead.text="2.4 km · Solo practice"}
        if page == .trials {subhead.text="2.4 km · "+objective.source.label}
        status.text=message.isEmpty ? (shown?.offers.isEmpty != false ? "Catalog only. The current native stage has not admitted a launch." : "Choose an available destination. Preview and practice are limited; full modes appear only after qualification.") : message
        status.isHidden=false
        let titleRow=UIStackView(arrangedSubviews:[header]);titleRow.axis = .horizontal;titleRow.spacing=8
        if page != .home {
            let back=button("Back",id:"native.solo.back"){[weak self] in
                guard let self else{return};switch self.page{case .trials,.hangar,.academy:self.show(.events);default:self.show(.home)}
            }
            titleRow.addArrangedSubview(back);back.setContentHuggingPriority(.required,for:.horizontal)
        }
        top.addArrangedSubview(titleRow);top.addArrangedSubview(subhead);top.addArrangedSubview(status)
        switch page {
        case .home:
            top.addArrangedSubview(worldPicker())
            grid([choose(.highway(world),title:source("arcade").title,detail:world.title),
                  choose(.city,title:source("city").title,detail:source("city").subtitle),
                  pageButton(source("downhill"),.passes)],count:3)
            var launch:[UIView]=[button("Events",id:"native.solo.events"){[weak self] in self?.show(.events)}]
            if let requestGarage,let snapshot=shown {
                launch.insert(button("Garage",id:"native.solo.garage"){[weak self] in
                    // This is another action on the actual owner, not a launch.
                    guard let self,self.gate.present()==snapshot else{return}
                    if requestGarage(snapshot){self.invalidateOwnerPresentation()}
                    else{self.message="Garage has not been admitted by the current owner.";self.render()}
                },at:0)
            }
            if let requestSettings,let snapshot=shown {
                launch.append(button("Settings",id:"native.solo.settings"){[weak self] in
                    guard let self,self.gate.present()==snapshot else{return}
                    if requestSettings(snapshot){self.invalidateOwnerPresentation()}
                    else{self.message="Settings have not been admitted by the current owner.";self.render()}
                })
            }
            grid(launch,count:2)
        case .events:
            top.addArrangedSubview(worldPicker())
            let bots=button(lastLightBots ? "Bots · On":"Bots · Off",id:"native.solo.lastLight.bots",chosen:lastLightBots){[weak self] in self?.lastLightBots.toggle();self?.render()}
            let last=UIStackView(arrangedSubviews:[choose(.lastLight(bots:lastLightBots),title:source("lightSolo").title,detail:source("lightSolo").subtitle),bots]);last.axis = .vertical;last.spacing=4
            grid([choose(.race(world),title:source("start").title,detail:source("start").subtitle),last,
                  choose(.freeDrift(world),title:source("drift").title,detail:source("drift").subtitle),
                  pageButton(source("tougeEvents"),.trials),pageButton(source("testFleet"),.hangar),pageButton(source("explore"),.academy)],count:max(2,columns))
        case .passes,.trials:
            top.addArrangedSubview(row(NativeSoloDirection.allCases.map{ d in button(d.title,id:"native.solo.direction.\(d.rawValue)",chosen:direction==d){[weak self] in self?.direction=d;self?.render()} }))
            if page == .trials {
                top.addArrangedSubview(row(NativeSoloObjective.allCases.map { o in button(o.source.label,id:"native.solo.objective."+o.rawValue,chosen:objective==o){[weak self] in self?.objective=o;self?.render()} }))
            }
            let cards:[UIView]=NativeSoloLaunchSource.routes.map { route in
                // All controlled rows are the exact generated source identities.
                let p=try! NativeSoloPassChoice(index:route.index,layout:route.layout,direction:direction.rawValue)
                let choice:NativeSoloChoice=page == .passes ? .downhill(p):.mountainTrials(p,objective)
                let art=NativeSoloRouteArt(row:route,direction:direction);art.heightAnchor.constraint(equalToConstant:29).isActive=true
                let detail=route.subtitle+(route.shared ? "":" · Solo")+(page == .trials ? "\n"+objective.source.tip : "")
                let card=UIStackView(arrangedSubviews:[art,choose(choice,title:route.number+"  "+route.name,detail:detail)])
                card.axis = .vertical;card.spacing=0;return card
            }
            grid(cards,count:max(2,columns))
        case .hangar:
            grid(NativeSoloHangarRide.allCases.map{ r in choose(.hangar(r),title:r.source.name,detail:r.source.type+" · "+r.source.hint)},count:max(2,columns))
        case .academy:
            grid(NativeSoloLaunchSource.academy.map{ l in choose(.academy(lesson:l.id),title:l.title,detail:l.goal+" · "+l.hint)},count:max(2,columns))
        }
    }
}
#endif
