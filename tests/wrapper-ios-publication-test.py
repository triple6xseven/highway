#!/usr/bin/env python3
"""Hermetic negative controls for exact-run bundled IPA publication."""
import copy
import io
import json
from pathlib import Path
import sys
import struct
import zlib
import tempfile
import unittest
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/ios_wrapper_publication'))
import publish as p

SOURCE='a'*40
PREVIOUS='b'*40
OLD_NAME='Highway-Afterglow-WKWebView-9c9b605-fullscreen-r2-unsigned.ipa'
OLD_BLOB=b'prior bundled IPA'
NATIVE_BLOB=b'independent native IPA'
PRIOR=p.sha(OLD_BLOB)
NEW=b'new qualified IPA'
START='2026-12-28T05:30:00Z'
END='2026-12-28T05:35:00Z'
MID='2026-12-28T05:33:00Z'


def records():
    repo={'id':p.REPO_ID,'full_name':p.REPO}
    run={'id':123,'name':p.WORKFLOW_NAME,'workflow_id':p.WORKFLOW_ID,'path':p.WORKFLOW,'head_sha':SOURCE,'head_branch':p.BRANCH,
         'event':'push','status':'completed','conclusion':'success','run_attempt':1,'repository':repo,'head_repository':repo}
    def step(name,num):return {'name':name,'number':num,'status':'completed','conclusion':'success','started_at':START,'completed_at':END}
    jobs={'total_count':1,'jobs':[{'id':456,'name':'ios','run_id':123,'head_sha':SOURCE,'status':'completed','conclusion':'success','started_at':START,'completed_at':END,
                                'steps':[step(n,i+1) for i,n in enumerate(p.GATES[:4])]+[step('Run actions/upload-artifact@v4',5),step(p.GATES[-1],6),step('Run actions/upload-artifact@v4',7)]}]}
    def artifact(name,id):
        return {'name':name,'id':id,'size_in_bytes':1234,'expired':False,'created_at':MID,'updated_at':MID,'digest':'sha256:'+'1'*64,
                'workflow_run':{'id':123,'repository_id':p.REPO_ID,'head_repository_id':p.REPO_ID,'head_branch':p.BRANCH,'head_sha':SOURCE}}
    artifacts={'total_count':2,'artifacts':[artifact(p.source_artifact(SOURCE),1001),artifact('Highway-iPhone-Simulator-smoke',1002)]}
    return run,jobs,artifacts


def validate(r):return p.validate_metadata(*r,123,1,SOURCE)


def zipper(files):
    b=io.BytesIO()
    with zipfile.ZipFile(b,'w') as z:
        for n,v in files:z.writestr(n,v)
    return b.getvalue()


def receipt(meta):
    return {'schema':1,'candidate':meta,'qualification':p.QUALIFICATION,'game_sha':p.GAME,'game_tree':p.GAME_TREE,'spm_sha':p.SPM,
            'ipa_sha256':p.sha(NEW),'ipa_bytes':len(NEW),'bundle_audit_sha256':'5'*64,
            'simulator':{'landscape_sha256':'6'*64,'journal_sha256':'7'*64,'journal_events':10,'ready_samples':2,'web_asset_count':62}}


class MetadataTests(unittest.TestCase):
    def test_exact_run_and_artifacts(self):
        meta=validate(records());self.assertEqual(meta['artifacts']['device']['name'],p.source_artifact(SOURCE));self.assertEqual(meta['artifacts']['simulator']['id'],1002)
    def test_reject_incomplete_failed_fork_wrong_head_attempt_workflow(self):
        for key,value in [('status','in_progress'),('conclusion','failure'),('run_attempt',2),('head_sha','c'*40),('workflow_id',1234),('name','other'),('path','other'),('event','workflow_dispatch'),('head_branch','other')]:
            with self.subTest(key=key):
                r=records();r[0][key]=value
                with self.assertRaises(ValueError):validate(r)
        for key in ('repository','head_repository'):
            r=records();r[0][key]={'id':1,'full_name':'fork/highway'}
            with self.assertRaises(ValueError):validate(r)
    def test_reject_skipped_gates_fake_jobs_expired_or_replaced_artifacts(self):
        for name in p.GATES:
            r=records();next(s for s in r[1]['jobs'][0]['steps'] if s['name']==name)['conclusion']='skipped'
            with self.assertRaises(ValueError):validate(r)
        for key,value in [('expired',True),('digest',None),('created_at','2026-12-28T05:29:00Z'),('updated_at','2026-12-28T05:34:00Z'),('name','unexpected')]:
            r=records();r[2]['artifacts'][1][key]=value
            with self.assertRaises(ValueError):validate(r)
        r=records();r[2]['artifacts'][0]['workflow_run']['head_sha']='c'*40
        with self.assertRaises(ValueError):validate(r)
        r=records();r[2]['artifacts'][1]['id']=r[2]['artifacts'][0]['id']
        with self.assertRaises(ValueError):validate(r)
        r=records();r[1]['jobs'][0]['steps'].pop()
        with self.assertRaises(ValueError):validate(r)


class ArchiveTests(unittest.TestCase):
    def test_raw_zip_exact_official_digest_and_flat_members(self):
        blob=zipper([('one',b'1'),('two',b'2')]);self.assertEqual(p.zip_members(blob,{'one','two'}),{'one':b'1','two':b'2'})
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);(root/'artifact.zip').write_bytes(blob)
            self.assertEqual(p.raw_archive(root,p.sha(blob),len(blob)),blob)
            for digest,size in [('a'*64,len(blob)),(p.sha(blob),len(blob)+1)]:
                with self.assertRaises(ValueError):p.raw_archive(root,digest,size)
            (root/'other').write_bytes(b'x')
            with self.assertRaises(ValueError):p.raw_archive(root,p.sha(blob))
        for bad in [zipper([('../one',b'x'),('two',b'2')]),zipper([('one',b'x'),('two',b'2'),('extra',b'x')]),zipper([('one',b'x'),('ONE',b'x')])]:
            with self.assertRaises(ValueError):p.zip_members(bad,{'one','two'})
        self.assertEqual(len(p.web_assets()[1]),62)
    def test_duplicate_json_and_nonfinite_rejected(self):
        for raw in (b'{"a":1,"a":2}',b'{"a":NaN}'):
            with self.assertRaises(ValueError):p.parse_json(raw)
    def test_device_receipt_and_source_stamp_negative(self):
        files={p.versioned(SOURCE):b'not an ipa',p.DEVICE_SUMS:b'wrong'}
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError,'checksum'):p.audit_device(files,SOURCE,Path(d))
        files[p.DEVICE_SUMS]=f'{p.sha(files[p.versioned(SOURCE)])}  {p.versioned(SOURCE)}\n'.encode()
        files['SOURCE-REVISION.txt']=b'wrong\n'
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError,'source or framework'):p.audit_device(files,SOURCE,Path(d))
    def test_failed_runtime_witness_never_qualifies(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError,'never reached ready'):p.audit_simulator({'poll-result.txt':b'pending\n'},SOURCE,Path(d))

    def test_artifact_member_contract_uses_producer_checksum_name(self):
        names={p.versioned(SOURCE),p.DEVICE_SUMS,'SOURCE-REVISION.txt','SOURCE-TREE.txt','WRAPPER-REVISION.txt','CAPACITOR-SPM-REVISION.txt','WEB-ASSETS.sha256','BUNDLE-AUDIT.json'}
        device=zipper([(n,b'fixture') for n in names]);sim=zipper([(n,b'fixture') for n in p.SMOKE_FILES])
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);a=root/'device';b=root/'sim';a.mkdir();b.mkdir();(a/'archive.zip').write_bytes(device);(b/'archive.zip').write_bytes(sim)
            meta=validate(records());meta['artifacts']['device'].update(sha256=p.sha(device),bytes=len(device));meta['artifacts']['simulator'].update(sha256=p.sha(sim),bytes=len(sim))
            with self.assertRaisesRegex(ValueError,'checksum receipt'):p.qualify(meta,a,b,root/'out')
            self.assertFalse((root/'out').exists())

    def test_independent_simulator_journal_and_png_validation(self):
        # Synthetic ready witness/PNG, never evidence of a physical launch.
        assets={k:{'state':'ready','width':80,'height':60} for k in ('zxc.webp','ride-highway.webp','ride-city.webp','ride-touge.webp')}
        assets.update({'road.wasm':{'state':'ready','status':200,'head':'0061736d','bytes':2600},'islands.glb':{'state':'ready','status':200,'head':'676c5446','bytes':180000}})
        headers=[{'id':k,'left':700+i*40,'right':735+i*40,'top':16,'bottom':70} for i,k in enumerate(('partyInvite','menuVhs','sound','settings'))]
        inset={'top':0,'left':42,'right':42,'bottom':21}
        witness={'native':{'width':900,'height':414,'landscape':True,'statusHidden':True,'prefersStatusHidden':True,'safeInsets':inset,'windowInsets':inset},'samples':7,'seconds':14,
                 'page':{'origin':'capacitor://localhost','hidden':False,'report':{'build':p.GAME[:10],'phase':'menu','draws':145,'lost':False,'resolution':[1800,828]},
                 'viewport':{'width':900,'height':414,'scale':1,'dpr':3},'assets':assets,'eventsDisabled':False,'label':'Events',
                 'cards':[{'id':k,'background':'url("capacitor://localhost/'+v+'")','disabled':False} for k,v in (('arcade','ride-highway.webp'),('city','ride-city.webp'),('downhill','ride-touge.webp'))],
                 'headers':headers,'cssInsets':inset,'standalone':False}}
        def chunk(tag,data):
            x=tag+data;return struct.pack('>I',len(data))+x+struct.pack('>I',zlib.crc32(x)&0xffffffff)
        w,h=1242,2700
        png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(h*(1+w*4))))+chunk(b'IEND',b'')
        journal={'schema':1,'current':{'revision':{'game':p.GAME,'wrapper':SOURCE},'events':[{'ms':i,'kind':k}for i,k in enumerate(('launch','active','navigationPolicy','navigationStart','navigationFinish'))]+[{'ms':5,'kind':'thermal','value':0},{'ms':6,'kind':'webSample','web':{'status':'ready','phase':'menu','draws':21,'lost':False}}],'dropped':0}}
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);screen=root/'screen.png';screen.write_bytes(png)
            summary=p.smoke.verify_capture(p.smoke.classify(witness,p.GAME[:10]),witness,p.smoke.screenshot_evidence(screen),p.GAME[:10],witness,True)
            self.assertEqual(summary['state'],'ready')
            files={'witness-before-screenshot.json':p.json_bytes(witness),'witness.json':p.json_bytes(witness),'launch.png':png,'poll-result.txt':b'ready\n','result.json':p.json_bytes(summary),'wrapper-diagnostics.json':p.json_bytes(journal)}
            self.assertEqual(p.audit_simulator(files,SOURCE,root)['ready_samples'],1)
            bad=copy.deepcopy(journal);bad['current']['revision']['wrapper']='c'*40
            with self.assertRaises(ValueError):p.audit_simulator({**files,'wrapper-diagnostics.json':p.json_bytes(bad)},SOURCE,root)
            bad=copy.deepcopy(journal);bad['current']['events'][-1]['web']['peer']='private'
            with self.assertRaises(ValueError):p.audit_simulator({**files,'wrapper-diagnostics.json':p.json_bytes(bad)},SOURCE,root)
            with self.assertRaises(ValueError):p.audit_simulator({**files,'launch.png':png[:-1]},SOURCE,root)
            with self.assertRaises(ValueError):p.audit_simulator({**files,'result.json':p.json_bytes({**summary,'screenshotSHA256':'0'*64})},SOURCE,root)


class CompareSwapTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
        rows=f'| [prior]({OLD_NAME}) | Web source `{p.GAME}`; wrapper `{PREVIOUS}`. |\n| [native]({p.NATIVE}) | Unrelated native description. |\n'
        (self.root/p.README).write_text('# iOS\n'+p.LATEST_OLD+'\n\n'+p.TABLE+rows)
        (self.root/p.ALIAS).write_bytes(OLD_BLOB);(self.root/OLD_NAME).write_bytes(OLD_BLOB)
        (self.root/p.NATIVE).write_bytes(NATIVE_BLOB);(self.root/'older-native.ipa').write_bytes(NATIVE_BLOB)
        (self.root/p.SUMS).write_text(f'{PRIOR}  {OLD_NAME}\n{PRIOR}  {p.ALIAS}\n{p.sha(NATIVE_BLOB)}  {p.NATIVE}\n{p.sha(NATIVE_BLOB)}  older-native.ipa\n')
        self.meta=validate(records());self.qualified=receipt(self.meta)
        self.manifest=p.make_manifest(self.qualified,self.meta,NEW,PREVIOUS,PRIOR)
    def tearDown(self):self.temp.cleanup()
    def snapshot(self):return {f.name:f.read_bytes() for f in self.root.iterdir()}
    def test_normal_publish_immutable_history_native_and_retry(self):
        before=self.snapshot();self.assertTrue(p.prepare(self.root,NEW,self.manifest));after=self.snapshot()
        self.assertEqual(after[p.ALIAS],NEW);self.assertEqual(after[p.versioned(SOURCE)],NEW)
        self.assertEqual(after[p.NATIVE],before[p.NATIVE]);self.assertEqual(after[OLD_NAME],before[OLD_NAME]);self.assertEqual(after['older-native.ipa'],before['older-native.ipa'])
        self.assertIn(b'Unrelated native description.',after[p.README]);self.assertEqual(p.parse_sums(after[p.SUMS])[p.NATIVE],p.sha(NATIVE_BLOB))
        self.assertFalse(p.prepare(self.root,NEW,self.manifest));self.assertEqual(self.snapshot(),after)
        changed={**self.manifest,'previous_source_sha':'c'*40}
        with self.assertRaises(ValueError):p.prepare(self.root,NEW,changed)
        self.assertEqual(self.snapshot(),after)
    def test_reject_stale_alias_wrong_previous_source_overwrite_or_native_drift(self):
        for mutate in [lambda m:m.update(previous_source_sha='c'*40),lambda m:m.update(previous_ipa_sha256='1'*64)]:
            before=self.snapshot();m=copy.deepcopy(self.manifest);mutate(m)
            with self.assertRaises(ValueError):p.prepare(self.root,NEW,m)
            self.assertEqual(self.snapshot(),before)
        (self.root/p.versioned(SOURCE)).write_bytes(b'old immutable bytes');before=self.snapshot()
        with self.assertRaises(ValueError):p.prepare(self.root,NEW,self.manifest)
        self.assertEqual(self.snapshot(),before)
        (self.root/p.versioned(SOURCE)).unlink();(self.root/p.NATIVE).write_bytes(b'changed elsewhere');before=self.snapshot()
        with self.assertRaises(ValueError):p.prepare(self.root,NEW,self.manifest)
        self.assertEqual(self.snapshot(),before)
    def test_reject_normalized_receipt_mismatch(self):
        for k,v in [('qualification','wrong'),('ipa_sha256','1'*64),('game_tree','2'*40),('candidate',{})]:
            q={**self.qualified,k:v}
            with self.assertRaises(ValueError):p.make_manifest(q,self.meta,NEW,PREVIOUS,PRIOR)


if __name__=='__main__':unittest.main()
