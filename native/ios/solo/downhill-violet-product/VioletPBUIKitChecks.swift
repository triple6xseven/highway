#if canImport(UIKit) && HIGHWAY_NATIVE_PRACTICE_PB && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// Actual UIKit Pause and existing record board, populated only from the
/// real original-controlled native practice owner. No fake Stage or drawable.
@MainActor enum VioletPBUIKitChecks {
    enum Failure:Error {case check(String)}
    struct Case:Decodable {let index:Int;let kind:String;let commands:[PassAssistCommand]}
    struct Oracle:Decodable {let cases:[Case]}
    static func run(parent:UIViewController)throws->Int {
        var checks=0
        func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws{checks+=1;guard try yes()else{throw Failure.check(what)}}
        let root=FileManager.default.temporaryDirectory.appendingPathComponent("private-pb-ui-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:root)}
        guard let tape=Bundle.main.url(forResource:"practice-pb",withExtension:"json")else{throw Failure.check("actual original frozen controls missing")}
        let d=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:tape)),cfg=try GroundedZxcSportLab.configuration(),store=NativeSoloRecordStore(directory:root)
        let route=NativeDownhillPracticeRoute.violet
        var receipt:NativeSoloPassReceipt?
        for c in d.cases where c.index==4 {
            var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform),pb:NativePracticePBOwner?=nil
            pb=try .init(route:route,initial:ride.snapshot);var result:NativeSoloPassReceipt?
            for cmd in c.commands {let r=ride.step(cmd);try require(r.disposition == .advanced,"real grounded committed step");if let completed=try pb?.observe(route:route,committed:ride.snapshot){result=completed}}
            guard let finish=result else{throw Failure.check("actual PB finish not produced")}
            try require(finish.time==(c.kind=="clean" ? 103341:105778) && finish.drift==(c.kind=="clean" ? 0:2802),"original time and score")
            _=try store.finish(finish,nickname:"Driver",isCurrentLocalRun:{true});receipt=finish
        }
        guard let receipt else{throw Failure.check("actual two PBs unavailable")};let snapshot=try store.pass(receipt.board)
        try require(snapshot.board.time.first?.time==103341 && snapshot.board.drift.first?.drift==2802,"independent stored PBs")
        var board:NativeSoloRecordBoardController?,boardError:String?,opened=0,resumed=0,exited=0,current=true
        let pause=NativeOriginalStagePause(in:parent.view,settings:nil,resume:{resumed+=1},exit:{exited+=1},localRecords:{
            do {board=try NativeSoloRecordBoardController.attach(to:parent,content:.pass(key:receipt.board,snapshot:snapshot),isCurrent:{current},didClose:{board=nil});opened+=1}
            catch{boardError=String(describing:error)}
        });defer{board?.close();pause.remove()};parent.view.layoutIfNeeded()
        func descendants(_ v:UIView)->[UIView]{[v]+v.subviews.flatMap(descendants)}
        guard let open=descendants(pause.overlay).first(where:{$0.accessibilityIdentifier=="original.pause.localRecords"})as? UIButton else{throw Failure.check("real local records Pause button absent")}
        open.sendActions(for:UIControl.Event.touchUpInside);parent.view.layoutIfNeeded();try require(board != nil && opened==1 && boardError==nil && resumed==0 && exited==0,"actual paused record board only")
        guard let content=board?.view else{throw Failure.check("real board view")}
        func text()->[String]{descendants(content).compactMap{($0 as? UILabel)?.text}}
        try require(text().contains("1:43.341") && text().contains(where:{$0.contains("Violet Fang")}) && text().contains("Local only · no online ranking"),"actual original PB time and board identity")
        guard let tabs=descendants(content).compactMap({$0 as? UISegmentedControl}).first else{throw Failure.check("actual record tabs")}
        tabs.selectedSegmentIndex=1;tabs.sendActions(for:UIControl.Event.valueChanged);parent.view.layoutIfNeeded()
        try require(text().contains("2802 pts") && !text().contains(where:{$0.contains("visual trace saved")}),"actual positive drift, no fabricated film")
        guard let close=descendants(content).first(where:{$0.accessibilityIdentifier=="solo.records.close"})as? UIButton else{throw Failure.check("actual Back")}
        close.sendActions(for:UIControl.Event.primaryActionTriggered);try require(board==nil && resumed==0 && exited==0,"board closes to Pause without Resume")
        current=false;open.sendActions(for:UIControl.Event.touchUpInside);try require(board==nil && opened==1 && boardError != nil,"scope loss must refuse actual board")
        pause.remove();open.sendActions(for:UIControl.Event.touchUpInside);try require(opened==1 && resumed==0 && exited==0,"retired Pause action ignored")
        return checks
    }
}
#endif
