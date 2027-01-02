#if !targetEnvironment(simulator) || !HIGHWAY_NATIVE_ACADEMY_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA || !HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
#error("Private actual Academy UIKit witness is simulator-only; never add to shipped product.")
#endif
import UIKit
import QuartzCore
// Existing unrelated device Stage APIs are not exposed by the simulator SDK.
// This overload terminates on use; it cannot manufacture presentedTime.
struct ForbiddenSimulatorPresentation {
    var presentedTime: CFTimeInterval { preconditionFailure("Physical presentation is outside this simulator witness") }
}
extension CAMetalDrawable {
    func addPresentedHandler(_ handler:@escaping (ForbiddenSimulatorPresentation)->Void) {
        preconditionFailure("Physical presentation is outside this simulator witness")
    }
}
@MainActor private final class AcademyWitnessRoot:UIViewController {
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var preferredInterfaceOrientationForPresentation:UIInterfaceOrientation{.landscapeRight}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){super.viewDidLoad();view.backgroundColor = .black}
}
@main @MainActor final class AcademyUIKitWitnessHost:UIResponder,UIApplicationDelegate {
    func application(_ application:UIApplication,configurationForConnecting session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions)->UISceneConfiguration {
        let c=UISceneConfiguration(name:"Private actual Academy Stage witness",sessionRole:session.role)
        c.delegateClass=AcademyUIKitWitnessScene.self;return c
    }
    func application(_ application:UIApplication,supportedInterfaceOrientationsFor window:UIWindow?)->UIInterfaceOrientationMask{.landscape}
}
@MainActor final class AcademyUIKitWitnessScene:UIResponder,UIWindowSceneDelegate {
    var window:UIWindow?
    private var started=false,finished=false
    private var checks=0
    private var outerProof:AcademyOuterUIKitChecks.Proof?
    private var geometryError:String?
    func scene(_ scene:UIScene,willConnectTo session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions){
        guard let s=scene as? UIWindowScene else{return}
        let w=UIWindow(windowScene:s);w.rootViewController=AcademyWitnessRoot();window=w;w.makeKeyAndVisible()
    }
    func sceneDidBecomeActive(_ scene:UIScene){
        guard !started,!finished,let s=scene as? UIWindowScene else{return};started=true
        window?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        if !s.interfaceOrientation.isLandscape{s.requestGeometryUpdate(.iOS(interfaceOrientations:.landscapeRight)){[weak self] error in self?.geometryError=String(describing:error)}}
        DispatchQueue.main.async{[weak self] in self?.awaitLandscape(attempt:0)}
    }
    private func awaitLandscape(attempt:Int){
        guard !finished else{return}
        if let w=window,let s=w.windowScene,let parent=w.rootViewController {
            w.layoutIfNeeded();parent.view.layoutIfNeeded()
            if UIApplication.shared.applicationState == .active && s.activationState == .foregroundActive && w.isKeyWindow && s.interfaceOrientation.isLandscape && parent.view.window===w && parent.view.bounds.width>parent.view.bounds.height && !parent.view.safeAreaLayoutGuide.layoutFrame.isEmpty {
                Task { @MainActor [weak self] in await self?.run(window:w,parent:parent,scene:s) };return
            }
        }
        if attempt>=120{record(ok:false,error:"No actual foreground landscape: "+(geometryError ?? "timeout"));return}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.25){[weak self] in self?.awaitLandscape(attempt:attempt+1)}
    }
    private func run(window:UIWindow,parent:UIViewController,scene:UIWindowScene)async{
        do {
            outerProof=try await AcademyOuterUIKitChecks.run(window:window,parent:parent);checks=1
            guard checks==1,window.rootViewController===parent,window.windowScene===scene,window.isKeyWindow,scene.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,scene.interfaceOrientation.isLandscape else{throw NSError(domain:"Actual Stage did not return to exact foreground parent",code:1)}
            record(ok:true,error:nil)
        }catch{record(ok:false,error:String(reflecting:error))}
    }
    private func record(ok:Bool,error:String?){
        guard !finished else{return};finished=true
        var result:[String:Any]=["schema":"private-actual-academy-city-union-outer-stage-simulator-v1","ok":ok,"graph":Bundle.main.object(forInfoDictionaryKey:"WitnessGraph") as? String ?? "","sourceRevision":Bundle.main.object(forInfoDictionaryKey:"WitnessRevision") as? String ?? "","deviceGraph":Bundle.main.object(forInfoDictionaryKey:"ExactDeviceGraph") as? String ?? "","exactDeviceSourceRevision":Bundle.main.object(forInfoDictionaryKey:"ExactDeviceSourceRevision") as? String ?? "","actualCameraStampedDrawable":ok && outerProof != nil,"actualOuterMenuPath":ok && outerProof != nil,"actualShowroomGPUCompletedTransition":ok && outerProof != nil,"actualUIKitSimulator":true,"actualApplicationStageController":ok,"actualSimulatorMTKViewGPUCompletedDrawable":ok,"actualPhysicalPresentedTime":false,"physicalTouch":false,"physicalIPhone":false,"productAppStarted":false,"productActivation":false,"checks":checks,"foregroundActive":window?.windowScene?.activationState == .foregroundActive,"applicationActive":UIApplication.shared.applicationState == .active,"orientation":window?.windowScene?.interfaceOrientation.rawValue ?? 0]
        if let error{result["error"]=error}
        if ok,let outerProof,let raw=try? JSONEncoder().encode(outerProof),let proof=try? JSONSerialization.jsonObject(with:raw)as? [String:Any]{result["outerProof"]=proof;result["cameraProof"]=proof["cameraProof"]}
        do{
            let folder=try FileManager.default.url(for:.documentDirectory,in:.userDomainMask,appropriateFor:nil,create:true)
            try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys,.prettyPrinted]).write(to:folder.appendingPathComponent("academy-stage-result.json"),options:.atomic)
        }catch{print("ACADEMY_ACTUAL_STAGE_RECEIPT_WRITE_FAILURE",error)}
    }
}
