#!/usr/bin/env python3
"""Private unsigned build68, same app ID. Exact real Apple evidence; never release/sign/install."""
from pathlib import Path,PurePosixPath
import hashlib,json,plistlib,re,stat,struct,subprocess,sys,zipfile
assert __debug__
P='Payload/HighwayNative.app/';BUNDLE='io.github.triple6xseven.highway.nativeprototype';GRAPH=json.loads(Path(__file__).with_name('GRAPH.json').read_bytes())['candidate']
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
 assert not re.search(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios[0-9]+\.[0-9]+(?:\.[0-9]+)?-simulator',raw)
 assert len(raw)>=88 and raw[:4]==b'MTLB' and struct.unpack_from('<Q',raw,16)[0]==len(raw) and struct.unpack_from('<HH',raw,12)==(16,0)
 builds=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',raw);assert builds and all(tuple(int(v or b'0')for v in x)==(16,0,0)for x in builds)
def preflight(donor,assets,scene,violetScene,qualification,foundation,final_link):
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
 for n,h in [('VioletFullScenery.json','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),('VioletFullScenery.bin','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),('VioletSourceAppearance.json','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf')]:
  raw=(violetScene/n).read_bytes();assert H(raw)==h and n not in old and n not in files;files[n]=raw
 assert len(files)==288
 linkraw=(final_link/'LINK-RECEIPT.json').read_bytes();assert H(linkraw)=='5da845d7fc29c91688fa71cfa275c3e6347b13efa3a2543644fbb37dd371a28f';link=json.loads(linkraw);assert link['actualiPhoneOSLink'] and not link['productActivation'] and len(link['metalLibrarySHA256'])==14
 libs={}
 for n,h in link['metalLibrarySHA256'].items():
  p=final_link/(n+'.metallib');p=p if p.exists()else foundation/'product-link'/(n+'.metallib');raw=p.read_bytes();assert H(raw)==h;metal(raw);libs[n]=raw
 assert set(libs)&set(manifest['libraries'])=={'Player'}
 print('VIOLET_IPA_AUTHENTIC_DONOR_RESOURCES_PASS old=100 combined=288 oldMetal=14 priorNewMetal=14',flush=True)
 return old,infos,info,manifest,files,libs
args=sys.argv[1:];planonly=bool(args and args[0]=='--plan');args=args[1:]if planonly else args
assert len(args)==(7 if planonly else 12)
donor,assets,scene,violetScene,qualification,foundation,final_link=map(lambda p:Path(p).resolve(),args[:7]);old,infos,info,base,files,libs=preflight(donor,assets,scene,violetScene,qualification,foundation,final_link)
if planonly:sys.exit(0)
link,bundle,ui,host,out=map(lambda p:Path(p).resolve(),args[7:]);assert not out.exists()
receipt=json.loads((link/'LINK-RECEIPT.json').read_bytes());assert receipt['sourceGraph']==GRAPH and receipt['sourceCount']==453 and receipt['actualAppleLink'] and receipt['unsigned'] and not receipt['physicalIPhone']
flags=json.loads(Path(__file__).with_name('PRODUCT-FLAGS.json').read_bytes());assert receipt['flags']==flags and len(flags)==77
stock=json.loads(bundle.read_bytes());assert stock['graph']=='05e27495d3e1fc12595396423a2c6eac2274031c1d498f74bc1dcdcba273ee44' and stock['actualAppleMac'] and stock['actualMetal'] and stock['realStockZXC'] and not stock['physicalIPhone'] and stock['drive']['ticks']==12866 and stock['drive']['station']>=2500 and stock['commands']>=36
scope=receipt['stockOffscreen'];assert scope['sourceGraph']==stock['graph'] and scope['baseSourceCount']==83 and scope['inheritedFromBuild66'] and scope['unchangedSourceCount']==70 and scope['receiptSHA256']==H(bundle.read_bytes()) and scope['actualAppleGPU'] and not scope['physicalIPhone']
gpu=receipt['citySelectedFirstFrame'];assert gpu['sourceGraph']=='2d0a7d14156dc286fa2af167e0857009cf4fe13138f05210c45aa32dc5f30970' and gpu['actualAppleGPU'] and not gpu['physicalIPhone'] and not gpu['actualPresentation']
assert any(x['label']=='grid0' and x['tick']==0 and x['carDiff']>0 for x in stock['rows']);assert all(x['carDiff']>0 and x['environmentDiff']>100 for x in stock['rows'])
hostraw=host.read_bytes();hostProof=json.loads(hostraw);assert H(hostraw)==receipt['combinedHostSHA256'] and hostProof['sourceGraph']==GRAPH and all(hostProof[k] for k in ('allSevenPB','actualTrialsHost','digitalTrialTouch')) and hostProof['originalTrialTicks']==207999 and hostProof['originalAttackReplays']==12 and hostProof['originalSlideCases']==5 and receipt['actualTrialSourceHost'] and receipt['actualTrialTouchHost']
views=json.loads(ui.read_bytes());assert views['graph']==GRAPH and views['sourceCount']==453 and views['actualUIKitSimulator'] and views['foregroundActive'] and views['ok'] and views['actualStage'] and not views['physicalIPhone'] and not views['productAppStarted'] and views['suites']['menu']>=130 and views['suites']['practicePB']>=20_000 and views['suites']['practicePBViolet']>=25000 and views['suites']['productMap147']>=20 and views['suites']['worldMapRide']>=75 and views['suites']['trialResult']>=10 and views['suites']['ghostStage']>=18 and not views['actualMetalDisplayedFrame'] and not views['physicalTouch']
exe=(link/'HighwayNative').read_bytes();assert H(exe)==receipt['executableSHA256'] and len(exe)==receipt['executableBytes'];macho(exe)
for name in ['PearlScene','VioletScene','DownhillGhost']:
 raw=(link/(name+'.metallib')).read_bytes();metal(raw);assert H(raw)==receipt['libraries'][name]['sha256'];libs[name]=raw
pearl=libs['PearlScene'];violet=libs['VioletScene'];ghost=libs['DownhillGhost']
source=subprocess.check_output(['git','-C',str(Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',source)
assert receipt['sourceRevision']==views['sourceRevision']==views['witnessRevision']==source and views['pearlShaderSHA256']==H(pearl) and views['priorLibraryReceiptSHA256']==H((final_link/'LINK-RECEIPT.json').read_bytes())
assert views['violetSimulatorLibrarySHA256']==receipt['simulatorLibraries']['VioletScene'] and receipt['simulatorLibraries']['VioletScene']!=H(violet) and receipt['libraries']['VioletScene']['shaderSHA256']=='24354851ebe536b74dd73d43f6148108bb117712bc827e36eca78e43fd426144'
assert views['ghostSimulatorLibrarySHA256']==receipt['simulatorLibraries']['DownhillGhost'] and receipt['simulatorLibraries']['DownhillGhost']!=H(ghost) and views['stockSimulatorLibrarySHA256']==receipt['simulatorLibraries']['default']
assert receipt['libraries']['DownhillGhost']['shaderSHA256']=='90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21'
assert receipt['ghostGPU']['actualMetal'] and receipt['ghostGPU']['routes']==5 and receipt['ghostGPU']['commands']==90 and receipt['ghostGPU']['sameSelectedSourceInputs']==89
assert receipt['city1166GPU']['sourceGraph']==GRAPH and receipt['city1166GPU']['actualGPU'] and receipt['city1166GPU']['frames']==29 and not receipt['city1166GPU']['drawablePresented']
assert hostProof['fullGhostTouch'] and hostProof['ghostCommittedTicks']==12827 and hostProof['nativeGhostNegativeReplays']==4 and hostProof['city1166Host']
meta=dict(info);meta.update(CFBundleVersion='68',CFBundleShortVersionString='0.1.37',HighwayNativeSourceRevision=source,HighwaySourceRevision=source)
assert set(meta)==set(info) and meta['CFBundleIdentifier']==BUNDLE
resource_inventory={n:{'bytes':len(b),'sha256':H(b)}for n,b in files.items()};library_inventory={**base['libraries'],**{n:H(b)for n,b in libs.items()}};assert len(library_inventory)==30
new={'schema':1,'build':'68','version':'0.1.37','bundle_id':BUNDLE,'source':source,'source_graph_sha256':GRAPH,'executable_sha256':H(exe),'donor_ipa_sha256':H(donor.read_bytes()),'resources':resource_inventory,'libraries':library_inventory,'resource_inventory_sha256':H(C(resource_inventory)),'product_flags':flags,'mode':'private unsigned engineering candidate, local Time Attack ghost + five downhill routes + West147 orchid1166','expanded_city_physical_scope':147,'actual_city_selected_first_frame_scope':gpu,'actual_west147_map_uikit':True,'native_ride_log_receiver_enabled':base['native_ride_log_receiver_enabled'],'native_ride_log_server_qualification':base['native_ride_log_server_qualification'],'native_ride_log_server_readiness_sha256':base['native_ride_log_server_readiness_sha256'],'actual_apple_native_qualification':True,'physical_device_verified':False,'release_qualified':False,'runtime_verified':False,'actual_stock_offscreen':True,'stock_offscreen_inherited_build66':True,'actual_original_mountain_trials_host':True,'actual_mountain_trials_uikit':True,'mountain_trials_grounded_only':True,'mountain_trials_ghost_visual':True,'actual_ghost_stage_uikit':True,'actual_full_ghost_touch':True,'ghost_gpu_scope':receipt['ghostGPU'],'city1166_contact_qualified':True,'city1166_gpu_scope':receipt['city1166GPU'],'violet_stock_offscreen_scope':scope,'actual_local_practice_pb_uikit':True,'actual_violet_local_practice_pb_uikit':True,'actual_uikit_view_fixture':True,'actual_device_drawable':False,'tidal_physics_authority_unchanged':True,'city_receiver_local_classifier_compatibility':True,'unsigned':True,'qualification_receipts':{'link':H((link/'LINK-RECEIPT.json').read_bytes()),'stock':H(bundle.read_bytes()),'uikit':H(ui.read_bytes()),'productHost':H(hostraw),'diagnosticsLink':receipt['diagnosticsLinkSHA256'],'priorBuild67Link':receipt['priorBuild67LinkSHA256'],'priorBuild67UIKit':receipt['priorBuild67UIKitSHA256'],'ghostGPU':receipt['ghostGPU']['receiptSHA256'],'ghostSDK':receipt['ghostGPU']['sdkReceiptSHA256'],'city1166GPU':receipt['city1166GPU']['receiptSHA256']}}
changes={'Info.plist':plistlib.dumps(meta,fmt=plistlib.FMT_BINARY),'HighwayNative':exe,'X44EngineeringBuildManifest.json':C(new),**files,**{n+'.metallib':b for n,b in libs.items()}}
expected={**old,**changes};assert {n for n in old if old[n]!=expected[n]}=={'Info.plist','HighwayNative','X44EngineeringBuildManifest.json','Player.metallib'}
out.mkdir();ipa=out/'Highway-Native-Lab-0.1.37-build68-ghost-city1166-unsigned.ipa'
with zipfile.ZipFile(ipa,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6)as z:
 for n,b in expected.items():
  i=infos.get(n)
  if i is None:i=zipfile.ZipInfo(P+n,date_time=(2027,1,2,0,0,0));i.external_attr=0o100644<<16
  z.writestr(i,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
actual,actual_infos=readzip(ipa);assert actual==expected and all(actual_infos[n].external_attr==infos[n].external_attr for n in old) and all(actual_infos[n].external_attr>>16==0o100644 for n in set(actual)-set(old))
assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision')for n in actual);macho(actual['HighwayNative']);assert actual['Info.plist']==changes['Info.plist']
for n,h in library_inventory.items():assert H(actual[n+'.metallib'])==h;metal(actual[n+'.metallib'])
for n,q in resource_inventory.items():assert {'bytes':len(actual[n]),'sha256':H(actual[n])}==q
sha=H(ipa.read_bytes());(out/'BUILD-MANIFEST.json').write_bytes(C(new));(out/'SHA256SUMS.txt').write_text(sha+'  '+ipa.name+'\n');print('BUILD68_COMBINED_PRIVATE_UNSIGNED_IPA_PASS',ipa.name,len(actual),len(resource_inventory),len(library_inventory),sha,'physicalIPhone=false releaseQualified=false',flush=True)
