import UIKit

/// Single, non-shipping City window. A disconnected scene does not free the
/// allocation permit: only the old stage's actual matching drain can do that.
@main @MainActor final class CityDevApplication: UIResponder, UIApplicationDelegate {
    private var owner: CityDevController?
    private weak var waiting: CityDevScene?

    func connect(_ scene: CityDevScene) {
        guard owner == nil else { waiting = scene; scene.waitForDrain(); return }
        let controller = CityDevController()
        owner = controller
        scene.install(controller)
    }

    func disconnect(_ scene: CityDevScene, controller: CityDevController?) {
        if waiting === scene { waiting = nil }
        guard let controller, owner === controller else { return }
        controller.retire { [weak self, weak controller] in
            guard let self, let controller, self.owner === controller else { return }
            self.owner = nil
            let next = self.waiting
            self.waiting = nil
            if let next, next.window != nil { self.connect(next) }
        }
    }
}

@MainActor final class CityDevScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private weak var controller: CityDevController?
    private var app: CityDevApplication? { UIApplication.shared.delegate as? CityDevApplication }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: scene)
        app?.connect(self)
    }
    func install(_ controller: CityDevController) {
        self.controller = controller
        window?.rootViewController = controller
        window?.makeKeyAndVisible()
        controller.focus(window?.windowScene?.activationState == .foregroundActive)
    }
    func waitForDrain() {
        let waiting = UIViewController()
        waiting.view.backgroundColor = .black
        let label = UILabel()
        label.text = "City Dev Lab: waiting for previous GPU owner"
        label.textColor = .white
        label.textAlignment = .center
        label.frame = waiting.view.bounds
        label.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        waiting.view.addSubview(label)
        window?.rootViewController = waiting
        window?.makeKeyAndVisible()
    }
    func sceneDidBecomeActive(_ scene: UIScene) { controller?.focus(true) }
    func sceneWillResignActive(_ scene: UIScene) { controller?.focus(false) }
    func sceneDidEnterBackground(_ scene: UIScene) { controller?.focus(false) }
    func sceneDidDisconnect(_ scene: UIScene) {
        controller?.focus(false)
        app?.disconnect(self, controller: controller)
        controller = nil
        window = nil
    }
}
