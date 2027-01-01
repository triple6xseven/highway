"""Plan/assemble one unsigned Native Lab IPA only after actual same-graph Apple gates."""
from pathlib import Path
import hashlib,importlib.util,json,plistlib,struct,subprocess,sys,zipfile
HERE=Path(__file__).resolve().parent
recipe=HERE.parent/'city-product-55-packaging'/'package54.py'
def sha(b):return hashlib.sha256(b).hexdigest()
assert sha(recipe.read_bytes())=='3e63db7f8217c4a79ffab1e58e4a1d6c4d87302a54bd65899d5d406762863470'
spec=importlib.util.spec_from_file_location('verified_donor54',recipe);base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
NORTH_SHA='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
ARCHIVE_SHA='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
LINK_SOURCE='aad564dd14c359177c3554354b01b28f023a504d'
METAL_SOURCE='45952bf585d99a5b60d69732a9eaf7dae35eb735'
DONOR_SHA='991117e4ddcbc87e34f6e465e39c82402d452822841e4a6cab466a88dbb6ed49'
INVENTORY='b51c6da2cde7ec939bec33192343a8dbbbb6d40a29c46c9798b8f6a5f6a09e9d'
NORTH=base.NORTH;COMBINED=base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json'
VERSION='0.1.25';BUILD='56'
def verify_graph(graph):
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
 assert len(files)==344 and sha(base.canonical(files))==GRAPH
def verify_archives(north,combined):
 n=north.read_bytes();c=combined.read_bytes()
 assert len(n)==777003 and sha(n)==NORTH_SHA and len(c)==821448 and sha(c)==ARCHIVE_SHA
 a,b=json.loads(n),json.loads(c)
 assert a['schema']==7 and b['schema']==8
 assert [len(b[k]) for k in ('tiles','staticRecords','streetRecords')]==[41,172,1519]
 for k,field in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
  index={r[field]:r for r in b[k]}
  assert len(index)==len(b[k]) and all(index[r[field]]==r for r in a[k])
 assert sorted(set(r['id'] for r in b['tiles'])-set(r['id'] for r in a['tiles']))==[172,205]
 return n,c
def resources(manifest,n,c):
 r=dict(manifest['resources'])
 for leaf,payload in [(NORTH,n),(COMBINED,c)]:
  key=leaf[len(base.PREFIX):];assert key not in r;r[key]={'bytes':len(payload),'sha256':sha(payload)}
 assert len(r)==99 and sha(base.canonical(r))==INVENTORY
 return r
def plan(graph,donor,north,combined):
 verify_graph(graph);n,c=verify_archives(north,combined)
 infos,data,p,m,air=base.donor(donor,DONOR_SHA)
 assert NORTH not in data and COMBINED not in data
 old=json.loads(data[base.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-38.json'])
 new=json.loads(n)
 for k,f in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
  idx={r[f]:r for r in new[k]};assert all(idx[r[f]]==r for r in old[k])
 r=resources(m,n,c)
 print(f'ASHLEY_CITY_SCOPE41_PACKAGE_PLAN_PASS graph={GRAPH} inventory={INVENTORY} archive={ARCHIVE_SHA} leaves=121 resources=99 oldLibraries=14 airTriples={air} sameBundleID=true noIPA=true')
 return infos,data,p,m,air,n,c,r
def evidence(receipt,exe):
 e=json.loads(receipt.read_bytes());expected={'approved':True,'graphSHA256':GRAPH,'northArchiveSHA256':NORTH_SHA,'archiveSHA256':ARCHIVE_SHA,
 'appleSDK':True,'actualOffscreenScope41':True,'actualDefaultOrbitalRoutes':3,'actualRouteTicks':14140,'displayPermitFabricated':False,'physicalIPhone':False,
 'linkSourceRevision':LINK_SOURCE,'metalSourceRevision':METAL_SOURCE,'executableSHA256':sha(exe)}
 assert e==expected,'explicit verified actual Apple link + actual selected scope41 routes receipt required'
 return e
def assemble(graph,donor,north,combined,exe,out,receipt):
 e=exe.read_bytes();base.executable(e);evidence(receipt,e)
 infos,data,p,m,air,n,c,r=plan(graph,donor,north,combined)
 assert sha(e)!=m['executable_sha256']
 p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=LINK_SOURCE,HighwaySourceRevision=LINK_SOURCE)
 m.update(build=BUILD,version=VERSION,source=LINK_SOURCE,source_graph_sha256=GRAPH,executable_sha256=sha(e),expanded_city_physical_scope=41,
  mode='Same-bundle Native Lab candidate: 41 original physical City owners including north115/east172/south205; limitations remain; no physical-device qualification',
  runtime_verified=False,physical_device_verified=False,release_qualified=False,resources=r,resource_inventory_sha256=INVENTORY,donor_ipa_sha256=DONOR_SHA)
 data.update({base.EXE:e,base.PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),base.INNER:base.pretty(m),NORTH:n,COMBINED:c})
 out.mkdir();ipa=out/'Highway-Native-Lab-0.1.25-build56-city41-unsigned.ipa'
 with zipfile.ZipFile(ipa,'w') as z:
  for i in infos:z.writestr(i,data[i.filename])
  for leaf,payload in [(NORTH,n),(COMBINED,c)]:
   i=zipfile.ZipInfo(leaf);i.external_attr=0o100644<<16;i.create_system=3;i.compress_type=zipfile.ZIP_DEFLATED;z.writestr(i,payload)
 _,actual=base.read(ipa,121);assert actual==data
 assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in actual)
 ext=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=116)
 (out/'BUILD-MANIFEST.json').write_bytes(base.pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print('ASHLEY_CITY_SCOPE41_ASSEMBLED actualAppleReceipt=true unsigned=true physicalDevice=false sha='+ext['ipa_sha256'])
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='--check-plan':assert len(sys.argv)==6;plan(*map(Path,sys.argv[2:]))
 elif mode=='--assemble-qualified':assert len(sys.argv)==9;assemble(*map(Path,sys.argv[2:]))
 else:raise SystemExit('--check-plan GRAPH DONOR54 NORTH39 COMBINED41 | --assemble-qualified GRAPH DONOR54 NORTH39 COMBINED41 EXE OUT RECEIPT')
