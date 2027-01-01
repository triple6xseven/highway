"""Exact same-bundle unsigned replacement, no resource changes. No approval from source plan."""
from pathlib import Path
import hashlib,importlib.util,json,plistlib,re,sys,zipfile
HERE=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
util=HERE.parent/'city-product-55-packaging'/'package54.py'
assert sha(util.read_bytes())=='3e63db7f8217c4a79ffab1e58e4a1d6c4d87302a54bd65899d5d406762863470'
spec=importlib.util.spec_from_file_location('verified_donor_util',util);base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
GRAPH='e34fae5923447e54daab317cdb770c4b4b34644c077fde90dcf01652cf5e4805'
LINK_SOURCE='188613b0ec92c7845b1d75ef1ccf6fafed9cd205'
GLOW_SOURCE='3a0e9d60fa79d6c1aa6bc292e233f56e8e1487a7'
DONOR='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1'
DONOR_SOURCE='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0'
DONOR_GRAPH='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
DONOR_LEAVES='20c325bca4f410b1873dc6e82c0139e045092bd26458d4445176ac0873179ede'
INVENTORY='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
VERSION='0.1.28';BUILD='59';NAME='Highway-Native-Lab-0.1.28-build59-health-glow-unsigned.ipa'
def verify_graph(g):
 f={p.name:sha(p.read_bytes()) for p in g.iterdir()};assert len(f)==344 and sha(base.canonical(f))==GRAPH
def donor(path):
 assert sha(path.read_bytes())==DONOR
 infos,data=base.read(path,122);p=plistlib.loads(data[base.PLIST]);m=json.loads(data[base.INNER])
 assert sha(base.canonical({k:{'size':len(v),'sha256':sha(v)} for k,v in data.items()}))==DONOR_LEAVES
 assert p['CFBundleVersion']==m['build']=='58' and p['CFBundleShortVersionString']==m['version']=='0.1.27' and p['MinimumOSVersion']=='16.0'
 assert p['CFBundleIdentifier']==m['bundle_id']=='io.github.triple6xseven.highway.nativeprototype'
 assert p['HighwaySourceRevision']==p['HighwayNativeSourceRevision']==m['source']==DONOR_SOURCE
 assert m['source_graph_sha256']==DONOR_GRAPH and m['expanded_city_physical_scope']==48
 assert len(m['resources'])==100 and m['resource_inventory_sha256']==sha(base.canonical(m['resources']))==INVENTORY
 assert all(sha(data[base.PREFIX+k])==v['sha256'] and len(data[base.PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert sha(data[base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==WAVE
 assert len(m['libraries'])==14 and sha(data[base.EXE])==m['executable_sha256']=='0dc221b41e063fbd47a7e0984df69334026f8d098381512550227bc77520732d'
 base.executable(data[base.EXE]);air=0
 for k,v in m['libraries'].items():
  b=data[base.PREFIX+k+'.metallib'];assert sha(b)==v;air+=base.metal(b)
 assert air==52 and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return infos,data,p,m,air
def plan(g,donorpath):
 verify_graph(g);d=donor(donorpath)
 print(f'BUILD59_PACKAGE_PLAN_PASS exactGraph={GRAPH} resources=100 leaves=122 libraries=14 unchangedResources=true noIPA=true')
 return d
def proof(receipt,pins,exe):
 q=json.loads(pins.read_bytes())
 assert set(q)=={'linkSourceRevision','glowVisualSourceRevision','linkArtifactSHA256','glowArtifactSHA256','executableSHA256','glowPixelReportSHA256','copyHealthArtifactSHA256'}
 assert q['linkSourceRevision']==LINK_SOURCE and q['glowVisualSourceRevision']==GLOW_SOURCE and all(re.fullmatch('[a-f0-9]{64}',v)for k,v in q.items()if not k.endswith('Revision'))
 assert q['executableSHA256']==sha(exe) and q['copyHealthArtifactSHA256']=='f1c8244752208092fde411ca48ed7c8bf8c9386cc4a165392f4180677d7d4e5d'
 e=json.loads(receipt.read_bytes())
 assert e==dict(q,approved=True,graphSHA256=GRAPH,waveArchiveSHA256=WAVE,appleSDK=True,actualGlowOffscreen=True,actualGlowSceneCommands=4,actualGlowPixelPairs=6,actualGlowStrictParity=True,originalGlowWordsExact=True,copyHealthSDK=True,physicalIPhone=False,displayPermitFabricated=False,productScope=48)
 return e
def assemble(g,donorpath,exe,out,receipt,pins):
 e=exe.read_bytes();base.executable(e);proven=proof(receipt,pins,e)
 infos,data,p,m,air=plan(g,donorpath);assert sha(e)!=m['executable_sha256']
 prior=dict(data);source=proven['linkSourceRevision']
 p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=source,HighwaySourceRevision=source)
 m.update(build=BUILD,version=VERSION,source=source,source_graph_sha256=GRAPH,executable_sha256=sha(e),expanded_city_physical_scope=48,
   mode='Same-bundle Native Lab candidate: unchanged 48 City districts, allocation-only glow emission and explicit local Copy log health and route stop trail; no physical-device qualification',
   runtime_verified=False,physical_device_verified=False,release_qualified=False,donor_ipa_sha256=DONOR)
 data.update({base.EXE:e,base.PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),base.INNER:base.pretty(m)})
 out.mkdir();ipa=out/NAME
 with zipfile.ZipFile(ipa,'w')as z:
  for i in infos:z.writestr(i,data[i.filename])
 _,actual=base.read(ipa,122);assert actual==data
 assert all(actual[k]==v for k,v in prior.items() if k not in (base.EXE,base.PLIST,base.INNER))
 ext=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=119)
 (out/'BUILD-MANIFEST.json').write_bytes(base.pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print('BUILD59_ASSEMBLED actualAppleReceipt=true unsigned=true physicalDevice=false sha='+ext['ipa_sha256'])
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='--check-plan':assert len(sys.argv)==4;plan(*map(Path,sys.argv[2:]))
 elif mode=='--assemble-qualified':assert len(sys.argv)==8;assemble(*map(Path,sys.argv[2:]))
 else:raise SystemExit('--check-plan GRAPH DONOR58 | --assemble-qualified GRAPH DONOR58 EXE OUT RECEIPT PINS')
