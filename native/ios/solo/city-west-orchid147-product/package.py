#!/usr/bin/env python3
"""Private unsigned build65, same app ID. Exact real Apple evidence; never release/sign/install."""
from pathlib import Path,PurePosixPath
import hashlib,json,plistlib,re,stat,struct,subprocess,sys,zipfile
assert __debug__
P='Payload/HighwayNative.app/';BUNDLE='io.github.triple6xseven.highway.nativeprototype';GRAPH='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def valid(n):p=PurePosixPath(n);return n==p.as_posix() and not p.is_absolute() and '\\' not in n and all(x not in ('','.','..')for x in p.parts)
def readzip(path):
 with zipfile.ZipFile(path) as z:
  infos=z.infolist();assert len({i.filename for i in infos})==len(infos) and all(i.filename.startswith(P) and valid(i.filename) and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and not i.flag_bits&1 for i in infos) and sum(i.file_size for i in infos)<250_000_000 and z.testzip() is None
  return {i.filename[len(P):]:z.read(i) for i in infos},{i.filename[len(P):]:i for i in infos}
def macho(raw):
 assert len(raw)>1_000_000;magic,cpu,sub,kind,count,extent,flags,res=struct.unpack_from('<8I',raw);assert magic==0xfeedfacf and cpu==0x0100000c and kind==2 and 32+extent<=len(raw)
 index=32;platforms=[]
 for _ in range(count):
  c,sz=struct.unpack_from('<II',raw,index);assert sz>=8 and index+sz<=32+extent and c!=0x1d
  if c==0x32:platforms.append(struct.unpack_from('<II',raw,index+8))
  index+=sz
 assert index==32+extent and platforms==[(2,0x00100000)]
def metal(raw):
 assert len(raw)>=88 and raw[:4]==b'MTLB' and struct.unpack_from('<Q',raw,16)[0]==len(raw) and struct.unpack_from('<HH',raw,12)==(16,0)
 builds=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',raw);assert builds and all(tuple(int(v or b'0')for v in x)==(16,0,0)for x in builds)
def preflight(donor,assets,scene,qualification,foundation,final_link):
 assert H(donor.read_bytes())=='fee2fc7f5d762d41e5dfa25b6d2c99ad09dd6a9e4dfbcb783e096c584accee57'
 old,infos=readzip(donor);assert len(old)==122 and not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision')for n in old)
 info=plistlib.loads(old['Info.plist']);manifest=json.loads(old['X44EngineeringBuildManifest.json']);assert info['CFBundleIdentifier']==manifest['bundle_id']==BUNDLE and info['CFBundleVersion']==manifest['build']=='60' and info['MinimumOSVersion']=='16.0'
 assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==manifest['source']=='dc9a18871a5c1e309b51377f7bb41771dbfd0f8b' and H(old['HighwayNative'])==manifest['executable_sha256']
 assert manifest['resource_inventory_sha256']==H(C(manifest['resources'])) and len(manifest['resources'])==100 and len(manifest['libraries'])==14
 for n,p in manifest['resources'].items():assert len(old[n])==p['bytes'] and H(old[n])==p['sha256']
 for n,h in manifest['libraries'].items():assert H(old[n+'.metallib'])==h;metal(old[n+'.metallib'])
 pins=json.loads((qualification/'RESOURCE-PINS.json').read_bytes());assert pins['sourceGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3' and len(pins['files'])==281
 westleaf='CityHeliosPhysicalAssetsX44/terrain-observed-west-orchid-147.json';assert westleaf not in pins['files'];pins['files'][westleaf]={'bytes':2719101,'sha256':'06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'}
 actual={p.relative_to(assets).as_posix():p for p in assets.rglob('*')if p.is_file()};assert set(actual)==set(pins['files']) and not any(p.is_symlink()for p in assets.rglob('*'))
 files={}
 for n,p in actual.items():raw=p.read_bytes();assert valid(n) and not n.endswith(('.ipa','.metallib')) and pins['files'][n]=={'bytes':len(raw),'sha256':H(raw)};files[n]=raw
 assert set(manifest['resources'])<=set(files) and all(old[n]==files[n]for n in manifest['resources'])
 assert all(n not in old or n in manifest['resources']for n in files)
 for n,h in [('PearlFullScenery.json','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:
  raw=(scene/n).read_bytes();assert H(raw)==h and n not in old and n not in files;files[n]=raw
 assert len(files)==285
 linkraw=(final_link/'LINK-RECEIPT.json').read_bytes();assert H(linkraw)=='5da845d7fc29c91688fa71cfa275c3e6347b13efa3a2543644fbb37dd371a28f';link=json.loads(linkraw);assert link['actualiPhoneOSLink'] and not link['productActivation'] and len(link['metalLibrarySHA256'])==14
 libs={}
 for n,h in link['metalLibrarySHA256'].items():
  p=final_link/(n+'.metallib');p=p if p.exists()else foundation/'product-link'/(n+'.metallib');raw=p.read_bytes();assert H(raw)==h;metal(raw);libs[n]=raw
 assert set(libs)&set(manifest['libraries'])=={'Player'}
 print('PEARL_IPA_AUTHENTIC_DONOR_RESOURCES_PASS old=100 combined=285 oldMetal=14 priorNewMetal=14',flush=True)
 return old,infos,info,manifest,files,libs
args=sys.argv[1:];planonly=bool(args and args[0]=='--plan');args=args[1:]if planonly else args
assert len(args)==(6 if planonly else 11)
donor,assets,scene,qualification,foundation,final_link=map(lambda p:Path(p).resolve(),args[:6]);old,infos,info,base,files,libs=preflight(donor,assets,scene,qualification,foundation,final_link)
if planonly:sys.exit(0)
link,bundle,ui,host,out=map(lambda p:Path(p).resolve(),args[6:]);assert not out.exists()
receipt=json.loads((link/'LINK-RECEIPT.json').read_bytes());assert receipt['sourceGraph']==GRAPH and receipt['sourceCount']==443 and receipt['actualAppleLink'] and receipt['unsigned'] and not receipt['physicalIPhone']
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes())+['HIGHWAY_NATIVE_PEARL_ROUTE','HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER','HIGHWAY_NATIVE_PRACTICE_PB']+['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SHAPED_CONTACT_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED'];assert receipt['flags']==flags and len(flags)==72
stock=json.loads(bundle.read_bytes());assert stock['graph']=='bd38ff13ace805a932e50d6d9e40ef4b19f4609a8510389577f0d963edebdce4' and stock['actualAppleMac'] and stock['actualMetal'] and stock['realStockZXC'] and not stock['physicalIPhone'] and stock['drive']['station']>=2500 and stock['commands']>=36
scope=receipt['inheritedStockOffscreenScope'];assert scope['sourceGraph']==stock['graph'] and scope['unchangedSourceCount']==76 and scope['originalProofSHA256']==H(bundle.read_bytes()) and set(scope['changedOwners'])==set(json.loads(Path(__file__).with_name('SOURCE-PLAN.json').read_bytes())['pbOwners'])|set(json.loads(Path(__file__).with_name('SOURCE-PLAN.json').read_bytes())['westOwners']) and not scope['actualDeviceDrawable']
gpu=receipt['inheritedWestActualPrivateGPU'];assert receipt['configuredProductScope']==147 and gpu['sourceGraph']=='ec0118be89b1ecef3ba165f6c358e0a5472282d6c7dc819a5999e40b514ae204' and gpu['receiptSHA256']=='87cbd457e1d873a2d0a998eea8829bda1b4c39dbb6dcb0fe3c04338d0416951b' and gpu['actualApple'] and gpu['actualGPU'] and gpu['privateFrames']==26 and not gpu['actualDeviceDrawable']
assert any(x['label']=='grid0' and x['tick']==0 and x['carDiff']>0 for x in stock['rows']);assert all(x['carDiff']>0 and x['environmentDiff']>100 for x in stock['rows'])
hostraw=host.read_bytes();hosttext=hostraw.decode();assert 'WEST147_SELECTED_PRODUCT_FACTORY_HOST_PASS product147=true actualDisplay=false' in hosttext and 'WEST147_REAL_STAGE_PASS route=west-three-orchid-final committed=11922' in hosttext and 'WEST147_REAL_STAGE_PASS route=west-stem-contact committed=11608' in hosttext and 'OBSERVED147_REAL_OTHER_STEM_REFUSAL_PASS matched=11563 exactOriginalCandidate1166=true noCommit=true' in hosttext
views=json.loads(ui.read_bytes());assert views['graph']==GRAPH and views['sourceCount']==443 and views['actualUIKitSimulator'] and views['foregroundActive'] and views['ok'] and not views['actualStage'] and not views['physicalIPhone'] and not views['productAppStarted'] and views['suites']['menu']>=120 and views['suites']['practicePB']>=20_000 and views['suites']['productMap147']>=20 and views['suites']['worldMapRide']>=75
exe=(link/'HighwayNative').read_bytes();assert H(exe)==receipt['executableSHA256'] and len(exe)==receipt['executableBytes'];macho(exe)
pearl=(link/'PearlScene.metallib').read_bytes();metal(pearl);assert H(pearl)==receipt['additionalResources']['PearlScene.metallib']['sha256'];libs['PearlScene']=pearl
source=subprocess.check_output(['git','-C',str(Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',source)
assert receipt['sourceRevision']==views['sourceRevision']==views['witnessRevision']==source and views['pearlShaderSHA256']==H(pearl) and views['priorLibraryReceiptSHA256']==H((final_link/'LINK-RECEIPT.json').read_bytes())
meta=dict(info);meta.update(CFBundleVersion='65',CFBundleShortVersionString='0.1.34',HighwayNativeSourceRevision=source,HighwaySourceRevision=source)
assert set(meta)==set(info) and meta['CFBundleIdentifier']==BUNDLE
resource_inventory={n:{'bytes':len(b),'sha256':H(b)}for n,b in files.items()};library_inventory={**base['libraries'],**{n:H(b)for n,b in libs.items()}};assert len(library_inventory)==28
new={'schema':1,'build':'65','version':'0.1.34','bundle_id':BUNDLE,'source':source,'source_graph_sha256':GRAPH,'executable_sha256':H(exe),'donor_ipa_sha256':H(donor.read_bytes()),'resources':resource_inventory,'libraries':library_inventory,'resource_inventory_sha256':H(C(resource_inventory)),'product_flags':flags,'mode':'private unsigned engineering candidate, West Orchid147 + Pearl/PB','expanded_city_physical_scope':147,'inherited_west_actual_offscreen_scope':gpu,'actual_west147_map_uikit':True,'native_ride_log_receiver_enabled':base['native_ride_log_receiver_enabled'],'native_ride_log_server_qualification':base['native_ride_log_server_qualification'],'native_ride_log_server_readiness_sha256':base['native_ride_log_server_readiness_sha256'],'actual_apple_native_qualification':True,'physical_device_verified':False,'release_qualified':False,'runtime_verified':False,'actual_stock_offscreen':True,'inherited_stock_offscreen_scope':scope,'actual_local_practice_pb_uikit':True,'actual_uikit_view_fixture':True,'actual_device_drawable':False,'unsigned':True,'qualification_receipts':{'link':H((link/'LINK-RECEIPT.json').read_bytes()),'stock':H(bundle.read_bytes()),'uikit':H(ui.read_bytes()),'productHost':H(hostraw)}}
changes={'Info.plist':plistlib.dumps(meta,fmt=plistlib.FMT_BINARY),'HighwayNative':exe,'X44EngineeringBuildManifest.json':C(new),**files,**{n+'.metallib':b for n,b in libs.items()}}
expected={**old,**changes};assert {n for n in old if old[n]!=expected[n]}=={'Info.plist','HighwayNative','X44EngineeringBuildManifest.json','Player.metallib'}
out.mkdir();ipa=out/'Highway-Native-Lab-0.1.34-build65-west147-unsigned.ipa'
with zipfile.ZipFile(ipa,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6)as z:
 for n,b in expected.items():
  i=infos.get(n)
  if i is None:i=zipfile.ZipInfo(P+n,date_time=(2027,1,2,0,0,0));i.external_attr=0o100644<<16
  z.writestr(i,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
actual,actual_infos=readzip(ipa);assert actual==expected and all(actual_infos[n].external_attr==infos[n].external_attr for n in old) and all(actual_infos[n].external_attr>>16==0o100644 for n in set(actual)-set(old))
assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision')for n in actual);macho(actual['HighwayNative']);assert actual['Info.plist']==changes['Info.plist']
for n,h in library_inventory.items():assert H(actual[n+'.metallib'])==h;metal(actual[n+'.metallib'])
for n,q in resource_inventory.items():assert {'bytes':len(actual[n]),'sha256':H(actual[n])}==q
sha=H(ipa.read_bytes());(out/'BUILD-MANIFEST.json').write_bytes(C(new));(out/'SHA256SUMS.txt').write_text(sha+'  '+ipa.name+'\n');print('WEST147_PRIVATE_UNSIGNED_IPA_PASS',ipa.name,len(actual),len(resource_inventory),len(library_inventory),sha,'physicalIPhone=false releaseQualified=false',flush=True)
