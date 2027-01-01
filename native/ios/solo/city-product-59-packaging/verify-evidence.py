#!/usr/bin/env python3
"""Approve only exact independently retrieved real link and strict actual glow proof, never a source plan."""
from pathlib import Path,PurePosixPath
import hashlib,json,subprocess,sys,zipfile
import package59 as p
H=lambda b:hashlib.sha256(b).hexdigest()
link,visual,pins,out=map(Path,sys.argv[1:]);assert not out.exists()
q=json.loads(pins.read_bytes());assert q['linkSourceRevision']==p.LINK_SOURCE and q['glowVisualSourceRevision']==p.GLOW_SOURCE
assert H(link.read_bytes())==q['linkArtifactSHA256'] and H(visual.read_bytes())==q['glowArtifactSHA256']
# Both official artifacts are independently obtained and pinned before invocation.
with zipfile.ZipFile(link) as z:
 assert len(z.namelist())==len(set(z.namelist()))==2 and z.testzip() is None
 assert set(z.namelist())=={'HighwayNative','LINK-RECEIPT.json'}
 exe=z.read('HighwayNative');r=json.loads(z.read('LINK-RECEIPT.json'))
 assert r['source']==p.LINK_SOURCE and r['graph']==p.GRAPH and r['sources']==344 and r['sdk']=='arm64-apple-ios16.0' and r['noIPA'] and r['productScope']==48 and r['newHealthGlowOwners']==3 and r['waveArchive']==p.WAVE
 assert r['executable_sha256']==q['executableSHA256']==H(exe);p.base.executable(exe)
 assert r['archive']=='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69' and r['northArchive']=='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
import tempfile
with tempfile.TemporaryDirectory(prefix='build59-actual-visual-') as name,zipfile.ZipFile(visual) as z:
 n=z.namelist();assert len(n)==len(set(n)) and z.testzip() is None
 assert all(not PurePosixPath(x).is_absolute() and '..' not in PurePosixPath(x).parts for x in n)
 z.extractall(name);tmp=Path(name);reports=list(tmp.rglob('ACTUAL-GLOW-PIXEL-RESULT.json'));assert len(reports)==1;v=reports[0];assert H(v.read_bytes())==q['glowPixelReportSHA256'];s=json.loads(v.read_bytes());assert s['passed'] and s['actualSceneCommands']==4 and len(s['pairs'])==6 and s['actualAppleMetal'] and s['actualOriginalSource'] and not s['actualDrawable'] and not s['physicalIPhone']
 plan=next(iter(v.parent.glob('PLAN.json')));assert H(plan.read_bytes())=='5715d859ea7ffac9c7f654447ce7f743759493d9a924f2c395ec2b2e679e9fb6'
 verifier=Path(__file__).resolve().parent.parent/'city-street-glow-apple-visual-57/verify-readbacks.py';assert H(verifier.read_bytes())=='32ea4e0287ddb55d270decab65926a75ac56f1419121d920d27c66c050ad8266'
 subprocess.run([sys.executable,'-B',str(verifier),str(v.parent)],check=True)
assert q['copyHealthArtifactSHA256']=='f1c8244752208092fde411ca48ed7c8bf8c9386cc4a165392f4180677d7d4e5d'
proof=dict(q,approved=True,graphSHA256=p.GRAPH,waveArchiveSHA256=p.WAVE,appleSDK=True,actualGlowOffscreen=True,actualGlowSceneCommands=4,actualGlowPixelPairs=6,actualGlowStrictParity=True,originalGlowWordsExact=True,copyHealthSDK=True,physicalIPhone=False,displayPermitFabricated=False,productScope=48)
out.write_text(json.dumps(proof,sort_keys=True,indent=2)+'\n');print('BUILD59_REAL_SDK_AND_STRICT_ACTUAL_GLOW_VERIFIED noIPA=true physicalDevice=false')
