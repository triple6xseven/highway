#if canImport(UIKit)
import UIKit

@MainActor extension RouteFolio.Ink {
    var ui: UIColor { UIColor(red:CGFloat(r)/255,green:CGFloat(g)/255,blue:CGFloat(b)/255,alpha:1) }
}

/// Two actual independently scrollable leaves on a wide phone; accessible
/// larger text or a small screen reads as one ordered roll. No holes under
/// a permanently pinned tall header. The app keeps its original controls,
/// accessibility IDs, target-actions, scroll view and launch authority.
@MainActor final class RouteFolioSpread: UIView {
    private let ledger: UIStackView, list: UIStackView, listScroll: UIScrollView
    private let ledgerScroll = UIScrollView(), listLeaf = UIStackView(), seam = UIView()
    private var constraintsForPage: [NSLayoutConstraint] = []
    private var last: RouteFolio.Page?
    var interfaceScale = 1.0 { didSet { if oldValue != interfaceScale { setNeedsLayout() } } }
    init(ledger: UIStackView, list: UIStackView, scroll: UIScrollView) {
        self.ledger = ledger; self.list = list; self.listScroll = scroll
        super.init(frame: .zero)
        backgroundColor = RouteFolio.asphalt.ui
        seam.backgroundColor = RouteFolio.rule.ui; seam.isUserInteractionEnabled = false
        listLeaf.axis = .vertical; listLeaf.spacing = 12
        for v in [ledgerScroll, listScroll, seam] { addSubview(v); v.translatesAutoresizingMaskIntoConstraints = false }
        for v in [ledger, list, listLeaf] { v.translatesAutoresizingMaskIntoConstraints = false }
        listScroll.addSubview(listLeaf); listLeaf.addArrangedSubview(list)
        for s in [listScroll,ledgerScroll] {
            s.alwaysBounceHorizontal = false; s.showsHorizontalScrollIndicator = false
            s.isDirectionalLockEnabled = true; s.contentInsetAdjustmentBehavior = .never
            s.indicatorStyle = .white
        }
        NSLayoutConstraint.activate(scrollContent(listLeaf,in:listScroll))
    }
    required init?(coder: NSCoder) { nil }
    private func scrollContent(_ content: UIView, in s: UIScrollView) -> [NSLayoutConstraint] {
        let c=s.contentLayoutGuide, f=s.frameLayoutGuide
        return [content.leadingAnchor.constraint(equalTo:c.leadingAnchor),content.trailingAnchor.constraint(equalTo:c.trailingAnchor),
                content.topAnchor.constraint(equalTo:c.topAnchor),content.bottomAnchor.constraint(equalTo:c.bottomAnchor),
                content.widthAnchor.constraint(equalTo:f.widthAnchor)]
    }
    override func layoutSubviews() {
        let cfg=RouteFolio.page(width:bounds.width,height:bounds.height,scale:interfaceScale,
                                accessibility:traitCollection.preferredContentSizeCategory.isAccessibilityCategory)
        if cfg != last {
            NSLayoutConstraint.deactivate(constraintsForPage)
            if ledger.superview === listLeaf { listLeaf.removeArrangedSubview(ledger) }
            ledger.removeFromSuperview()
            let paired=cfg.reading == .paired
            ledgerScroll.isHidden = !paired; seam.isHidden = !paired
            if paired { ledgerScroll.addSubview(ledger) } else { listLeaf.insertArrangedSubview(ledger,at:0) }
            var c=[listScroll.topAnchor.constraint(equalTo:topAnchor,constant:6),
                   listScroll.trailingAnchor.constraint(equalTo:trailingAnchor,constant:-10),
                   listScroll.bottomAnchor.constraint(equalTo:bottomAnchor,constant:-6)]
            if paired {
                c += scrollContent(ledger,in:ledgerScroll)
                c += [ledgerScroll.leadingAnchor.constraint(equalTo:leadingAnchor,constant:10),
                      ledgerScroll.topAnchor.constraint(equalTo:listScroll.topAnchor),
                      ledgerScroll.bottomAnchor.constraint(equalTo:listScroll.bottomAnchor),
                      ledgerScroll.widthAnchor.constraint(equalToConstant:cfg.ledgerWidth),
                      seam.leadingAnchor.constraint(equalTo:ledgerScroll.trailingAnchor,constant:7),
                      seam.topAnchor.constraint(equalTo:ledgerScroll.topAnchor),seam.bottomAnchor.constraint(equalTo:ledgerScroll.bottomAnchor),
                      seam.widthAnchor.constraint(equalToConstant:1),
                      listScroll.leadingAnchor.constraint(equalTo:seam.trailingAnchor,constant:8)]
            } else { c.append(listScroll.leadingAnchor.constraint(equalTo:leadingAnchor,constant:10)) }
            constraintsForPage=c; NSLayoutConstraint.activate(c); last=cfg
        }
        super.layoutSubviews()
    }
    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if traitCollection.preferredContentSizeCategory != previousTraitCollection?.preferredContentSizeCategory { setNeedsLayout() }
    }
}

@MainActor extension RouteFolio {
    /// Apply to a newly built *existing* owner button. No second button, command
    /// or touch recognizer; selected and disabled remain distinct without color.
    static func printEntry(_ button: UIButton, config: inout UIButton.Configuration, enabled: Bool, selected: Bool) {
        config.cornerStyle = .fixed; config.background.cornerRadius = 0
        config.baseForegroundColor = selected ? asphalt.ui : enabled ? paper.ui : pencil.ui
        config.baseBackgroundColor = selected ? ember.ui : asphalt.ui
        button.contentHorizontalAlignment = .leading
        let tick = UIView(); tick.translatesAutoresizingMaskIntoConstraints = false
        tick.backgroundColor = selected ? asphalt.ui : enabled ? ember.ui : rule.ui; tick.isUserInteractionEnabled = false
        tick.isAccessibilityElement = false; button.addSubview(tick)
        NSLayoutConstraint.activate([tick.leadingAnchor.constraint(equalTo:button.leadingAnchor),tick.topAnchor.constraint(equalTo:button.topAnchor,constant:6),
            tick.widthAnchor.constraint(equalToConstant:selected ? 4 : 2),tick.heightAnchor.constraint(equalToConstant:selected ? 21 : 8)])
        let ruleLine=UIView(); ruleLine.backgroundColor=rule.ui;ruleLine.isUserInteractionEnabled=false
        ruleLine.translatesAutoresizingMaskIntoConstraints=false;ruleLine.isAccessibilityElement=false;button.addSubview(ruleLine)
        NSLayoutConstraint.activate([ruleLine.leadingAnchor.constraint(equalTo:button.leadingAnchor),
            ruleLine.trailingAnchor.constraint(equalTo:button.trailingAnchor),ruleLine.bottomAnchor.constraint(equalTo:button.bottomAnchor),
            ruleLine.heightAnchor.constraint(equalToConstant:1)])
    }
}
#endif
