#!/usr/bin/env python3
"""Build61 exact diagnostic-only source/link preflight. No release or network."""
from pathlib import Path,PurePosixPath
import ast,hashlib,json,os,plistlib,re,stat,struct,subprocess,sys,zipfile
BASE='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
GRAPH='c1ae67cb614ed801071c7821eb522688d57ff8a1257371368e8ced0602c5d846'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
BASE_SOURCE='dc9a18871a5c1e309b51377f7bb41771dbfd0f8b'
DONOR='fee2fc7f5d762d41e5dfa25b6d2c99ad09dd6a9e4dfbcb783e096c584accee57'
DONOR_BYTES=19814436
DONOR_ZIP='d698b912f31504a0f86a3919f5a758b2c75deff35531b2c3d3fa8c0e53ff1408'
DONOR_LEAVES='df1fc5447f3a64b1effa1aeda3be7993bf1f09136933768a0981b7106546995c'
DONOR_EXE='ff9fc2a903cf36c8d11ff4e7b97ae19ce2bbc3fef710d2285233d7774c78a009'
DONOR_PLIST='7935b2fd6143bee9e12912884fb42dd6e577e98d5e3a95fdcbd585b6d8f019b9'
DONOR_MANIFEST='ea63bbc0a2665e65b36315c48cb11f6f412b6ac09345469d166d7d422aee0727'
DONOR_READINESS='79c77fba55947936e78f847f0ab438f75bdb3f3e491afd3a0841ef7347ae625f'
RESOURCES='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
WAVE48='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
PRIOR_LINK_ZIP='1223cf484eb28e708a3b0463c96f156bcac821ade61dd6acf85580602b62e33e'
PRIOR_JOB_LOG='b98450484c8f2c4c0474c5fbe68f44d95a578856f003434f3b4ffdf1ff579138'
PRIOR_RECEIPT='4c23ef789826730583ffca60d9d24b1f493820969e168d4121ab8aede19f3ca4'
COMBINED='4f5114c7a4be184ee34e1d5c8c451b337c5f74a50d9e255c699cf490cc3dcf07'
PRIOR_LINK_PLAN='e67401bbcec4af0ccf50896f17b0e8aaaeb98cc112d31d40ec8cac32f6fcf95c'
PRIOR_RECIPE='61f7856e06aaeb367e95de9e02e0e846efce945cc9a2fbf85770005d0110ada0'
SDK_HELPER='cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328'
SDK_ZIP='51ac47fb1253b84bcadc96be1e99a830f1e16d5d254e49d61f0a0b7a7746c2d9'
SDK_PLAN='9a5d436737cfc7b1b36bed0eb203f79d904b29d2d2d19c64380cca14b0039154'
SDK_RECEIPT='b7beefef559e1bb2fdc9758327b8c83f88bf491c5a5f6cb563e21caaad6e12ee'
SDK_SOURCE='a7e4ef2d157b88c71cf778d949734b7d6daceb5e'
OPTIN='1d2e08088e238d1717b8eca17596810448f20ce474f7c454dc229487340897d7'
TIMING='2d40bd904d2be87377ff7edc16b031dc9549c3e3bd9c3fdf85f671456c39d53a'
CTRL='CityAsterionProductController.swift'
CTRL_BEFORE='97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027'
CTRL_AFTER='7c89459e6cac37fba1d731a478de1ca2f9bf60526186aed067f094bde62c4aa1'
HELPER='cdce66dc5c8fab0b8bdf5375285b824a0911ebb6e4ed1d84a380afee42eabd25'
WIRE='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182'
GLOW='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
TIDAL='0469ed325ed360a578bb946a49a5383d4ef44a62ceb1b9f77ddb5d3c0275e666'
FLAG='HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW'
SERVER='359be53db41a687f5e4c7c645463ad1a95eb0a79fc987641ccb7cf5ee8f90362'
BUNDLE='io.github.triple6xseven.highway.nativeprototype'
ENABLE='HighwayNativeLogReceiverEnabled';VERSION='0.1.30';BUILD='61'
OLD_NAME='Highway-Native-Lab-0.1.29-build60-tidal-outskirts-unsigned.ipa'
NAME='Highway-Native-Lab-0.1.30-build61-city-shadow-diagnostic-unsigned.ipa'
PREFIX='Payload/HighwayNative.app/';EXE=PREFIX+'HighwayNative';PLIST=PREFIX+'Info.plist';INNER=PREFIX+'X44EngineeringBuildManifest.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pretty(x):return (json.dumps(x,sort_keys=True,indent=2)+'\n').encode()
def pin(p,s,size=None):
 assert p.is_file() and not p.is_symlink() and 0<p.stat().st_size<=35_000_000,p
 if size is not None:assert p.stat().st_size==size
 b=p.read_bytes();assert sha(b)==s,p;return b
def zipfiles(p,names=None,cap=100_000_000):
 assert p.is_file() and not p.is_symlink() and p.stat().st_size<=35_000_000
 with zipfile.ZipFile(p) as z:
  allfiles=z.infolist();nn=[i.filename for i in allfiles]
  assert len(nn)==len(set(nn)) and all(not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts and '\\' not in n for n in nn)
  assert all(not stat.S_ISLNK(i.external_attr>>16) and not i.flag_bits&1 and not i.is_dir() for i in allfiles)
  if names is not None:assert set(nn)==set(names),(nn,names)
  assert sum(i.file_size for i in allfiles)<=cap and z.testzip() is None
  return allfiles,{i.filename:z.read(i) for i in allfiles}
def executable(b):
 assert len(b)>1000000 and b[:4]==b'\xcf\xfa\xed\xfe'
 _,cpu,_,kind,n,extent,_,_=struct.unpack_from('<8I',b)
 assert cpu==0x100000c and kind==2 and 32+extent<=len(b)
 pos=32;platforms=[]
 for _ in range(n):
  assert pos+8<=32+extent;cmd,size=struct.unpack_from('<2I',b,pos);assert size>=8 and pos+size<=32+extent
  assert cmd!=0x1d,'unexpected code signature'
  if cmd==0x32:assert size>=24;platforms.append(struct.unpack_from('<II',b,pos+8))
  pos+=size
 assert pos==32+extent and platforms==[(2,0x100000)]
def metal(b):
 assert b[:4]==b'MTLB' and len(b)>=88 and struct.unpack_from('<Q',b,16)[0]==len(b) and struct.unpack_from('<HH',b,12)==(16,0)
 triples=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
 assert triples and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in triples)
 return len(triples)
def donor(p):
 pin(p,DONOR,DONOR_BYTES);infos,d=zipfiles(p)
 assert len(d)==122 and all(n.startswith(PREFIX) for n in d)
 assert sha(canon({k:{'size':len(v),'sha256':sha(v)} for k,v in d.items()}))==DONOR_LEAVES
 assert sha(d[PLIST])==DONOR_PLIST and sha(d[INNER])==DONOR_MANIFEST and sha(d[EXE])==DONOR_EXE
 info=plistlib.loads(d[PLIST]);m=json.loads(d[INNER])
 assert info['CFBundleIdentifier']==m['bundle_id']==BUNDLE and info['MinimumOSVersion']=='16.0'
 assert info['CFBundleVersion']==m['build']=='60' and info['CFBundleShortVersionString']==m['version']=='0.1.29'
 assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==m['source']==BASE_SOURCE
 assert info[ENABLE] is True and m['native_ride_log_receiver_enabled'] is True and m['native_ride_log_server_readiness_sha256']==DONOR_READINESS
 assert m['source_graph_sha256']==BASE and m['owner_source']==OWNER and m['tidal_actual_apple_artifact_sha256']==TIDAL and m['tidal_combined_graph_sha256']==COMBINED
 assert m['expanded_city_physical_scope']==48 and len(m['resources'])==100 and sha(canon(m['resources']))==m['resource_inventory_sha256']==RESOURCES
 assert all(sha(d[PREFIX+k])==v['sha256'] and len(d[PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert sha(d[PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==WAVE48
 assert not any('terrain-asterion-49' in n or '_CodeSignature' in n or n.endswith('embedded.mobileprovision') for n in d)
 assert len(m['libraries'])==14 and sum(metal(d[PREFIX+k+'.metallib']) for k,v in m['libraries'].items() if sha(d[PREFIX+k+'.metallib'])==v)==52
 assert all(sha(d[PREFIX+k+'.metallib'])==v for k,v in m['libraries'].items());executable(d[EXE])
 assert m['physical_device_verified'] is m['release_qualified'] is m['runtime_verified'] is False
 return infos,d,info,m
def published(z,p):
 pin(z,DONOR_ZIP,19256851);_,a=zipfiles(z,{OLD_NAME,'BUILD-MANIFEST.json','LINK-EVIDENCE.json','SHA256SUMS.txt'})
 assert a[OLD_NAME]==pin(p,DONOR,DONOR_BYTES)
def graph(p,n,digest):
 f={q.name:sha(q.read_bytes()) for q in p.iterdir() if q.is_file() and not q.is_symlink()}
 assert len(list(p.iterdir()))==len(f)==n and all(k.endswith('.swift') for k in f) and sha(canon(f))==digest
 return f
def check_graph(base,new):
 x,y=graph(base,345,BASE),graph(new,346,GRAPH)
 assert set(y)==set(x)|{'CityLateFrameShadow.swift'} and [k for k in x if x[k]!=y[k]]==[CTRL]
 assert (x[CTRL],y[CTRL],y['CityLateFrameShadow.swift'])==(CTRL_BEFORE,CTRL_AFTER,HELPER)
 assert y['NativeRideLogSend.swift']==WIRE and y['CityX44StreetPlacements.swift']==GLOW
 assert y['TidalDistrictMesh.swift']=='1d000e039601a783e36c9bcbb177fb3d20b1180f3212995bc6faaaeadb2d9ce7'
 assert y['TidalSportSession.swift']=='0f240ab1f6f13959fa9f3059d5bad7a14bc62f4b4a9d226afbc477f95decf0ec'
 assert y['TidalWorldSurface.swift']=='86a3648cb7fc76e50a8c20d48b20b0b388bb829821e350a93978d2bbd903b983'
 assert [q.name for q in new.iterdir() if re.search(rb'(?m)^@main\b',q.read_bytes())]==['UnifiedNativeModeApplication.swift']
def evidence(link,job,shadow):
 pin(link,PRIOR_LINK_ZIP,3962103);pin(job,PRIOR_JOB_LOG);pin(shadow,SDK_ZIP,6959)
 _,l=zipfiles(link,{'linked60/HighwayNative','linked60/LINK-RECEIPT.json','combined60.json','plan60/LINK-PLAN.json','plan60/APPLE-COMPILER-RECIPE.swift-python.txt'})
 assert sha(l['linked60/HighwayNative'])==DONOR_EXE;executable(l['linked60/HighwayNative'])
 assert sha(l['linked60/LINK-RECEIPT.json'])==PRIOR_RECEIPT and sha(l['combined60.json'])==COMBINED
 assert sha(l['plan60/LINK-PLAN.json'])==PRIOR_LINK_PLAN and sha(l['plan60/APPLE-COMPILER-RECIPE.swift-python.txt'])==PRIOR_RECIPE
 log=job.read_text().splitlines();lines=[re.sub(r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z ','',v)for v in log]
 assert lines.count('ASHLEY_TIDAL_HEALTH_SEND_IPHONEOS_LINK_PASS inputs=345 app=HighwayNative target=arm64-apple-ios16.0')==1
 assert lines.count('TIDAL_HEALTH_LOG_AUTHENTIC_APPLE_EVIDENCE_PASS rawFiles=20 physicalDevice=false')==1 and not any('##[error]' in v for v in lines)
 p=json.loads(l['plan60/LINK-PLAN.json']);assert p['graph']==BASE and p['sources']==345 and p['target']=='arm64-apple-ios16.0'
 names={'optin-graph.json','shadow-plan/SDK-PLAN.json','shadow-negative.log','shadow-host.log','shadow-sdk-evidence/SDK-TYPECHECK.json','shadow-sdk-evidence/flagOff-iphoneos-typecheck.log','shadow-sdk-evidence/flagOn-iphoneos-typecheck.log'}
 _,s=zipfiles(shadow,names,100_000)
 assert sha(s['optin-graph.json'])==OPTIN and sha(s['shadow-plan/SDK-PLAN.json'])==SDK_PLAN and sha(s['shadow-sdk-evidence/SDK-TYPECHECK.json'])==SDK_RECEIPT
 assert sha(s['shadow-host.log'])=='8118826c4a94eb231f05fd03a01d7f67c8640f7988d3b56d3b67b32afc33872b'
 assert sha(s['shadow-negative.log'])=='7695dfc0aa5534ecac57c2fdf293c677606b5c61e02d012e372d29ce62fa49fe'
 r=json.loads(s['shadow-sdk-evidence/SDK-TYPECHECK.json']);spec=json.loads(s['shadow-plan/SDK-PLAN.json'])
 flags=p['compileFlags'];assert len(flags)==18 and len(set(flags))==18 and FLAG not in flags
 assert r['source']==SDK_SOURCE and r['graph']==GRAPH and r['base']==BASE and r['sources']==346 and r['sdkTarget']=='arm64-apple-ios16.0' and r['planSHA256']==SDK_PLAN
 assert r['actualiPhoneOSSDKTypecheck'] is True and r['actualiPhoneOSLink'] is r['productActivation'] is r['actualGPU'] is r['physicalDevice'] is False
 for k,fl in [('flagOff',flags),('flagOn',flags+[FLAG])]:
  assert r['results'][k]=={'flags':fl,'status':0,'logBytes':5629,'logSHA256':TIMING}
  assert sha(s['shadow-sdk-evidence/'+k+'-iphoneos-typecheck.log'])==TIMING and spec[k]==fl
 assert s['shadow-host.log'].decode().splitlines().count('CITY_SINGLE_FLIGHT_SHADOW_CHECKS_PASS 51')==2
 assert 'HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE' in flags and not any('49_PRODUCT' in f for f in flags)
 return l['plan60/APPLE-COMPILER-RECIPE.swift-python.txt'].decode(),flags+[FLAG]
def recipe(src):
 def one(a,b,n=1):
  nonlocal src
  assert src.count(a)==n,(a,src.count(a));src=src.replace(a,b)
 one(BASE,GRAPH);one('345','346',3);one("'HIGHWAY_TIDAL_LIVE_CANDIDATE']","'HIGHWAY_TIDAL_LIVE_CANDIDATE','"+FLAG+"']")
 one('ASHLEY_TIDAL_HEALTH_SEND_IPHONEOS_LINK_PASS','ASHLEY_BUILD61_SHADOW_IPHONEOS_LINK_PASS')
 ast.parse(src)
 assert "'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign'" in src
 return src
def make(base,new,ipa,pubzip,priorlink,job,shadow):
 check_graph(base,new);donor(ipa);published(pubzip,ipa)
 src,flags=evidence(priorlink,job,shadow);src=recipe(src)
 out={'schema':'highway-build61-shadow-link-plan-v1','base':BASE,'graph':GRAPH,'sources':346,'unchangedExistingSources':344,'changedOwner':CTRL,'addedOwner':'CityLateFrameShadow.swift','flagOn':flags,'target':'arm64-apple-ios16.0','moduleName':'HighwayNative','owner':OWNER,'compileMode':['-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign'],'recipeSHA256':sha(src.encode()),'priorRecipeSHA256':PRIOR_RECIPE,'priorLinkArtifactSHA256':PRIOR_LINK_ZIP,'shadowSDKArtifactSHA256':SDK_ZIP,'shadowSDKReceiptSHA256':SDK_RECEIPT,'optinGraphReceiptSHA256':OPTIN,'donorIPASHA256':DONOR,'donorPublishedArtifactSHA256':DONOR_ZIP,'donorLeafInventorySHA256':DONOR_LEAVES,'resourceInventorySHA256':RESOURCES,'cityScope':48,'tidalUnchanged':True,'recordOptInOnly':True,'version':VERSION,'build':BUILD,'actualAppleSDKTypecheckPreviouslyQualified':True,'actualiPhoneOSLink':False,'actualGPU':False,'physicalIPhone':False,'serverReady':False,'releaseQualified':False,'noIPA':True}
 return out,src
def link_receipt(plan,exe,source,compiler,sdk_version):
 executable(exe);assert sha(exe)!=DONOR_EXE and re.fullmatch('[a-f0-9]{40}',source)
 return {'schema':'highway-build61-shadow-actual-link-v1','source':source,'graph':GRAPH,'sources':346,'sdkTarget':'arm64-apple-ios16.0','compiler':compiler,'sdkVersion':sdk_version,'planSHA256':sha(canon(plan)),'compilerRecipeSHA256':plan['recipeSHA256'],'priorLinkArtifactSHA256':PRIOR_LINK_ZIP,'shadowSDKArtifactSHA256':SDK_ZIP,'donorIPASHA256':DONOR,'executableSHA256':sha(exe),'cityScope':48,'shadowFlagOn':True,'recordOptInOnly':True,'actualiPhoneOSLink':True,'actualGPU':False,'physicalIPhone':False,'serverReady':False,'releaseQualified':False,'noIPA':True}
def main():
 a=sys.argv[1:];mode=a.pop(0)
 if mode=='--check-plan':
  assert len(a)==8
  *inputs,out=map(Path,a);p,s=make(*inputs);assert not out.exists();out.mkdir()
  (out/'LINK-PLAN.json').write_bytes(canon(p));(out/'APPLE-COMPILER-RECIPE.swift-python.txt').write_text(s)
  print('BUILD61_SHADOW_SOURCE_PLAN_PASS sources=346 cityScope=48 flagOn=true serverReady=false noIPA=true')
 elif mode=='--link':
  assert len(a)==11 and sys.platform=='darwin'
  *inputs,repo,owner,plan,out=map(Path,a);p,s=make(*inputs)
  assert (plan/'LINK-PLAN.json').read_bytes()==canon(p) and (plan/'APPLE-COMPILER-RECIPE.swift-python.txt').read_text()==s
  assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER
  old=repo/'native/ios/nextgen-live/verify-sdk.py';pin(old,SDK_HELPER);assert not out.exists();out.mkdir()
  compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True).strip()
  sdk_version=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()
  assert 'Apple Swift version' in compiler and sdk_version
  print('BUILD61_SHADOW_PREVIOUS_EVIDENCE_AND_PLAN_PASS sources=346 cityScope=48 flagOn=true serverReady=false noIPA=true',flush=True)
  sys.argv=[str(old),str(owner),str(inputs[1]),str(out/'HighwayNative')]
  exec(compile(s,str(old),'exec'),{'__file__':str(old),'__name__':'__main__'})
  source=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
  r=link_receipt(p,(out/'HighwayNative').read_bytes(),source,compiler,sdk_version)
  (out/'LINK-RECEIPT.json').write_bytes(pretty(r));print('BUILD61_SHADOW_REAL_ARM64_RECEIPT_PASS noIPA=true serverReady=false',flush=True)
 else:raise SystemExit('unknown mode')
if __name__=='__main__':main()
