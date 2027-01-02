#if canImport(UIKit) && HIGHWAY_NATIVE_PRACTICE_PB && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit
/// Real existing native PB owner and UIKit Pause/record board, with exact original source command tape. Neither fake Stage nor display claim.
@MainActor enum DualPracticePBUIKitChecks {
    enum Failure:Error{case refused(String)}
    struct Receipt:Decodable{let time,drift:Int;let valid:Bool}
    struct Case:Decodable{let index:Int;let kind:String;let commands:[PassAssistCommand];let receipt:Receipt;let hits:Int}
    struct Oracle:Decodable{let cases:[Case];let sourceRevision,sourceTree:String}
    static func run(parent:UIViewController)throws->Int {
        var checks=0
        func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws{checks+=1;guard try yes()else{throw Failure.refused(what)}}
        guard let tape=Bundle.main.url(forResource:"dual-practice-pb",withExtension:"json")else{throw Failure.refused("original frozen new practice PB")}
        let d=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:tape)),cfg=try GroundedZxcSportLab.configuration()
        try require(d.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && d.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && d.cases.count==6,"exact original route6/7 cases")
        let root=FileManager.default.temporaryDirectory.appendingPathComponent("private-dual-pb-ui-"+UUID().uuidString,isDirectory:true),store=NativeSoloRecordStore(directory:root)
        defer{try? FileManager.default.removeItem(at:root)}
        let fileRoot=root.appendingPathComponent("Highway.SoloRecords.v1");var previous:[String:Data]=[:]
        for (index,title,label,bestTime,bestDrift) in [(6,"Ember Circuit","1:39.813",99813,3927),(7,"Last Aurora","1:40.249",100249,3339)] {
            let route=try NativeDownhillPracticeRoute(index:index,layout:1,direction:1);var receipt:NativeSoloPassReceipt?
            for c in d.cases where c.index==index {
                var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
                // The exact initial physical state is supplied by the actual owner before each record run.
                var pb=try NativePracticePBOwner(route:route,initial:ride.snapshot);var result:NativeSoloPassReceipt?
                for cmd in c.commands {let r=ride.step(cmd);try require(r.disposition == .advanced,"real grounded committed step");if let completed=try pb.observe(route:route,committed:ride.snapshot){try require(result==nil,"unique real finish");result=completed}}
                guard let finish=result else{throw Failure.refused("actual original PB finish absent")}
                try require(finish.time==c.receipt.time && finish.drift==c.receipt.drift && finish.valid==c.receipt.valid && ride.snapshot.history.hits==c.hits,"original time score and hit count")
                let update=try store.finish(finish,nickname:"Driver",isCurrentLocalRun:{true});let keys=c.kind=="rail" ? []:c.kind=="drift" ? ["drift"]:["time"]
                try require(update.personalBests.map(\.rawValue)==keys && !update.filmStored,"real original PB categories")
                for (n,raw) in previous{try require((try Data(contentsOf:fileRoot.appendingPathComponent(n)))==raw,"other route record changed")};receipt=finish
            }
            guard let receipt else{throw Failure.refused("actual PB unavailable")};let snapshot=try store.pass(receipt.board)
            try require(snapshot.board.time.first?.time==bestTime && snapshot.board.drift.first?.drift==bestDrift,"actual independent stored PBs")
            var board:NativeSoloRecordBoardController?,boardError:String?,opened=0,resumed=0,exited=0,current=true
            let pause=NativeOriginalStagePause(in:parent.view,settings:nil,resume:{resumed+=1},exit:{exited+=1},localRecords:{
                do{board=try NativeSoloRecordBoardController.attach(to:parent,content:.pass(key:receipt.board,snapshot:snapshot),isCurrent:{current},didClose:{board=nil});opened+=1}catch{boardError=String(describing:error)}
            });defer{board?.close();pause.remove()};parent.view.layoutIfNeeded()
            func descendants(_ v:UIView)->[UIView]{[v]+v.subviews.flatMap(descendants)}
            guard let open=descendants(pause.overlay).first(where:{$0.accessibilityIdentifier=="original.pause.localRecords"})as? UIButton else{throw Failure.refused("actual Pause Records button")}
            open.sendActions(for:.touchUpInside);parent.view.layoutIfNeeded();try require(board != nil && opened==1 && boardError==nil && resumed==0 && exited==0,"actual paused record board only")
            guard let content=board?.view else{throw Failure.refused("actual board")};func text()->[String]{descendants(content).compactMap{($0 as? UILabel)?.text}}
            try require(text().contains(label) && text().contains(where:{$0.contains(title)}) && text().contains("Local only · no online ranking"),"actual route-specific original time and board identity")
            guard let tabs=descendants(content).compactMap({$0 as? UISegmentedControl}).first else{throw Failure.refused("actual record tabs")}
            tabs.selectedSegmentIndex=1;tabs.sendActions(for:.valueChanged);parent.view.layoutIfNeeded();try require(text().contains("\(bestDrift) pts") && !text().contains(where:{$0.contains("visual trace saved")}),"actual original drift record; no film")
            guard let close=descendants(content).first(where:{$0.accessibilityIdentifier=="solo.records.close"})as? UIButton else{throw Failure.refused("actual Back")}
            close.sendActions(for:.primaryActionTriggered);try require(board==nil && resumed==0 && exited==0,"actual close does not Resume")
            current=false;open.sendActions(for:.touchUpInside);try require(board==nil && opened==1 && boardError != nil,"scope loss refused")
            pause.remove();open.sendActions(for:.touchUpInside);try require(opened==1 && resumed==0 && exited==0,"retired action ignored")
            previous=try Dictionary(uniqueKeysWithValues:FileManager.default.contentsOfDirectory(at:fileRoot,includingPropertiesForKeys:nil).filter{$0.pathExtension=="hgsr"}.map{($0.lastPathComponent,try Data(contentsOf:$0))})
        }
        try require(previous.count==2,"two isolated native original practice boards");return checks
    }
}
#endif
