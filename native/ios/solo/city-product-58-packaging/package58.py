"""Exact same-bundle unsigned replacement, no resource changes. No approval from source plan."""
from pathlib import Path
import hashlib,importlib.util,json,plistlib,re,sys,zipfile
HERE=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
util=HERE.parent/'city-product-55-packaging'/'package54.py'
assert sha(util.read_bytes())=='3e63db7f8217c4a79ffab1e58e4a1d6c4d87302a54bd65899d5d406762863470'
spec=importlib.util.spec_from_file_location('verified_donor_util',util);base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
GRAPH='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
METAL_GRAPH='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654'
MAC_PROJECTION='eb1b1128e28cbf15938743d1ebcfccdd913a93c45f9e888fae60b371294598f4'
LINK_SOURCE='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0'
METAL_SOURCE='df5ee9772b402cf54c10e2eb6e1881aa5371772f'
DONOR='c1fb88809365e5e47de96652d1ca8233ca2b5506f52acef434cb30e078186059'
DONOR_SOURCE='67ef016d5b295c76ed1037f563b6b9aea5fc4283'
DONOR_GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
DONOR_LEAVES='6921e6672e1b31b5bc2c5f4ab9d4bcc5f4d871d6a3a2079406b3c09ff66716c5'
INVENTORY='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
VERSION='0.1.27';BUILD='58';NAME='Highway-Native-Lab-0.1.27-build58-health-pose-unsigned.ipa'
def verify_graph(g):
 f={p.name:sha(p.read_bytes()) for p in g.iterdir()};assert len(f)==344 and sha(base.canonical(f))==GRAPH
def donor(path):
 assert sha(path.read_bytes())==DONOR
 infos,data=base.read(path,122);p=plistlib.loads(data[base.PLIST]);m=json.loads(data[base.INNER])
 assert sha(base.canonical({k:{'size':len(v),'sha256':sha(v)} for k,v in data.items()}))==DONOR_LEAVES
 assert p['CFBundleVersion']==m['build']=='57' and p['CFBundleShortVersionString']==m['version']=='0.1.26' and p['MinimumOSVersion']=='16.0'
 assert p['CFBundleIdentifier']==m['bundle_id']=='io.github.triple6xseven.highway.nativeprototype'
 assert p['HighwaySourceRevision']==p['HighwayNativeSourceRevision']==m['source']==DONOR_SOURCE
 assert m['source_graph_sha256']==DONOR_GRAPH and m['expanded_city_physical_scope']==48
 assert len(m['resources'])==100 and m['resource_inventory_sha256']==sha(base.canonical(m['resources']))==INVENTORY
 assert all(sha(data[base.PREFIX+k])==v['sha256'] and len(data[base.PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert sha(data[base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==WAVE
 assert len(m['libraries'])==14 and sha(data[base.EXE])==m['executable_sha256']=='32a2325f1f2237ee2ab627990e70c0e0cc2712896d78cb2d460fda301751e955'
 base.executable(data[base.EXE]);air=0
 for k,v in m['libraries'].items():
  b=data[base.PREFIX+k+'.metallib'];assert sha(b)==v;air+=base.metal(b)
 assert air==52 and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return infos,data,p,m,air
def plan(g,donorpath):
 verify_graph(g);d=donor(donorpath)
 print(f'BUILD58_PACKAGE_PLAN_PASS exactGraph={GRAPH} resources=100 leaves=122 libraries=14 unchangedResources=true noIPA=true')
 return d
def proof(receipt,pins,exe):
 q=json.loads(pins.read_bytes())
 assert set(q)=={'linkSourceRevision','metalSourceRevision','linkArtifactSHA256','metalArtifactSHA256','executableSHA256','metalLogSHA256'}
 assert q['linkSourceRevision']==LINK_SOURCE and q['metalSourceRevision']==METAL_SOURCE and all(re.fullmatch('[a-f0-9]{64}',v)for k,v in q.items()if not k.endswith('Revision'))
 assert q['executableSHA256']==sha(exe) and sha((HERE/'MAC-PROJECTION.json').read_bytes())==MAC_PROJECTION
 e=json.loads(receipt.read_bytes())
 assert e==dict(q,approved=True,graphSHA256=GRAPH,metalGraphSHA256=METAL_GRAPH,macProjectionSHA256=MAC_PROJECTION,waveArchiveSHA256=WAVE,appleSDK=True,actualOffscreenScope48=True,actualDefaultOrbitalRoutes=1,actualRouteTicks=2321,healthPoseOwners=7,displayPermitFabricated=False,physicalIPhone=False)
 return e
def assemble(g,donorpath,exe,out,receipt,pins):
 e=exe.read_bytes();base.executable(e);proven=proof(receipt,pins,e)
 infos,data,p,m,air=plan(g,donorpath);assert sha(e)!=m['executable_sha256']
 prior=dict(data);source=proven['linkSourceRevision']
 p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=source,HighwaySourceRevision=source)
 m.update(build=BUILD,version=VERSION,source=source,source_graph_sha256=GRAPH,executable_sha256=sha(e),expanded_city_physical_scope=48,
   mode='Same-bundle Native Lab candidate: unchanged 48 City districts, background drawable lifetime, bounded Tidal refusal evidence and pose validation; no physical-device qualification',
   runtime_verified=False,physical_device_verified=False,release_qualified=False,donor_ipa_sha256=DONOR)
 data.update({base.EXE:e,base.PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),base.INNER:base.pretty(m)})
 out.mkdir();ipa=out/NAME
 with zipfile.ZipFile(ipa,'w')as z:
  for i in infos:z.writestr(i,data[i.filename])
 _,actual=base.read(ipa,122);assert actual==data
 assert all(actual[k]==v for k,v in prior.items() if k not in (base.EXE,base.PLIST,base.INNER))
 ext=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=119)
 (out/'BUILD-MANIFEST.json').write_bytes(base.pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print('BUILD58_ASSEMBLED actualAppleReceipt=true unsigned=true physicalDevice=false sha='+ext['ipa_sha256'])
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='--check-plan':assert len(sys.argv)==4;plan(*map(Path,sys.argv[2:]))
 elif mode=='--assemble-qualified':assert len(sys.argv)==8;assemble(*map(Path,sys.argv[2:]))
 else:raise SystemExit('--check-plan GRAPH DONOR57 | --assemble-qualified GRAPH DONOR57 EXE OUT RECEIPT PINS')
