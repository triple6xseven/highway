"""Preserve authenticated Build54 IPA including the actual compiled Tidal
library. PLAN only until root explicitly approves after real Apple evidence.
No signing, installation, upload or publication.
"""
from pathlib import Path,PurePosixPath
import hashlib,json,plistlib,struct,stat,sys,zipfile,subprocess,re,importlib.util
HERE=Path(__file__).resolve().parent
recipe=HERE.parent/'city-product-55'/'verify-product.py'
assert hashlib.sha256(recipe.read_bytes()).hexdigest()=='85e88033e60bf98ebd769aa7c6b9e8273c024b5cfa114100245859cfa755af87'
spec=importlib.util.spec_from_file_location('scope39_verify',recipe)
utility=importlib.util.module_from_spec(spec);spec.loader.exec_module(utility)
PREFIX='Payload/HighwayNative.app/'
EXE=PREFIX+'HighwayNative';PLIST=PREFIX+'Info.plist';INNER=PREFIX+'X44EngineeringBuildManifest.json'
NORTH=PREFIX+utility.ARCHIVE_LEAF
DONOR_GRAPH='2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f'
OLD_INVENTORY='7140b010dc8a96028a460b3c79c74df82696cb125b7ce53b5f663e876c2b7bbe'
NEW_INVENTORY='2ef84c7eecd1c742fc80ce4fb65b9ef8cc260814a12e5ca33da6f3d7cc196d62'
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pretty(x):return (json.dumps(x,sort_keys=True,indent=2)+'\n').encode()
def read(path,count):
 with zipfile.ZipFile(path) as z:
  infos=z.infolist()
  assert len(infos)==len({i.filename for i in infos})==count
  assert all(i.filename.startswith(PREFIX) and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and '..' not in PurePosixPath(i.filename).parts for i in infos)
  assert z.testzip() is None
  return infos,{i.filename:z.read(i) for i in infos}
def executable(b):
 assert b[:4]==b'\xcf\xfa\xed\xfe'
 _,cpu,_,kind,n,extent,_,_=struct.unpack_from('<8I',b)
 assert cpu==0x100000c and kind==2 and 32+extent<=len(b)
 i=32;platforms=[]
 for _ in range(n):
  cmd,size=struct.unpack_from('<2I',b,i);assert size>=8 and i+size<=32+extent
  assert cmd!=0x1d,'unexpected code signature'
  if cmd==0x32:platforms.append(struct.unpack_from('<II',b,i+8))
  i+=size
 assert i==32+extent and platforms==[(2,0x100000)]
def metal(b):
 assert len(b)>=88 and b[:4]==b'MTLB' and struct.unpack_from('<Q',b,16)[0]==len(b)
 assert struct.unpack_from('<HH',b,12)==(16,0)
 ts=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
 assert ts and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in ts)
 return len(ts)
def donor(path,pinned_sha):
 # Integrator supplies the verified distribution SHA for this exact Build54
 # artifact, not a computed value from an unknown local file.
 assert re.fullmatch('[a-f0-9]{64}',pinned_sha) and sha(path.read_bytes())==pinned_sha
 infos,data=read(path,119)
 p=plistlib.loads(data[PLIST]);m=json.loads(data[INNER])
 assert p['CFBundleVersion']=='54' and p['CFBundleShortVersionString']=='0.1.23' and p['MinimumOSVersion']=='16.0'
 assert p['CFBundleIdentifier']==m['bundle_id']=='io.github.triple6xseven.highway.nativeprototype'
 assert m['build']=='54' and m['version']=='0.1.23' and m['source_graph_sha256']==DONOR_GRAPH
 assert m['source']==p['HighwaySourceRevision']==p['HighwayNativeSourceRevision'] and re.fullmatch('[a-f0-9]{40}',m['source'])
 assert m['resource_inventory_sha256']==sha(canonical(m['resources']))==OLD_INVENTORY and len(m['resources'])==97
 assert all(sha(data[PREFIX+k])==v['sha256'] and len(data[PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert len(m['libraries'])==14 and 'Tidal' in m['libraries']
 assert sha(data[EXE])==m['executable_sha256'];executable(data[EXE])
 air=0
 for k,v in m['libraries'].items():
  b=data[PREFIX+k+'.metallib'];assert sha(b)==v;air+=metal(b)
 assert NORTH not in data and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return infos,data,p,m,air
def plan(graph,donor_path,pinned_sha,new_archive):
 utility.verify_graph(graph);b=utility.archive_bytes(new_archive)
 infos,data,p,m,air=donor(donor_path,pinned_sha)
 old= json.loads(data[PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-38.json'])
 new=json.loads(b);prior={s['id'] for s in old['streetRecords']}
 assert new['staticRecords']==old['staticRecords'] and [t for t in new['tiles'] if t['id']!=115]==old['tiles']
 assert [s for s in new['streetRecords'] if s['id'] in prior]==old['streetRecords']
 resources=dict(m['resources']);resources[utility.ARCHIVE_LEAF]={'bytes':len(b),'sha256':sha(b)}
 assert len(resources)==98 and sha(canonical(resources))==NEW_INVENTORY
 print(f'ASHLEY_CITY_PRODUCT39_DONOR54_PLAN_PASS donor={pinned_sha} graph={utility.GRAPH} archive={utility.ARCHIVE_SHA} resourceInventorySHA={NEW_INVENTORY} plannedLeaves=120 plannedResources=98 oldLibraries=14 tidalUnchanged=true airTriples={air} sameBundleID=true noIPA=true')
 return infos,data,p,m,air,b,resources
def assemble(repo,graph,donor_path,pinned_sha,new_archive,exe,out,receipt):
 # Exact detached link-source commit and executable digest are part of
 # the root's independent qualification receipt, not merely a Mach-O check.
 head=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',head)
 e=exe.read_bytes();executable(e)
 evidence=json.loads(receipt.read_bytes())
 assert evidence=={'approved':True,'graphSHA256':utility.GRAPH,'archiveSHA256':utility.ARCHIVE_SHA,
                   'appleSDK':True,'actualOffscreenScope39':True,'actualDefaultOrbitalRoute':True,
                   'displayPermitFabricated':False,'physicalIPhone':False,
                   'linkSourceRevision':head,'executableSHA256':sha(e)},'explicit root qualification and exact link artifact required'
 infos,data,p,m,air,b,resources=plan(graph,donor_path,pinned_sha,new_archive)
 original=dict(data);oldPlist=dict(p);oldM=json.loads(data[INNER])
 assert sha(e)!=m['executable_sha256']
 p.update(CFBundleVersion=utility.BUILD,CFBundleShortVersionString=utility.VERSION,HighwayNativeSourceRevision=head,HighwaySourceRevision=head)
 m.update(build=utility.BUILD,version=utility.VERSION,source=head,source_graph_sha256=utility.GRAPH,executable_sha256=sha(e),expanded_city_physical_scope=39,
          mode='Same-bundle Native Lab candidate: exact 39-owner City including source owner115; limitations remain; no physical-device qualification',
          runtime_verified=False,physical_device_verified=False,release_qualified=False,resources=resources,
          resource_inventory_sha256=NEW_INVENTORY,donor_ipa_sha256=pinned_sha)
 data.update({EXE:e,PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),INNER:pretty(m),NORTH:b})
 out.mkdir()
 ipa=out/'Highway-Native-Lab-0.1.24-build55-city39-unsigned.ipa'
 with zipfile.ZipFile(ipa,'w') as z:
  for i in infos:z.writestr(i,data[i.filename])
  i=zipfile.ZipInfo(NORTH);i.external_attr=0o100644<<16;i.create_system=3;i.compress_type=zipfile.ZIP_DEFLATED;z.writestr(i,b)
 _,actual=read(ipa,120)
 assert set(actual)==set(original)|{NORTH}
 assert all(actual[k]==v for k,v in original.items() if k not in (EXE,PLIST,INNER))
 assert actual[NORTH]==b and sha(actual[NORTH])==utility.ARCHIVE_SHA
 np=plistlib.loads(actual[PLIST]);nm=json.loads(actual[INNER])
 assert np==p and nm==m
 assert all(np[k]==oldPlist[k] for k in oldPlist if k not in ('CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'))
 assert nm['libraries']==oldM['libraries'] and nm['metal_source_sha256']==oldM['metal_source_sha256']
 assert all(nm['resources'][k]==v for k,v in oldM['resources'].items()) and nm['resource_inventory_sha256']==sha(canonical(nm['resources']))==NEW_INVENTORY
 assert len(nm['resources'])==98 and sha(actual[EXE])==nm['executable_sha256']
 executable(actual[EXE])
 assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in actual)
 ext=dict(nm,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=116)
 (out/'BUILD-MANIFEST.json').write_bytes(pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print(f'ASHLEY_CITY_PRODUCT39_DONOR54_IPA_PASS build=55 version=0.1.24 retainedLeaves=116 resources=98 libraries=14 tidalUnchanged=true source={head} unsigned=true physicalDevice=false')
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='--check-plan':
  assert len(sys.argv)==6
  plan(Path(sys.argv[2]),Path(sys.argv[3]),sys.argv[4],Path(sys.argv[5]))
 elif mode=='--assemble-qualified':
  assert len(sys.argv)==10
  assemble(Path(sys.argv[2]),Path(sys.argv[3]),Path(sys.argv[4]),sys.argv[5],*map(Path,sys.argv[6:]))
 else:raise SystemExit('--check-plan GRAPH DONOR54 VERIFIED_SHA NORTH39 | --assemble-qualified REPO GRAPH DONOR54 VERIFIED_SHA NORTH39 EXE OUT RECEIPT')
