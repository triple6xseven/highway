// Appended to the generated SceneDelegate.swift. This entire diagnostic
// controller is absent from the Release binary and from physical iPhones.
#if DEBUG && targetEnvironment(simulator)
import WebKit

final class HighwaySimulatorSmokeController: HighwayDiagnosticController {
    private var pollTimer: Timer?
    private var evaluating = false
    private var samples = 0
    private let began = ProcessInfo.processInfo.systemUptime

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Debug simulator only, main frame, fixed local assets. No settings,
        // input, storage, network service requests or game mutation.
        let source = #"""
        (() => {
          if (location.protocol !== 'capacitor:' || location.host !== 'localhost') return;
          const state = {errors: [], assets: {}, gpuAfterFailure: null};
          window.__highwayWrapperSmoke = state;
          const note = value => {
            if (state.errors.length < 16) state.errors.push(String(value).slice(0,240));
          };
          addEventListener('error', event => {
            if (event.message) note(event.message);
            else if (event.target && event.target !== window) note('resource ' + (event.target.src || event.target.href || event.target.tagName));
          }, true);
          addEventListener('unhandledrejection', event => note('rejection ' + (event.reason?.message || event.reason)));
          addEventListener('DOMContentLoaded', () => {
            for (const name of ['zxc.webp','ride-highway.webp','ride-city.webp','ride-touge.webp']) {
              const result = state.assets[name] = {state:'pending'};
              const image = new Image();
              image.onload = async () => {
                try {
                  if (image.decode) await image.decode();
                  Object.assign(result, {state:image.naturalWidth>0&&image.naturalHeight>0?'ready':'error', width:image.naturalWidth, height:image.naturalHeight});
                } catch(error) {Object.assign(result,{state:'error',error:String(error).slice(0,160)});}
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
              }).catch(error=>Object.assign(result,{state:'error',error:String(error).slice(0,160)}));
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
      if (location.protocol !== 'capacitor:' || location.host !== 'localhost') return JSON.stringify({originMismatch:true});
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
      } catch(error) { reportError=String(error).slice(0,200); }
      // A detached one-shot capability probe is permitted ONLY after the
      // real game explicitly failed startup, never during its preparation.
      if (label === 'Reload' && !report && state.gpuAfterFailure == null) {
        try {
          const probe=document.createElement('canvas'), gl=probe.getContext('webgl2');
          state.gpuAfterFailure=gl?'available':'unavailable';
          gl?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch(error) {state.gpuAfterFailure='error: '+String(error).slice(0,120);}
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
      return JSON.stringify({origin:location.protocol+'//'+location.host,readyState:document.readyState,hidden:document.hidden,
        standalone:navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,
        installed:document.documentElement.classList.contains('installed'),edgePhone:document.documentElement.classList.contains('edgePhone'),
        viewport:{width:innerWidth,height:innerHeight,scale:visualViewport?.scale||1,dpr:devicePixelRatio},cssInsets:insets,
        headers,cards,canvas:canvas?{width:canvas.width,height:canvas.height}:null,
        assets:state.assets,errors:state.errors,gpuAfterFailure:state.gpuAfterFailure,
        label,eventsDisabled:event?.disabled??null,notice:notice&&!notice.hidden?notice.textContent.slice(0,200):null,
        report,reportError});
    })()
    """#

    private func sample() {
        guard !evaluating, samples < 90, let webView = webView else {
            if samples >= 90 { pollTimer?.invalidate(); pollTimer = nil }
            return
        }
        evaluating = true
        samples += 1
        webView.evaluateJavaScript(Self.readState) { [weak self] value, error in
            guard let self = self else { return }
            self.evaluating = false
            var page: [String: Any] = [:]
            if let raw = value as? String, let data = raw.data(using: .utf8),
               data.count <= 64 * 1024,
               let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                page = object
            } else if let error = error {
                page["evaluationError"] = String(error.localizedDescription.prefix(240))
            }
            func insets(_ i: UIEdgeInsets) -> [String: Double] {
                ["top": Double(i.top), "right": Double(i.right), "bottom": Double(i.bottom), "left": Double(i.left)]
            }
            let scene = self.view.window?.windowScene
            let native: [String: Any] = [
                "width": Double(webView.bounds.width), "height": Double(webView.bounds.height),
                "landscape": scene?.interfaceOrientation.isLandscape ?? false,
                "statusHidden": scene?.statusBarManager?.isStatusBarHidden ?? false,
                "prefersStatusHidden": self.prefersStatusBarHidden,
                "safeInsets": insets(webView.safeAreaInsets),
                "windowInsets": insets(self.view.window?.safeAreaInsets ?? .zero)
            ]
            let receipt: [String: Any] = ["samples": self.samples, "seconds": ProcessInfo.processInfo.systemUptime - self.began,
                                         "native": native, "page": page]
            guard let bytes = try? JSONSerialization.data(withJSONObject: receipt, options: [.sortedKeys]),
                  let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
            // Atomic, bounded single local file harvested from the simulator's
            // sandbox. No upload, credentials, personal records or release code.
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try bytes.write(to: folder.appendingPathComponent("HighwayWrapperSmoke.json"), options: .atomic)
            }
            catch { NSLog("Highway simulator witness write: %@", error.localizedDescription) }
        }
    }
}
#endif
