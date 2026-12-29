import Foundation
@main struct StartupChecks {
    @MainActor static func main(){
        var checks=0
        func check(_ actual:Bool,_ expected:Bool){precondition(actual==expected);checks+=1}
        let owner=NativeModeSwitchOwner()
        func choose(_ phase:Bool,_ scene:Bool,_ app:Bool,_ build:Bool=true,_ slot:Bool=true)->Bool {
            NativeEditionForegroundAdmission.canChoose(focused:NativeEditionForegroundAdmission.focused(phaseActive:phase,sceneActive:scene,appActive:app),buildValid:build,menu:owner.phase == .menu,slotEmpty:slot)
        }
        // Exact state order that used to leave disabled controls without a
        // further app notification: scene first, app second (and reverse).
        check(choose(false,false,false),false);check(choose(true,true,false),false);check(choose(true,true,true),true)
        check(choose(false,false,true),false);check(choose(true,true,true),true)
        for phase in [false,true] {for scene in [false,true] {for app in [false,true] {for build in [false,true] {for empty in [false,true] {check(choose(phase,scene,app,build,empty),phase&&scene&&app&&build&&empty)}}}}}
        let effects=owner.choose(.downhill);guard case .prepare(let lease)=effects.first else{fatalError("no preparation")}
        check(choose(true,true,true),false);check(owner.choose(.city).isEmpty,true)
        _=owner.prepared(lease,result:.installed);check(choose(true,true,true),false)
        let out=owner.returnToMenu(lease);guard case .retire(let retirement,_)=out.first else{fatalError("not draining")}
        check(choose(true,true,true),false)
        _=owner.retired(retirement,result:.drained(.init(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)))
        check(choose(true,true,true),true);check(choose(false,true,true),false)
        print("X35_STARTUP_ADMISSION_PASS checks=\(checks) noInactiveLaunch=true realUIKitDeviceUnverified=true")
    }
}
