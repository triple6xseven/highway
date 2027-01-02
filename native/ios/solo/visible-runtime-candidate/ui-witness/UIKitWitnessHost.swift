#if !targetEnvironment(simulator)
#error("Private UIKit view witness is simulator-only; never add to shipped product.")
#endif
import UIKit
import QuartzCore

// The simulator SDK omits physical MTLDrawable presentation callbacks.
// This witness does not create renderers or claim displayed frames. The
// overload preserves exact product source compilation, and deliberately
// terminates if a renderer ever reaches the unsupported operation.
struct ForbiddenSimulatorPresentation {
    var presentedTime: CFTimeInterval { preconditionFailure("Physical presentation is outside this UIKit witness") }
}
extension CAMetalDrawable {
    func addPresentedHandler(_ handler: @escaping (ForbiddenSimulatorPresentation) -> Void) {
        preconditionFailure("Physical presentation is outside this UIKit witness")
    }
}

@MainActor private final class WitnessRoot:UIViewController {
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var preferredInterfaceOrientationForPresentation:UIInterfaceOrientation{.landscapeRight}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){super.viewDidLoad();view.backgroundColor=UIColor(red:0.06,green:0.035,blue:0.13,alpha:1)}
}

/// Test application shell only. The real UnifiedNativeModeApplication is
/// targetEnvironment(simulator)-excluded. No product startup, Stage, Metal
/// renderer, physical UIKit touch, or player mode is constructed by this shell.
@main @MainActor final class UIKitWitnessHost:UIResponder,UIApplicationDelegate {
    func application(_ application:UIApplication,configurationForConnecting session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions)->UISceneConfiguration {
        let c=UISceneConfiguration(name:"UIKit view qualification only",sessionRole:session.role)
        c.delegateClass=UIKitWitnessScene.self
        return c
    }
    func application(_ application:UIApplication,supportedInterfaceOrientationsFor window:UIWindow?)->UIInterfaceOrientationMask{.landscape}
}
@MainActor final class UIKitWitnessScene:UIResponder,UIWindowSceneDelegate {
    var window:UIWindow?
    private var started=false,finished=false
    private var suites=[String:Int]()
    private var geometryError:String?
    func scene(_ scene:UIScene,willConnectTo session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions){
        guard let s=scene as? UIWindowScene else{return}
        let w=UIWindow(windowScene:s);w.rootViewController=WitnessRoot();window=w;w.makeKeyAndVisible()
    }
    func sceneDidBecomeActive(_ scene:UIScene){
        guard !started,!finished,let s=scene as? UIWindowScene else{return}
        started=true
        window?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        if !s.interfaceOrientation.isLandscape {
            s.requestGeometryUpdate(.iOS(interfaceOrientations:.landscapeRight)){[weak self] error in self?.geometryError=String(describing:error)}
        }
        // sceneDidBecomeActive may run before UIApplication itself has
        // completed the transition. The real driving binding correctly
        // requires both; wait for genuine active state on a new run-loop.
        DispatchQueue.main.async{[weak self] in self?.awaitLandscape(attempt:0)}
    }
    private func awaitLandscape(attempt:Int){
        guard !finished else{return}
        if let w=window,let s=w.windowScene,let parent=w.rootViewController {
            w.layoutIfNeeded();parent.view.layoutIfNeeded()
            if UIApplication.shared.applicationState == .active && s.activationState == .foregroundActive && w.isKeyWindow && s.interfaceOrientation.isLandscape && parent.view.window===w && parent.view.bounds.width>parent.view.bounds.height && !parent.view.safeAreaLayoutGuide.layoutFrame.isEmpty {
                Task { @MainActor [weak self] in await self?.run(parent:parent,scene:s) }
                return
            }
        }
        if attempt>=120 {record(ok:false,error:"No actual active application and landscape foreground scene: "+(geometryError ?? "timeout")+", applicationState="+String(UIApplication.shared.applicationState.rawValue));return}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.25){[weak self] in self?.awaitLandscape(attempt:attempt+1)}
    }
    private func run(parent:UIViewController,scene:UIWindowScene) async {
        do{
            suites["menu"]=try OriginalMenuUIKitChecks.run(parent:parent)
            suites["settingsHUDPause"]=try OriginalDriveUIKitChecks.run(parent:parent)
            suites["garage"]=try OriginalGarageUIKitChecks.run(parent:parent)
            #if HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE
            suites["garagePlate"]=try OriginalGaragePlateUIKitChecks.run(parent:parent)
            #endif
            #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA
            suites["downhillCamera"]=try OriginalCameraUIKitChecks.run(parent:parent)
            #endif
            suites["mapGuide"]=try MapGuideUIKitChecks.run(parent:parent,domain:.observed136)
            #if HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_SOURCE_QUALIFICATION
            suites["mapGuide144"]=try MapGuideUIKitChecks.run(parent:parent,domain:.observedNorthCorridor144)
            #endif
            #if HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED
            guard CityExpandedWorldDomain.product == .observedNorthCorridor144,
                  CityTileGrid.asterionSceneIDs == CityExpandedScopeSeal.observedNorthCorridor144.ids,
                  CityTileGrid.asterionSceneIDs.count == 144
            else{throw NSError(domain:"Final actual product scope must select exactly North144",code:1)}
            suites["productMapGuide144"]=try MapGuideUIKitChecks.run(parent:parent,domain:.product)+3
            #endif
            suites["thumbStoreHitTest"]=try ThumbUIKitChecks.run(parent:parent)
            #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION && HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
            suites["worldMapRide"]=try await WorldMapRideUIKitChecks.run(parent:parent)
            #endif
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape
            else{throw NSError(domain:"UIKit witness did not return to exact container or lost focus",code:1)}
            record(ok:true,error:nil)
        }catch{record(ok:false,error:String(reflecting:error))}
    }
    private func record(ok:Bool,error:String?){
        guard !finished else{return};finished=true
        let view=window?.rootViewController?.view,b=view?.bounds ?? .zero,s=view?.safeAreaInsets ?? .zero,fit=view?.safeAreaLayoutGuide.layoutFrame ?? .zero
        var result:[String:Any]=[
            "schema":"highway-original-native-ui-simulator-witness-v1","ok":ok,"graph":Bundle.main.object(forInfoDictionaryKey:"WitnessGraph") as? String ?? "",
            "sourceRevision":Bundle.main.object(forInfoDictionaryKey:"WitnessProductRevision") as? String ?? "",
            "actualUIKitSimulator":true,"productAppStarted":false,"actualStage":false,"actualMetalDisplayedFrame":false,"physicalTouch":false,"physicalIPhone":false,
            "suites":suites,"width":Double(b.width),"height":Double(b.height),"safeArea":[Double(s.top),Double(s.left),Double(s.bottom),Double(s.right)],
            "safeLayout":[Double(fit.minX),Double(fit.minY),Double(fit.width),Double(fit.height)],
            "foregroundActive":window?.windowScene?.activationState == .foregroundActive,"applicationActive":UIApplication.shared.applicationState == .active,
            "orientation":window?.windowScene?.interfaceOrientation.rawValue ?? 0
        ]
        if let error{result["error"]=error}
        do{
            let folder=try FileManager.default.url(for:.documentDirectory,in:.userDomainMask,appropriateFor:nil,create:true)
            let data=try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys,.prettyPrinted])
            try data.write(to:folder.appendingPathComponent("ui-witness-result.json"),options:.atomic)
        }catch{print("UI_WITNESS_RECEIPT_WRITE_FAILURE",error)}
    }
}
