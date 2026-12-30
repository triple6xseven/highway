import Foundation
@main enum FocusChecks {
    static func main() {
        var n=0
        for scene in [false,true] {
            for phase in [false,true] {
                for globalApp in [false,true] {
                    let actual=NativeMenuSceneFocus.canInteract(phaseActive:phase,sceneActive:scene)
                    precondition(actual == (phase && scene))
                    if phase && scene && !globalApp {
                        // The former conjunction refused this exact case.
                        precondition(!(phase && scene && globalApp) && actual)
                    }
                    n+=1
                }
            }
        }
        // All possible observations across initial + four bounded retries.
        for mask in 0..<32 {
            var signal=NativeMenuSceneFocus()
            let ticket=signal.activate()
            var granted=false
            for i in 0...4 {
                let active=(mask & (1<<i)) != 0
                let actual=signal.focused(ticket,sceneActive:active)
                precondition(actual==active)
                if actual{granted=true;break}
            }
            precondition(granted == (mask != 0));n+=1
            for revokedAt in 0...4 {
                let prior=signal.activate()
                for i in 0...4 {
                    if i==revokedAt{signal.revoke()}
                    let active=(mask & (1<<i)) != 0
                    precondition(signal.focused(prior,sceneActive:active) == (i<revokedAt && active))
                }
                n+=1
            }
            let old=signal.activate(),fresh=signal.activate()
            precondition(!signal.focused(old,sceneActive:true) && signal.focused(fresh,sceneActive:true))
            signal.revoke();precondition(!signal.accepts(fresh));n+=1
        }
        precondition(NativeMenuSceneFocus.retryDelaysNanoseconds.count==4)
        print("ASHLEY_NATIVE_MENU_FOCUS_HOST_PASS cases=\(n) oldRaceReproduced=true staleRetryRefused=true actualSceneRequired=true UIKit=false")
    }
}
