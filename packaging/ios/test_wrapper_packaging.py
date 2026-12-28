import json
from pathlib import Path
import tempfile
import unittest
from prepare_diagnostics import patch_scene, patch_revision, audit_navigation_source
from verify_wrapper_diagnostics import verify

WRAPPER=Path(__file__).parent
GAME='a'*40
BUILD='b'*40
SCENE='import UIKit\nimport Capacitor\n        window?.rootViewController = CAPBridgeViewController()\n'

class WrapperPackagingTests(unittest.TestCase):
    def test_release_uses_real_diagnostic_controller_and_smoke_inherits_it(self):
        generated=patch_scene(SCENE, WRAPPER)
        self.assertIn('#else\n        window?.rootViewController = HighwayDiagnosticController()\n#endif',generated)
        self.assertIn('HighwaySimulatorSmokeController: HighwayDiagnosticController',generated)
        self.assertNotIn('/* HIGHWAY_DIAGNOSTIC_SAMPLE */',generated)
        for line in (WRAPPER/'WrapperDiagnosticSample.js').read_text().splitlines():
            self.assertIn('    '+line,generated)
        with self.assertRaises(ValueError): patch_scene(SCENE+SCENE,WRAPPER)
        self.assertEqual(patch_revision({'CFBundleIdentifier':'unchanged'},GAME,BUILD),{'CFBundleIdentifier':'unchanged','HighwayGameRevision':GAME,'HighwayWrapperRevision':BUILD})
        with self.assertRaises(ValueError): patch_revision({},'abc123',BUILD)

    def test_debug_startup_has_only_one_owner_and_shared_production_lane(self):
        generated=patch_scene(SCENE, WRAPPER)
        self.assertIn('override var automaticWebDiagnosticSamples: Bool { false }', generated)
        self.assertIn('if automaticWebDiagnosticSamples { requestWebDiagnosticSample() }', generated)
        self.assertIn('evaluateWrapperProbe(Self.readState, owner: .smoke)', generated)
        self.assertIn('evaluateWrapperProbe(Self.sampleScript, owner: .production)', generated)
        self.assertEqual(generated.count('webView.evaluateJavaScript('),1)
        self.assertIn('self.requestWebDiagnosticSample()', generated)
        self.assertNotIn('/* HIGHWAY_SMOKE_STARTUP_EVIDENCE */',generated)
        self.assertLess(generated.index('#if DEBUG && targetEnvironment(simulator)',generated.index('class HighwayDiagnosticController')), generated.index('const evidence = state.startupEvidence'))

    def test_native_navigation_admission_precedes_smoke_probe(self):
        generated=patch_scene(SCENE, WRAPPER)
        self.assertIn('guard navigationAdmission == .evaluate else',generated)
        self.assertIn('guard self.navigationAdmission == .evaluate else',generated)
        self.assertIn('"navigation": navigationReceipt',generated)
        self.assertIn("originState:'initial-blank'",generated)
        self.assertIn("originMismatch:true,originState:'foreign-document'",generated)

    def test_navigation_changed_dependency_fails_closed(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'node_modules/@capacitor/ios/Capacitor/Capacitor';root.mkdir(parents=True)
            (root/'WebViewDelegationHandler.swift').write_text('unexpected delegate implementation')
            with self.assertRaises(ValueError): audit_navigation_source(Path(d))

    def test_runtime_gate_rejects_not_real_ready_wrong_provenance_private_and_bad_lifecycle(self):
        events=[{'ms':i,'kind':k} for i,k in enumerate(('launch','active','navigationPolicy','navigationStart','navigationFinish'))]
        events.extend([{'ms':5,'kind':'thermal','value':0},{'ms':6,'kind':'webSample','web':{'status':'ready','phase':'menu','draws':21,'lost':False}}])
        def fixture(): return {'schema':1,'current':{'revision':{'game':GAME,'wrapper':BUILD},'events':[dict(e) for e in events],'dropped':0}}
        def check(data, ok):
            with tempfile.TemporaryDirectory() as d:
                file=Path(d)/'journal.json';file.write_text(json.dumps(data))
                if ok: self.assertEqual(verify(file,GAME,BUILD)['result'],'ready')
                else:
                    with self.assertRaises(ValueError): verify(file,GAME,BUILD)
        check(fixture(),True)
        d=fixture();d['current']['revision']['wrapper']='c'*40;check(d,False)
        d=fixture();d['current']['events'].pop();check(d,False)
        d=fixture();d['current']['events'].pop(2);check(d,False)
        d=fixture();d['current']['events'].append({'ms':6,'kind':'webProcessTerminated'});check(d,False)
        d=fixture();d['current']['events'][-1]['web']={**events[-1]['web'],'peer':'secret'};check(d,False)
        d=fixture();d['current']['events'][-1]['web']={**events[-1]['web'],'fps100':6000};check(d,False)
        d=fixture();d['current']['events'][-1]['web']={**events[-1]['web'],'draws':0};check(d,False)
        d=fixture();d['ignored']='sensitive';check(d,False)

if __name__=='__main__': unittest.main()
