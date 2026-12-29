#!/usr/bin/env python3
"""Disposable integration sources only, pinned to exact current Canyon/City.
No existing project, app, source or published package is modified.
"""
import argparse
import hashlib
import importlib.util
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
APP=HERE.parent
LAB=APP.parent
IOS=LAB.parent
ROOT=IOS.parents[1]
BASE='60f19a3af4cd176c6677045c095b4a65c8c8aff2'

def sha(raw):return hashlib.sha256(raw).hexdigest()
def pinned(p):
    if p.is_symlink():raise ValueError('linked source '+str(p))
    raw=p.read_bytes()
    exact=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+str(p.relative_to(ROOT))])
    if raw!=exact:raise ValueError('review exact owner source drift: '+str(p))
    return raw

def replace(s,old,new):
    if s.count(old)!=1:raise ValueError('missing or ambiguous owner seam: '+old[:100])
    return s.replace(old,new,1)

def canyon(source):
    s=source.decode()
    a=s.index('@main\nstruct HighwayNativeApp: App');b=s.index('// Latest-only, bounded handoff.',a)
    s=s[:a]+s[b:] # remove only the old SwiftUI app entry/representable
    s=replace(s,'@MainActor\nprivate final class StageController: UIViewController {','@MainActor\nfinal class StageController: UIViewController {')
    s=replace(s,'    private var closing=false\n    private var scheduledRun:', '''    private var closing=false
    var onUnifiedReturn:(()->Void)?
    private var unifiedRetirement:((NativeEditionRetirementResult)->Void)?
    private var unifiedNoCurrentResource=false
    private var unifiedDrainEvidence:NativeStageDrainEvidence?
    private let homeModes=UIButton(type:.system),copyModeLog=UIButton(type:.system),versionLabel=UILabel()
    private var unifiedCopying=false
    private let unifiedBuild=NativeEditionBuild(version:Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
        build:Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String,
        canyonSource:Bundle.main.object(forInfoDictionaryKey:"HighwayNativeSourceRevision") as? String,
        citySource:Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String)
    private var scheduledRun:''')
    s=replace(s,'        if let slot { stopScheduler(slot) }\n    }','        if let slot { stopScheduler(slot) }\n        finishUnifiedRetirementIfSettled()\n    }')
    s=replace(s,'        apply(coordinator.retired(ticket,result:.drained(evidence)))\n    }','        if closing && fully {unifiedDrainEvidence=evidence}\n        apply(coordinator.retired(ticket,result:.drained(evidence)))\n        finishUnifiedRetirementIfSettled()\n    }')
    s=replace(s,'    private var chrome:[UIView] { [heading,badge,metrics,actions,issue,modeSelector,diagnosticsButton] }',
              (HERE/'CanyonUnifiedMethods.swift.txt').read_text()+'\n    private var chrome:[UIView] { [heading,badge,metrics,actions,issue,modeSelector,diagnosticsButton,homeModes,copyModeLog] }')
    s=replace(s,'        if logsSafe { obstacles.append(logsBox) }','''        if logsSafe { obstacles.append(logsBox) }
        // Actual safe measured siblings, never overlay normal controls.
        for item in [homeModes,copyModeLog] {
            let box=item.convert(item.bounds,to:view)
            let fits = !closing && view.window != nil && view.bounds.width>view.bounds.height && box.width>=44 && box.height>=44 && safe.contains(box) &&
                !selectorBox.intersects(box) && !obstacles.contains(where:{$0.intersects(box)})
            item.isHidden = !fits;item.isEnabled=fits
            if fits {obstacles.append(box)}
        }''')
    s=replace(s,'        heading=plate([route,vehicle]);badge=plate([mode]);metrics=plate([telemetry])','''        label(versionLabel,id:"native.buildVersion",size:10,weight:.medium,color:ink)
        versionLabel.text=unifiedBuild?.label ?? "Build identity unavailable"
        versionLabel.adjustsFontSizeToFitWidth=true;versionLabel.minimumScaleFactor=0.72
        heading=plate([route,vehicle]);badge=plate([mode,versionLabel]);metrics=plate([telemetry])''')
    # only restricted branch; exact neighboring statements disambiguate
    s=replace(s,'        mode.numberOfLines=2\n        let minTitle=', '        mode.numberOfLines=1\n        let minTitle=')
    s=replace(s,'        diagnosticsButton.addTarget(self,action:#selector(showDiagnostics),for:.touchUpInside)\n        let margins=', '''        diagnosticsButton.addTarget(self,action:#selector(showDiagnostics),for:.touchUpInside)
        for (item,title,id,action) in [(homeModes,"Modes","native.edition.return",#selector(returnToUnifiedModes)),(copyModeLog,"Copy log","native.edition.copyLog",#selector(copyUnifiedPracticeLog))] {
            item.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(item);configure(item,title:title,primary:false)
            item.accessibilityIdentifier=id;item.isHidden=true;item.isEnabled=false;item.addTarget(self,action:action,for:.touchUpInside)
        }
        let margins=''')
    s=replace(s,'            diagnosticsButton.widthAnchor.constraint(equalToConstant:92),diagnosticsButton.heightAnchor.constraint(equalToConstant:44),\n            metrics.leadingAnchor', '''            diagnosticsButton.widthAnchor.constraint(equalToConstant:92),diagnosticsButton.heightAnchor.constraint(equalToConstant:44),
            homeModes.trailingAnchor.constraint(equalTo:diagnosticsButton.leadingAnchor,constant:-8),homeModes.topAnchor.constraint(equalTo:diagnosticsButton.topAnchor),
            homeModes.widthAnchor.constraint(equalToConstant:72),homeModes.heightAnchor.constraint(equalToConstant:44),
            copyModeLog.trailingAnchor.constraint(equalTo:homeModes.leadingAnchor,constant:-8),copyModeLog.topAnchor.constraint(equalTo:homeModes.topAnchor),
            copyModeLog.widthAnchor.constraint(equalToConstant:84),copyModeLog.heightAnchor.constraint(equalToConstant:44),
            metrics.leadingAnchor''')
    # Visible return/copy fallback in the existing safe Logs menu on compact
    # layouts. These are explicit choices; never a hidden hardware gesture.
    s=replace(s,'        sheet.addAction(UIAlertAction(title:"Cancel",style:.cancel))\n        sheet.popoverPresentationController?.sourceView=diagnosticsButton', '''        sheet.addAction(UIAlertAction(title:"Copy log",style:.default){[weak self] _ in self?.copyUnifiedPracticeLog()})
        sheet.addAction(UIAlertAction(title:"Return to modes",style:.default){[weak self] _ in self?.onUnifiedReturn?()})
        sheet.addAction(UIAlertAction(title:"Cancel",style:.cancel))
        sheet.popoverPresentationController?.sourceView=diagnosticsButton''')
    return '#if HIGHWAY_NATIVE_UNIFIED_X34 && HIGHWAY_RESTRICTED_PRACTICE\n'+s+'\n#endif\n'

def city(source):
    s=source
    s=replace(s,'width: CGFloat = 396, height: CGFloat = 44','width: CGFloat = 458, height: CGFloat = 44')
    s=replace(s,'    private var focused = false, closing = false','''    private var focused = false, closing = false
    var onUnifiedReturn:(()->Void)?
    private var unifiedRetirement:((NativeEditionRetirementResult)->Void)?
    private var unifiedReportCopied=false
    private let homeModes=UIButton(type:.system)''')
    s=replace(s,'configureDiagnostics();refreshDiagnosticHUD()','''configureDiagnostics();refreshDiagnosticHUD()
        homeModes.setTitle("Modes",for:.normal);homeModes.accessibilityIdentifier="native.edition.return"
        homeModes.addTarget(self,action:#selector(returnToUnifiedModes),for:.touchUpInside)''')
    s=replace(s,'(copyLog,CGFloat(70))]','(copyLog,CGFloat(70)),(homeModes,CGFloat(54))]')
    s=replace(s,'for item in [label, play, reset, recordLog, copyLog]','for item in [label, play, reset, recordLog, copyLog, homeModes]')
    s=replace(s,'else {diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)}','else {unifiedReportCopied=false;diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)}')
    s=replace(s,'try CityX33PreviewDiagnosticUI.copy(data)\n','try CityX33PreviewDiagnosticUI.copy(data);unifiedReportCopied=true\n')
    s=replace(s,'    func retire(release: @escaping () -> Void) {',(HERE/'CityUnifiedMethods.swift.txt').read_text()+'\n    func retire(release: @escaping () -> Void) {')
    s=replace(s,'copyLog.isEnabled=false\n        guard let adapter','copyLog.isEnabled=false;homeModes.isEnabled=false\n        guard let adapter')
    s=replace(s,'guard closing, retirementID == receipt.id, adapter?.resourcesDrained == true else { return }','guard closing, retirementID == receipt.id, adapter?.resourcesDrained == true else {finishUnifiedBlocked();return}')
    s=replace(s,'case .issue(let why): issue = why;diagnostics.issue(diagnosticIssue(why))','case .issue(let why): issue = why;diagnostics.issue(diagnosticIssue(why));if why == .cleanupBlocked {Task { @MainActor [weak self] in self?.finishUnifiedBlocked() }}')
    return s

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);args=p.parse_args()
    if args.out.exists():raise ValueError('fresh output required')
    # Use the exact X33 diagnostic and preview owners; check their tracked
    # inputs and generators against public base first (no silent rebase).
    diag=APP/'advanced-preview-diagnostics-x33';preview=APP/'advanced-preview-adapter-x33'
    for path in [diag/'make-diagnostics-overlay.py',diag/'DiagnosticControllerMethods.swift.txt',LAB/'dev-app/CityDevController.swift',LAB/'dev-app/CityDevApplication.swift',preview/'make-preview-app-overlays.py',APP/'CityPracticeStageAdapter.swift',APP/'CityPracticeFrameEvents.swift',preview/'PreviewFrameEvents.swift.txt',preview/'PreviewRun.swift.txt',preview/'PreviewAdvance.swift.txt',IOS/'platform/stage/NativeStageModeCoordinator.swift']:
        pinned(path)
    spec=importlib.util.spec_from_file_location('diagnostic_overlay',diag/'make-diagnostics-overlay.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    canyon_text=canyon(pinned(IOS/'platform/HighwayNativeApp.swift'))
    city_text=city(module.generate(LAB/'dev-app/CityDevController.swift'))
    args.out.mkdir();generated=args.out/'preview-adapter'
    subprocess.run([sys.executable,str(preview/'make-preview-app-overlays.py'),str(generated)],check=True)
    adapter=generated/'CityPracticeStageAdapter.swift';s=adapter.read_text()
    s=replace(s,'frames.drained && libraries==nil && depth==nil && surface.superview==nil && controls.superview==nil','frames.drained && frames.run==nil && frames.pending==nil && libraries==nil && depth==nil && preview==nil && !uploadReady && installedOwner==nil && configuredExtent==nil && layout==nil && root==nil && !attached && surface.metalLayer.device==nil && surface.superview==nil && controls.superview==nil')
    adapter.write_text(s)
    for name,value in [('CanyonModeStageController.swift',canyon_text),('CityModeStageController.swift',city_text)]:
        target=args.out/name;target.write_text(value);print(name,sha(target.read_bytes()))
    print('Extended exact City adapter',sha(adapter.read_bytes()))

if __name__=='__main__':main()
