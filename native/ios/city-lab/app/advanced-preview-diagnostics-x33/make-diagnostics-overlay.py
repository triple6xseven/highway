#!/usr/bin/env python3
"""Generate preview-only CityDevController overlay with visible telemetry and Copy.
Never overwrites the real controller, app project, bundle ID or another overlay.
"""
import argparse
import hashlib
from pathlib import Path

HERE=Path(__file__).resolve().parent
CONTROLLER=HERE.parents[1] / "dev-app" / "CityDevController.swift"
SHA="0834e9c98c77a493742697030673b5ad64e0475506526a4e32cba88466bce086"


def replace(s,old,new):
    if s.count(old)!=1:
        raise ValueError(f"exact controller seam drift: {old[:100]}")
    return s.replace(old,new,1)


def generate(source):
    raw=source.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=SHA:
        raise ValueError("unapproved tracked controller source drift")
    s=raw.decode()
    s=replace(s,"#if canImport(UIKit)","#if canImport(UIKit) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)")
    s=replace(s,"width: CGFloat = 286, height: CGFloat = 44","width: CGFloat = 396, height: CGFloat = 44")
    s=replace(s,"private var evidence = CityDevRuntimeEvidence()",'''private var diagnostics=CityX33PreviewDiagnostics()
    private var metrics=CityX33PreviewMetrics()
    private let build=CityX33PreviewBuild(version:Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
        build:Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String,
        sourceRevision:Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String)''')
    s=replace(s,"private let play = UIButton(type: .system), reset = UIButton(type: .system)",
              "private let play = UIButton(type: .system), reset = UIButton(type: .system), recordLog=UIButton(type:.system), copyLog=UIButton(type:.system)")
    s=replace(s,"label.numberOfLines = 2","label.numberOfLines = 3")
    s=replace(s,"monospacedDigitSystemFont(ofSize: 11","monospacedDigitSystemFont(ofSize: 10")
    s=replace(s,"label.isAccessibilityElement = true","label.isAccessibilityElement = true\n        configureDiagnostics();refreshDiagnosticHUD()")
    s=replace(s,'''        for button in [play, reset] {
            button.widthAnchor.constraint(equalToConstant: 64).isActive = true
            button.isEnabled = false
        }
        for item in [label, play, reset] { hud.addArrangedSubview(item) }''',
    '''        for (button,width) in [(play,CGFloat(52)),(reset,CGFloat(54)),(recordLog,CGFloat(56)),(copyLog,CGFloat(70))] {
            button.widthAnchor.constraint(equalToConstant:width).isActive = true
            button.titleLabel?.font=UIFont.systemFont(ofSize:12,weight:.semibold)
            button.titleLabel?.adjustsFontSizeToFitWidth=true
            button.titleLabel?.minimumScaleFactor=0.8
        }
        play.isEnabled=false;reset.isEnabled=false
        for item in [label, play, reset, recordLog, copyLog] {hud.addArrangedSubview(item)}''')
    s=replace(s,"hud.widthAnchor.constraint(equalToConstant: CityDevHUDMetrics.width), hud.heightAnchor.constraint(equalToConstant: CityDevHUDMetrics.height)",
                "hud.widthAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.widthAnchor,constant:-6), hud.heightAnchor.constraint(equalToConstant: CityDevHUDMetrics.height)")
    s=replace(s,'        guard let device = MTLCreateSystemDefaultDevice() else { label.text = "City Lab\\nMetal unavailable"; return }',
                '        let preferredWidth=hud.widthAnchor.constraint(equalToConstant:CityDevHUDMetrics.width);preferredWidth.priority = .defaultHigh;preferredWidth.isActive=true\n        guard let device = MTLCreateSystemDefaultDevice() else {diagnostics.phase(.metalUnavailable);refreshDiagnosticHUD();return}')
    s=replace(s,'} catch { label.text = "City Lab unavailable\\nCheck device / sealed assets" }',
                '} catch {diagnostics.phase(.assetsUnavailable);refreshDiagnosticHUD()}')
    s=replace(s,"        evidence.beginRun()\n",'        diagnostics.issue(nil)\n        diagnostics.phase(diagnosticPhase(adapter.readout.phase));metrics.phase(running:true)\n        copyLog.setTitle("Copy log",for:.normal)\n')
    s=replace(s,"if adapter.restart() { evidence.clearFrames() }","if adapter.restart() {diagnostics.restart();diagnostics.issue(nil)}")
    s=replace(s,"        adapter.advance(at: source.timestamp, run: run)\n        sampleEvidence(adapter.readout)",
                "        diagnostics.callback(at:source.timestamp)\n        adapter.advance(at: source.timestamp, run: run)")
    s=replace(s,"case .issue(let why): issue = why","case .issue(let why): issue = why;diagnostics.issue(diagnosticIssue(why))")
    s=replace(s,"evidence.presented(evidenceKey(frame.identity), at: frame.presentedTime)",
                "diagnostics.presented(evidenceKey(frame.identity),at:frame.presentedTime)\n            metrics.presented(evidenceKey(frame.identity),at:frame.presentedTime)")
    s=replace(s,"case .drained(let receipt):\n            Task", "case .drained(let receipt):\n            diagnostics.drained(receipt.terminal.map{evidenceKey($0.identity)},success:receipt.terminal?.completed)\n            metrics.phase(running:false)\n            if let terminal=receipt.terminal {metrics.terminal(evidenceKey(terminal.identity),success:terminal.completed,gpuMilliseconds:terminal.gpuMilliseconds)}\n            Task")
    s=replace(s,"case .layoutCertified(true): if issue == .layoutUnavailable { issue = nil }",
                "case .layoutCertified(true): if issue == .layoutUnavailable { issue = nil;diagnostics.issue(nil) }")
    s=replace(s,"evidence.submitted(evidenceKey(identity))","diagnostics.submitted(evidenceKey(identity));metrics.submitted(evidenceKey(identity))")
    s=replace(s,"if issue == .drawableUnavailable { issue = nil }","if issue == .drawableUnavailable { issue = nil;diagnostics.issue(nil) }")
    s=replace(s,"evidence.terminal(evidenceKey(terminal.identity), success: terminal.completed)",
                "diagnostics.terminal(evidenceKey(terminal.identity),success:terminal.completed)\n            metrics.terminal(evidenceKey(terminal.identity),success:terminal.completed,gpuMilliseconds:terminal.gpuMilliseconds)")
    s=replace(s,"case .layoutCertified(false), .readout: break",
                "case .layoutCertified(false):diagnostics.layout(false);metrics.phase(running:false)\n        case .readout(let state):diagnostics.phase(diagnosticPhase(state.phase));metrics.phase(running:state.phase == .running)\n        case .renderTiming(let identity,let ms):metrics.renderTiming(evidenceKey(identity),milliseconds:ms)")
    first=s.index("    private func sampleEvidence(")
    last=s.index("    private func renderedStatus()",first)
    s=s[:first]+s[last:]
    first=s.index("        let detail = lastPresentedTick")
    last=s.index("\n    }\n\n    func retire",first)
    s=s[:first]+"""        diagnostics.phase(diagnosticPhase(state.phase))
        diagnostics.issue(issue.map(diagnosticIssue))
        metrics.phase(running:running)
        refreshDiagnosticHUD()"""+s[last:]
    s=replace(s,"closing = true; stopClock(); play.isEnabled = false; reset.isEnabled = false",
              "closing = true; stopClock(); play.isEnabled = false; reset.isEnabled = false;recordLog.isEnabled=false;copyLog.isEnabled=false")
    s=replace(s,"    func retire(release: @escaping () -> Void) {",
              (HERE/"DiagnosticControllerMethods.swift.txt").read_text()+"\n    func retire(release: @escaping () -> Void) {")
    if "CityDevRuntimeEvidence()" in s or "JSONEncoder().encode(evidence)" in s or "sampleEvidence(" in s:
        raise ValueError("old private lab evidence leaked into preview")
    return s


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out",type=Path,help="new disposable output directory")
    parser.add_argument("--source",type=Path,default=CONTROLLER)
    args=parser.parse_args()
    rendered=generate(args.source)
    args.out.mkdir()
    target=args.out/"CityDevController.swift"
    target.write_text(rendered)
    print(target.name,hashlib.sha256(target.read_bytes()).hexdigest())


if __name__=="__main__":
    main()
