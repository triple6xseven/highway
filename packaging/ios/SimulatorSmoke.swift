// Appended to the generated SceneDelegate.swift. This entire diagnostic
// controller is absent from the Release binary and from physical iPhones.
#if DEBUG && targetEnvironment(simulator)
import WebKit

final class HighwaySimulatorSmokeController: HighwayDiagnosticController {
    private var pollTimer: Timer?
    override var automaticWebDiagnosticSamples: Bool { false }
    private var samples = 0
    private var nativePolls = 0
    private let began = ProcessInfo.processInfo.systemUptime

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Debug simulator only, main frame, fixed local assets. No settings,
        // input, storage, network service requests or game mutation.
        let source = #"""
        (() => {
          if (location.protocol !== 'capacitor:' || location.host !== 'localhost' || location.port || location.username || location.password) return;
          const state = {errors: [], assets: {}, gpuAfterFailure: null};
          window.__highwayWrapperSmoke = state;
          /* HIGHWAY_SMOKE_STARTUP_EVIDENCE */
          const note = value => {
            if (state.errors.length < 16) state.errors.push(String(value).slice(0,240));
          };
          addEventListener('error', event => {
            if (event.message) note('global-error:' + state.safeError(event.error || event.message).category);
            else if (event.target && event.target !== window) note('resource-error');
          }, true);
          addEventListener('unhandledrejection', event => note('rejection:' + state.safeError(event.reason).category));
          addEventListener('DOMContentLoaded', () => {
            for (const name of ['zxc.webp','ride-highway.webp','ride-city.webp','ride-touge.webp']) {
              const result = state.assets[name] = {state:'pending'};
              const image = new Image();
              image.onload = async () => {
                try {
                  if (image.decode) await image.decode();
                  Object.assign(result, {state:image.naturalWidth>0&&image.naturalHeight>0?'ready':'error', width:image.naturalWidth, height:image.naturalHeight});
                } catch(error) {Object.assign(result,{state:'error',error:state.safeError(error).category});}
              };
              image.onerror = () => Object.assign(result,{state:'error',error:'image load failed'});
              image.src = './' + name;
            }
            for (const [name,magic] of [['road.wasm','0061736d'],['islands.glb','676c5446']]) {
              const result = state.assets[name] = {state:'pending'};
              fetch('./'+name).then(async response => {
                const bytes = new Uint8Array(await response.arrayBuffer());
                const head = Array.from(bytes.slice(0,4),b=>b.toString(16).padStart(2,'0')).join('');
                Object.assign(result,{state:response.ok&&head===magic?'ready':'error',status:response.status,bytes:bytes.length,mime:response.headers.get('Content-Type'),head});
              }).catch(error=>Object.assign(result,{state:'error',error:state.safeError(error).category}));
            }
          }, {once:true});
        })();
        """#
        webView?.configuration.userContentController.addUserScript(WKUserScript(
            source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        pollTimer?.invalidate()
        sample()
        pollTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.sample() }
        }
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        pollTimer?.invalidate()
        pollTimer = nil
    }

    private static let readState = #"""
    (() => {
      // about:blank is only a pending initial document; the native receipt
      // determines whether a completed local navigation unexpectedly became
      // blank. Never send a URL or treat a foreign origin as pending.
      if (location.protocol === 'about:' && location.pathname === 'blank' && !location.search && !location.hash)
        return JSON.stringify({originState:'initial-blank'});
      if (location.protocol !== 'capacitor:' || location.host !== 'localhost' || location.port || location.username || location.password)
        return JSON.stringify({originMismatch:true,originState:'foreign-document'});
      const state = window.__highwayWrapperSmoke || {assets:{},errors:[]};
      const get = id=>document.getElementById(id);
      const notice = get('notice'), event = get('events'), canvas = get('canvas');
      const label = event?.textContent?.trim() || null;
      let report = null, reportError = null;
      try {
        if (typeof window.highwayReport === 'function') {
          const r = window.highwayReport();
          report = {build:r.build,phase:r.phase,draws:r.draws,lost:r.lost,resolution:r.resolution};
        }
      } catch(error) { reportError='report-error'; }
      if (label === 'Reload' || typeof window.highwayReport === 'function') state.finishStartupEvidence?.();
      // A detached one-shot capability probe is permitted ONLY after the
      // real game explicitly failed startup, never during its preparation.
      if (label === 'Reload' && !report && state.gpuAfterFailure == null) {
        try {
          const probe=document.createElement('canvas'), gl=probe.getContext('webgl2');
          state.gpuAfterFailure=gl?'available':'unavailable';
          gl?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch(error) {state.gpuAfterFailure='probe-failed';}
      }
      const probe=document.createElement('div');
      probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.documentElement.appendChild(probe);
      const css=getComputedStyle(probe);
      const insets={top:parseFloat(css.paddingTop)||0,right:parseFloat(css.paddingRight)||0,bottom:parseFloat(css.paddingBottom)||0,left:parseFloat(css.paddingLeft)||0};
      probe.remove();
      const rect = element => {const r=element.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
      const headers = Array.from(document.querySelectorAll('#menu>header>button')).filter(e=>!e.hidden&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>({id:e.id,...rect(e)}));
      const cards = ['arcade','city','downhill'].map(id=>({id,background:getComputedStyle(get(id),'::before').backgroundImage,disabled:get(id).disabled}));
      return JSON.stringify({origin:'capacitor://localhost',originState:'local-document',readyState:document.readyState,hidden:document.hidden,
        standalone:navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,
        installed:document.documentElement.classList.contains('installed'),edgePhone:document.documentElement.classList.contains('edgePhone'),
        viewport:{width:innerWidth,height:innerHeight,scale:visualViewport?.scale||1,dpr:devicePixelRatio},cssInsets:insets,
        headers,cards,canvas:canvas?{width:canvas.width,height:canvas.height}:null,
        assets:state.assets,errors:state.errors,gpuAfterFailure:state.gpuAfterFailure,startupEvidence:state.startupEvidence,
        label,eventsDisabled:event?.disabled??null,notice:notice&&!notice.hidden?"notice-visible":null,
        report,reportError});
    })()
    """#

    // Defense in depth: even the synthetic local page must not be able to
    // inject a URL, free-form error, or extra field into an uploaded witness.
    private func boundedStartupEvidence(_ value: Any?) -> [String: Any]? {
        guard let d = value as? [String: Any],
              let hook = HighwayDiagnosticWebSample.boolean(d["consoleHookInstalled"]),
              let hookAtStop = HighwayDiagnosticWebSample.boolean(d["consoleHookActiveAtStop"]),
              let count = HighwayDiagnosticWebSample.integer(d["consoleErrors"], 65535),
              let creations = HighwayDiagnosticWebSample.integer(d["contextCreationErrors"], 65535),
              let losses = HighwayDiagnosticWebSample.integer(d["contextLosses"], 65535),
              let recent = d["recent"] as? [[String: Any]], recent.count <= 8 else { return nil }
        let categories = Set(["unknown","memory","context-lost","context-creation","graphics-setup","wasm","model","texture","resource","owner-abort","javascript","platform","resource-event"])
        let types = Set(["other","Error","TypeError","RangeError","ReferenceError","SyntaxError","CompileError","LinkError","RuntimeError","AbortError","SecurityError","NetworkError","InvalidStateError","QuotaExceededError","NotSupportedError"])
        let modules = Set(["index","graphics","three","view","bundler","rolldown-runtime","split-screen","mountain-contract"])
        var clean: [[String: Any]] = []
        for item in recent {
            guard let category = item["category"] as? String, categories.contains(category),
                  let type = item["type"] as? String, types.contains(type),
                  let frames = item["frames"] as? [[String: Any]], frames.count <= 3 else { return nil }
            var cleanFrames: [[String: Any]] = []
            for frame in frames {
                guard let module = frame["module"] as? String, modules.contains(module),
                      let line = HighwayDiagnosticWebSample.integer(frame["line"], 9_999_999),
                      let column = HighwayDiagnosticWebSample.integer(frame["column"], 9_999_999) else { return nil }
                cleanFrames.append(["module": module,"line": line,"column": column])
            }
            clean.append(["category": category,"type": type,"frames": cleanFrames])
        }
        return ["consoleHookInstalled": hook,"consoleHookActiveAtStop": hookAtStop,"consoleErrors": count,"contextCreationErrors": creations,"contextLosses": losses,"recent": clean]
    }

    private func writeWitness(_ raw: [String: Any], sampleNumber: Int) {
        var page = raw
        if let evidence = boundedStartupEvidence(page["startupEvidence"]) { page["startupEvidence"] = evidence }
        else { page.removeValue(forKey: "startupEvidence") }
        func insets(_ i: UIEdgeInsets) -> [String: Double] {
            ["top": Double(i.top), "right": Double(i.right), "bottom": Double(i.bottom), "left": Double(i.left)]
        }
        let scene = view.window?.windowScene
        let native: [String: Any] = [
            "width": Double(webView?.bounds.width ?? 0), "height": Double(webView?.bounds.height ?? 0),
            "landscape": scene?.interfaceOrientation.isLandscape ?? false,
            "statusHidden": scene?.statusBarManager?.isStatusBarHidden ?? false,
            "prefersStatusHidden": prefersStatusBarHidden,
            "safeInsets": insets(webView?.safeAreaInsets ?? .zero),
            "windowInsets": insets(view.window?.safeAreaInsets ?? .zero)
        ]
        let receipt: [String: Any] = ["samples": sampleNumber, "nativePolls": nativePolls,
                                     "seconds": ProcessInfo.processInfo.systemUptime - began,
                                     "native": native, "navigation": navigationReceipt, "page": page]
        guard let bytes = try? JSONSerialization.data(withJSONObject: receipt, options: [.sortedKeys]),
              let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try bytes.write(to: folder.appendingPathComponent("HighwayWrapperSmoke.json"), options: .atomic)
        } catch { NSLog("Highway simulator witness write failed") }
    }

    private func sample() {
        guard nativePolls < 90 else { pollTimer?.invalidate(); pollTimer = nil; return }
        nativePolls += 1
        // The simulator can spend several minutes starting its system app;
        // never enqueue JS on its initial blank document. Native observations
        // still produce a pending/failure witness inside the existing timeout.
        guard navigationAdmission == .evaluate else {
            writeWitness(["originState":"waiting-native-navigation"], sampleNumber: samples)
            return
        }
        let sampleNumber = samples + 1
        let admitted = evaluateWrapperProbe(Self.readState, owner: .smoke) { [weak self] value, error, current in
            guard let self = self, current else { return }
            // Recheck the native document after the asynchronous IPC returns.
            // A superseded or still blank page never reaches readiness.
            guard self.navigationAdmission == .evaluate else {
                self.writeWitness(["originState":"waiting-native-navigation"], sampleNumber: sampleNumber)
                return
            }
            var page: [String: Any] = [:]
            if let raw = value as? String, let data = raw.data(using: .utf8),
               data.count <= 64 * 1024,
               let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                page = object
            } else if let error = error {
                let e = error as NSError
                page["evaluationError"] = e.domain == WKError.errorDomain ? "webkit" : e.domain == NSURLErrorDomain ? "network" : "other"
            }
            self.writeWitness(page, sampleNumber: sampleNumber)
            if page["originState"] as? String == "local-document",
               let report = page["report"] as? [String: Any],
               report["phase"] as? String == "menu", report["lost"] as? Bool == false,
               let draws = report["draws"] as? NSNumber, draws.doubleValue > 0 {
                self.requestWebDiagnosticSample()
            }
        }
        if admitted { samples = sampleNumber }
    }
}
#endif
