import copy
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest
import zlib

from verify_ipa import verify_wrapper_config
from verify_simulator_smoke import classify, screenshot_size, screenshot_evidence, verify_capture

BUILD = '9c9b6057e7'


def ready():
    assets = {k: {'state': 'ready', 'width': 80, 'height': 60} for k in ('zxc.webp', 'ride-highway.webp', 'ride-city.webp', 'ride-touge.webp')}
    assets.update({'road.wasm': {'state':'ready','status':200,'head':'0061736d','bytes':2600},
                   'islands.glb': {'state':'ready','status':200,'head':'676c5446','bytes':180000}})
    headers = [{'id':name,'left':700+i*40,'right':735+i*40,'top':16,'bottom':70}
               for i,name in enumerate(('partyInvite','menuVhs','sound','settings'))]
    # Last button: 855. Right safe boundary is 900-42=858.
    insets = {'top':0,'left':42,'right':42,'bottom':21}
    return {'navigation':{'phase':'localFinished','origin':'local','admission':'evaluate','localPolicies':1,'starts':1,'localFinishes':1,'controllerDidLoad':True,'bridgeReady':True,'webViewPresent':True,'observerInstalled':True},'native':{'width':900,'height':414,'landscape':True,'statusHidden':True,'prefersStatusHidden':True,
                      'safeInsets':insets,'windowInsets':dict(insets)},
            'samples':7,'seconds':14,
            'page':{'origin':'capacitor://localhost','originState':'local-document','hidden':False,'report':{'build':BUILD,'phase':'menu','draws':145,'lost':False,'resolution':[1800,828]},
                    'viewport':{'width':900,'height':414,'scale':1,'dpr':3},'assets':assets,'eventsDisabled':False,'label':'Events',
                    'cards':[{'id':k,'background':'url("capacitor://localhost/'+v+'")','disabled':False} for k,v in (('arcade','ride-highway.webp'),('city','ride-city.webp'),('downhill','ride-touge.webp'))],
                    'headers':headers,'cssInsets':insets,'standalone':False}}


class SmokeClassifyTests(unittest.TestCase):
    def test_real_gate_and_bounded_dimensions(self):
        state = classify(ready(), BUILD)
        self.assertEqual(state['state'], 'ready')
        self.assertEqual(state['draws'], 145)
        self.assertEqual(state['nativeInsets']['right'], 42)
        self.assertFalse(state['standalone'])  # no browser API spoof required

    def test_html_or_pid_is_insufficient(self):
        doc = ready(); doc['page']['report'] = None; doc['page']['eventsDisabled'] = True
        self.assertEqual(classify(doc, BUILD)['state'], 'pending')
        self.assertEqual(classify(None, BUILD)['state'], 'pending')
        doc = ready(); doc['page']['report']['draws'] = 0
        self.assertEqual(classify(doc, BUILD)['state'], 'pending')

    def test_failure_diagnosis_is_not_assumed_gpu(self):
        doc = ready(); doc['page']['assets']['zxc.webp']['state']='error'
        self.assertEqual(classify(doc, BUILD)['state'], 'resource-failure')
        doc = ready(); evidence={'consoleHookInstalled':True,'consoleHookActiveAtStop':True,'consoleErrors':1,'contextCreationErrors':1,'contextLosses':0,'recent':[{'type':'Error','category':'context-creation','frames':[]}]}
        doc['page'].update(report=None,label='Reload',gpuAfterFailure='available',startupEvidence=evidence)
        failed=classify(doc, BUILD)
        self.assertEqual(failed['state'], 'startup-failure')
        self.assertEqual(failed['startupEvidence'], evidence)
        self.assertNotIn('startupEvidence',classify(ready(),BUILD))
        doc['page']['gpuAfterFailure']='unavailable'
        self.assertEqual(classify(doc, BUILD)['state'], 'gpu-unavailable')
        doc = ready(); doc['page']['report']['lost']=True
        self.assertEqual(classify(doc, BUILD)['state'], 'graphics-lost')

    def test_asset_and_version_negative(self):
        for mutate, expected in [
            (lambda d:d['page']['assets']['islands.glb'].update(head='ffff0000'),'resource-failure'),
            (lambda d:d['page']['assets']['ride-city.webp'].update(width=0),'resource-failure'),
            (lambda d:d['page']['assets'].pop('road.wasm'),'pending'),
            (lambda d:d['page']['cards'][0].update(background='none'),'resource-failure'),
            (lambda d:d['page']['cards'][0].update(disabled=True),'pending'),
            (lambda d:d['page']['report'].update(build='old'),'wrong-build'),
            (lambda d:d['page'].update(origin='https://example.invalid'),'wrong-origin'),
        ]:
            with self.subTest(expected=expected):
                doc=ready();mutate(doc);self.assertEqual(classify(doc, BUILD)['state'],expected)

    def test_viewport_and_safe_area_fail_closed(self):
        for mutate, expected in [
            (lambda d:d['native'].update(landscape=False),'waiting-landscape'),
            (lambda d:d['page']['viewport'].update(width=414,height=900),'waiting-landscape'),
            (lambda d:d['native'].update(statusHidden=False),'status-bar-visible'),
            (lambda d:d['native'].update(prefersStatusHidden=False),'status-bar-visible'),
            (lambda d:d['page']['headers'][-1].update(right=890),'unsafe-header'),
            (lambda d:d['native']['windowInsets'].update(right=60),'unsafe-header'),
            (lambda d:d['page']['headers'].pop(),'pending'),
            (lambda d:d['page']['viewport'].update(scale=1.25),'pending'),
        ]:
            with self.subTest(expected=expected):
                doc=ready();mutate(doc);self.assertEqual(classify(doc, BUILD)['state'],expected)
        doc=ready();doc['page']['cssInsets']={'top':0,'right':0,'left':0,'bottom':0};doc['page']['headers'][-1]['right']=880
        self.assertEqual(classify(doc, BUILD)['state'],'unsafe-header')

    def test_initial_blank_pending_and_actual_foreign_or_post_finish_blank_fail(self):
        doc=ready();doc['page']={'originState':'initial-blank'};doc['navigation']={'phase':'waiting','origin':'blank','admission':'pending','localPolicies':0,'starts':0,'localFinishes':0};doc['samples']=0
        result=classify(doc,BUILD)
        self.assertEqual(result['state'],'pending');self.assertEqual(result['navigation']['origin'],'blank')
        # Even a ready-looking stale report is never admitted before a local completion.
        ready_page=ready()['page'];doc['page']=ready_page
        self.assertEqual(classify(doc,BUILD)['state'],'pending')
        doc=ready();doc['page']={'originState':'initial-blank'}
        self.assertEqual(classify(doc,BUILD)['state'],'wrong-origin')
        doc=ready();doc['navigation'].update(origin='foreign',admission='wrong-origin');doc['page']={}
        self.assertEqual(classify(doc,BUILD)['state'],'wrong-origin')
        doc=ready();doc['navigation'].update(admission='navigation-failed',phase='failed',errorCategory='webKit',errorCode=2)
        self.assertEqual(classify(doc,BUILD)['state'],'startup-failure')
        doc=ready();doc.pop('navigation')
        self.assertEqual(classify(doc,BUILD)['state'],'pending')
        doc=ready();doc['navigation']['localFinishes']=0
        self.assertEqual(classify(doc,BUILD)['state'],'wrong-origin')
        doc=ready();doc['navigation']['observerInstalled']=False
        self.assertEqual(classify(doc,BUILD)['state'],'wrong-origin')
        doc=ready();doc['navigation']['failures']=1
        self.assertEqual(classify(doc,BUILD)['state'],'startup-failure')
        doc=ready();doc['page']['originState']='foreign-document';doc['page']['originMismatch']=True
        self.assertEqual(classify(doc,BUILD)['state'],'wrong-origin')

    def test_png_orientation_not_inferred_from_javascript(self):
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'fixture.png';path.write_bytes(b'\x89PNG\r\n\x1a\n'+struct.pack('>I',13)+b'IHDR'+struct.pack('>II',1206,2622))
            self.assertEqual(screenshot_size(path),(1206,2622))
            path.write_bytes(b'not png');self.assertRaises(ValueError,screenshot_size,path)


class FramebufferCaptureTests(unittest.TestCase):
    @staticmethod
    def capture(pixels):
        return {'pixels': list(pixels), 'bytes': 80, 'sha256': 'raw-png-sha'}

    def test_exact_native_landscape_or_known_transposed_physical_framebuffer(self):
        first = ready(); after = copy.deepcopy(first); after['samples'] = 8; after['seconds'] = 16
        summary = classify(after, BUILD)
        direct = verify_capture(summary, after, self.capture((2700,1242)), BUILD, first, True)
        self.assertEqual(direct['state'], 'ready')
        self.assertEqual(direct['screenshotEncoding'], 'landscape-pixel-buffer')
        self.assertEqual(direct['screenshotCounterClockwiseRotationDegrees'], 0)
        swapped = verify_capture(summary, after, self.capture((1242,2700)), BUILD, first, True)
        self.assertEqual(swapped['state'], 'ready')
        self.assertEqual(swapped['screenshotEncoding'], 'portrait-physical-framebuffer-landscape-right')
        self.assertEqual(swapped['screenshotPixels'], [1242,2700])
        self.assertEqual(swapped['normalizedScreenshotPixels'], [2700,1242])
        self.assertEqual(swapped['screenshotSHA256'], 'raw-png-sha')
        self.assertEqual(swapped['screenshotCounterClockwiseRotationDegrees'], 90)
        unknown = verify_capture(summary, after, self.capture((1242,2700)), BUILD, first, False)
        self.assertEqual(unknown['state'], 'wrong-screenshot-orientation')
        no_before = verify_capture(summary, after, self.capture((1242,2700)), BUILD, None, True)
        self.assertEqual(no_before['state'], 'unmatched-screenshot-witness')

    def test_exact_dimensions_and_stable_ready_landscape_witnesses_remain_required(self):
        after = ready(); summary = classify(after,BUILD)
        for pixels in [(1242,2699),(1241,2700),(2701,1242),(1800,828),(1206,2622),(2700,1243)]:
            with self.subTest(pixels=pixels):
                self.assertEqual(verify_capture(summary,after,self.capture(pixels),BUILD,ready(),True)['state'],'wrong-screenshot-dimensions')
        for mutate in [
            lambda d:d['native'].update(landscape=False),
            lambda d:d['page']['viewport'].update(width=414,height=900),
            lambda d:d['native'].update(width=414,height=900),
            lambda d:d['page']['viewport'].update(dpr=2),
            lambda d:d['page']['viewport'].update(scale=1.005),
            lambda d:d['page']['report'].update(draws=0),
            lambda d:d['page']['report'].update(build='other'),
            lambda d:d['page']['assets']['road.wasm'].update(state='error'),
            lambda d:d.update(seconds=18,samples=10),
        ]:
            first=ready();mutate(first)
            with self.subTest(first=first):
                self.assertEqual(verify_capture(summary,after,self.capture((1242,2700)),BUILD,first,True)['state'], 'unmatched-screenshot-witness')
        # CSS/native mismatch is not repaired by noticing a landscape PNG.
        for mutate in [lambda d:d['native'].update(width=899), lambda d:d['page']['viewport'].update(scale=1.005),
                       lambda d:d['page']['viewport'].update(dpr=True),lambda d:d['page']['viewport'].pop('dpr')]:
            doc=ready();mutate(doc)
            self.assertEqual(verify_capture(classify(doc,BUILD),doc,self.capture((1242,2700)),BUILD,ready(),True)['state'],'wrong-screenshot-dimensions')

    def test_portrait_or_failed_actual_game_never_receives_capture_exception(self):
        for mutate, expected in [
            (lambda d:d['native'].update(landscape=False),'waiting-landscape'),
            (lambda d:d['page']['report'].update(draws=0),'pending'),
            (lambda d:d['page']['report'].update(lost=True),'graphics-lost'),
            (lambda d:d['native'].update(statusHidden=False),'status-bar-visible'),
            (lambda d:d['page']['headers'][-1].update(right=890),'unsafe-header'),
            (lambda d:d['page']['assets']['zxc.webp'].update(state='error'),'resource-failure'),
            (lambda d:d['page']['report'].update(build='old'),'wrong-build'),
        ]:
            doc=ready();mutate(doc)
            self.assertEqual(verify_capture(classify(doc,BUILD),doc,self.capture((1242,2700)),BUILD,ready(),True)['state'],expected)

    def test_complete_png_crc_and_raw_hash_without_rewriting(self):
        def chunk(name, data):
            payload=name+data
            return struct.pack('>I',len(data))+payload+struct.pack('>I',zlib.crc32(payload)&0xffffffff)
        w,h=2,3
        raw=(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+
             chunk(b'IDAT',zlib.compress(bytes(h*(1+w*4))))+chunk(b'IEND',b''))
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'fixture.png';path.write_bytes(raw)
            evidence=screenshot_evidence(path)
            self.assertEqual(evidence,{'pixels':[2,3],'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)})
            self.assertEqual(path.read_bytes(),raw)
            for broken in [raw[:-1],raw[:24],raw+b'extra',raw[:30]+bytes([raw[30]^1])+raw[31:]]:
                path.write_bytes(broken)
                with self.assertRaises(ValueError):screenshot_evidence(path)


class ConfigAuditTests(unittest.TestCase):
    def test_only_exact_builtin_system_bars_config(self):
        conf=json.loads(Path(__file__).with_name('capacitor.config.json').read_text())
        conf['packageClassList']=[]  # generated Capacitor config evidence
        verify_wrapper_config(conf)
        for mutate in [
            lambda c:c.pop('plugins'),
            lambda c:c['plugins']['SystemBars'].update(hidden=False),
            lambda c:c['plugins']['SystemBars'].update(hidden=1),
            lambda c:c['plugins']['SystemBars'].update(animation='FADE'),
            lambda c:c['plugins'].update(CapacitorHttp={'enabled':True}),
            lambda c:c['plugins'].update(Unknown={'enabled':True}),
            lambda c:c.update(server={'url':'https://example.invalid'}),
            lambda c:c.update(packageClassList=['NewPlugin']),
            lambda c:c.update(appId='changed'),
            lambda c:c['ios'].update(contentInset='always'),
        ]:
            doc=copy.deepcopy(conf);mutate(doc)
            with self.assertRaises(ValueError): verify_wrapper_config(doc)

    def test_debug_witness_compile_guard_and_release_controller(self):
        root=Path(__file__).parent
        source=(root/'SimulatorSmoke.swift').read_text()
        self.assertIn('#if DEBUG && targetEnvironment(simulator)',source[:250])
        self.assertTrue(source.rstrip().endswith('#endif'))
        from prepare_diagnostics import patch_scene
        self.assertIn('prepare_diagnostics.py', (root/'prepare.sh').read_text())
        generated=patch_scene('        window?.rootViewController = CAPBridgeViewController()\n', root)
        self.assertIn('#if DEBUG && targetEnvironment(simulator)', generated)
        self.assertIn('if ProcessInfo.processInfo.environment["HIGHWAY_WRAPPER_SMOKE"] == "1"',generated)
        self.assertIn('#else\n        window?.rootViewController = HighwayDiagnosticController()\n#endif',generated)


if __name__ == '__main__':
    unittest.main()
