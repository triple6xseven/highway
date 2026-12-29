import UIKit

/// A small injected route bar, rendered by the existing app's UIKit owner.
/// It has no own camera, stage, presentation receipt, timers or view controller.
@MainActor final class NativeGarageRouteMenuView: UIView {
    private let coordinator: NativeGarageRouteCoordinator
    private let refused: (Error) -> Void
    private var buttons: [NativeGarageRouteCoordinator.Route: UIButton] = [:]
    private let stack = UIStackView()
    private let scroll = UIScrollView()

    init(coordinator: NativeGarageRouteCoordinator, refused: @escaping (Error)->Void) {
        self.coordinator = coordinator; self.refused = refused
        super.init(frame: .zero)
        accessibilityIdentifier = "garage.route.menu"
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.showsHorizontalScrollIndicator = true
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.axis = .horizontal; stack.alignment = .fill; stack.spacing = 8
        scroll.addSubview(stack); addSubview(scroll)
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: leadingAnchor),scroll.trailingAnchor.constraint(equalTo: trailingAnchor),
            scroll.topAnchor.constraint(equalTo: topAnchor),scroll.bottomAnchor.constraint(equalTo: bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor,constant: 8),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor,constant: -8),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor,constant: 3),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor,constant: -3),
            stack.heightAnchor.constraint(equalTo: scroll.frameLayoutGuide.heightAnchor,constant: -6),
            heightAnchor.constraint(greaterThanOrEqualToConstant: 50)
        ])
        for route in coordinator.routes {
            let button = UIButton(type: .system)
            var config = UIButton.Configuration.bordered()
            config.title = route.title
            config.cornerStyle = .medium
            config.baseForegroundColor = .white
            config.contentInsets = .init(top: 6, leading: 14, bottom: 6, trailing: 14)
            button.configuration = config
            button.titleLabel?.font = .preferredFont(forTextStyle: .subheadline)
            button.accessibilityIdentifier = "garage.route.\(route.rawValue)"
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.addAction(UIAction { [weak self] _ in
                guard let self else { return }
                do { _ = try self.coordinator.open(route) } catch { self.refused(error) }
                self.refresh()
            }, for: .touchUpInside)
            buttons[route] = button; stack.addArrangedSubview(button)
        }
        refresh()
    }
    required init?(coder: NSCoder) { nil }

    /// The actual owner calls after exact route close, scope/foreground change,
    /// or retirement. No display polling is required by this component.
    func refresh() {
        let allowed = coordinator.canOpen
        for button in buttons.values { button.isEnabled = allowed }
    }
}
