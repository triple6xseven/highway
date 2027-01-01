"""One exact unsigned Native Lab replacement, additive 48 archive only.
Source-plan is available before Apple. Assembly needs independently pinned
actual iOS link and actual five-route Metal receipt; no signing or installation.
"""
from pathlib import Path
import hashlib, importlib.util, json, plistlib, re, sys, zipfile
HERE=Path(__file__).resolve().parent
recipe=HERE.parent/'city-product-55-packaging'/'package54.py'
def sha(b):return hashlib.sha256(b).hexdigest()
assert sha(recipe.read_bytes())=='3e63db7f8217c4a79ffab1e58e4a1d6c4d87302a54bd65899d5d406762863470'
spec=importlib.util.spec_from_file_location('verified_donor_util',recipe)
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
DONOR_SHA='3227752a6a85e43c9517a7f3c1a96b3ade146ae5627674f5c83936c03352871a'
DONOR_GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
DONOR_SOURCE='aad564dd14c359177c3554354b01b28f023a504d'
DONOR_INVENTORY='b51c6da2cde7ec939bec33192343a8dbbbb6d40a29c46c9798b8f6a5f6a09e9d'
WAVE_SHA='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
INVENTORY='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
WAVE=base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'
OLD41=base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json'
VERSION='0.1.26';BUILD='57'
NAME='Highway-Native-Lab-0.1.26-build57-city48-unsigned.ipa'
def verify_graph(graph):
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
 assert len(files)==344 and sha(base.canonical(files))==GRAPH
def donor(path):
 assert sha(path.read_bytes())==DONOR_SHA
 infos,data,p,m,air=None,None,None,None,0
 infos,data=base.read(path,121);p=plistlib.loads(data[base.PLIST]);m=json.loads(data[base.INNER])
 assert p['CFBundleVersion']==m['build']=='56' and p['CFBundleShortVersionString']==m['version']=='0.1.25' and p['MinimumOSVersion']=='16.0'
 assert p['CFBundleIdentifier']==m['bundle_id']=='io.github.triple6xseven.highway.nativeprototype'
 assert p['HighwaySourceRevision']==p['HighwayNativeSourceRevision']==m['source']==DONOR_SOURCE
 assert m['source_graph_sha256']==DONOR_GRAPH and m['expanded_city_physical_scope']==41
 assert len(m['resources'])==99 and m['resource_inventory_sha256']==sha(base.canonical(m['resources']))==DONOR_INVENTORY
 assert all(sha(data[base.PREFIX+k])==v['sha256'] and len(data[base.PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert len(m['libraries'])==14 and 'Tidal' in m['libraries']
 assert sha(data[base.EXE])==m['executable_sha256'];base.executable(data[base.EXE])
 for k,v in m['libraries'].items():
  b=data[base.PREFIX+k+'.metallib'];assert sha(b)==v;air+=base.metal(b)
 assert air==52 and WAVE not in data and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return infos,data,p,m,air
def archive(wave,old):
 b=wave.read_bytes();assert len(b)==970553 and sha(b)==WAVE_SHA
 a=json.loads(old);c=json.loads(b);assert a['schema']==8 and c['schema']==9
 assert [len(c[k]) for k in ('tiles','staticRecords','streetRecords')]==[48,194,1797]
 for k,field in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
  index={r[field]:r for r in c[k]};assert len(index)==len(c[k]) and all(index[r[field]]==r for r in a[k])
 assert sorted(set(r['id'] for r in c['tiles'])-set(r['id'] for r in a['tiles']))==[137,155,173,191,206,208,209]
 return b
def resources(manifest,b):
 r=dict(manifest['resources']);key=WAVE[len(base.PREFIX):]
 assert key not in r;r[key]={'bytes':len(b),'sha256':sha(b)}
 assert len(r)==100 and sha(base.canonical(r))==INVENTORY
 return r
def plan(graph,donor_path,wave):
 verify_graph(graph);infos,data,p,m,air=donor(donor_path)
 b=archive(wave,data[OLD41]);r=resources(m,b)
 print(f'ASHLEY_CITY_SCOPE48_PACKAGE_PLAN_PASS graph={GRAPH} inventory={INVENTORY} archive={WAVE_SHA} leaves=122 resources=100 oldLibraries=14 airTriples={air} sameBundleID=true noIPA=true')
 return infos,data,p,m,air,b,r
def evidence(receipt,exe,pins):
 # Pins are a separate source-reviewed document after actual Apple completion.
 # Missing, empty or unqualified pins must never authorize assembly.
 q=json.loads(pins.read_bytes());assert set(q)=={'linkSourceRevision','metalSourceRevision','linkArtifactSHA256','metalArtifactSHA256','executableSHA256','metalLogSHA256'}
 assert all(re.fullmatch('[a-f0-9]{40}' if k.endswith('Revision') else '[a-f0-9]{64}',v) for k,v in q.items())
 assert q['executableSHA256']==sha(exe)
 e=json.loads(receipt.read_bytes())
 expected=dict(q,approved=True,graphSHA256=GRAPH,waveArchiveSHA256=WAVE_SHA,appleSDK=True,actualOffscreenScope48=True,actualDefaultOrbitalRoutes=5,actualRouteTicks=20769,actualUrnHit3958Tick4279=True,displayPermitFabricated=False,physicalIPhone=False)
 assert e==expected,'explicit verified actual Apple link + five selected source routes receipt required'
 return e
def assemble(graph,donor_path,wave,exe,out,receipt,pins):
 e=exe.read_bytes();base.executable(e);proven=evidence(receipt,e,pins)
 infos,data,p,m,air,b,r=plan(graph,donor_path,wave);assert sha(e)!=m['executable_sha256']
 source=proven['linkSourceRevision']
 p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=source,HighwaySourceRevision=source)
 m.update(build=BUILD,version=VERSION,source=source,source_graph_sha256=GRAPH,executable_sha256=sha(e),expanded_city_physical_scope=48,
   mode='Same-bundle Native Lab candidate: 48 original City physical districts; explicitly qualified light-prop contacts only; limitations remain; no physical-device qualification',
   runtime_verified=False,physical_device_verified=False,release_qualified=False,resources=r,resource_inventory_sha256=INVENTORY,donor_ipa_sha256=DONOR_SHA)
 prior=dict(data);data.update({base.EXE:e,base.PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),base.INNER:base.pretty(m),WAVE:b})
 out.mkdir();ipa=out/NAME
 with zipfile.ZipFile(ipa,'w') as z:
  for i in infos:z.writestr(i,data[i.filename])
  i=zipfile.ZipInfo(WAVE);i.external_attr=0o100644<<16;i.create_system=3;i.compress_type=zipfile.ZIP_DEFLATED;z.writestr(i,b)
 _,actual=base.read(ipa,122);assert actual==data
 assert all(actual[k]==v for k,v in prior.items() if k not in (base.EXE,base.PLIST,base.INNER))
 ext=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=118)
 (out/'BUILD-MANIFEST.json').write_bytes(base.pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print('ASHLEY_CITY_SCOPE48_ASSEMBLED actualAppleReceipt=true unsigned=true physicalDevice=false sha='+ext['ipa_sha256'])
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='--check-plan':assert len(sys.argv)==5;plan(*map(Path,sys.argv[2:]))
 elif mode=='--assemble-qualified':assert len(sys.argv)==9;assemble(*map(Path,sys.argv[2:]))
 else:raise SystemExit('--check-plan GRAPH DONOR56 WAVE48 | --assemble-qualified GRAPH DONOR56 WAVE48 EXE OUT RECEIPT PINS')
