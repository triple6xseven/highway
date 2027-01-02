#!/usr/bin/env python3
"""Early, real Intel iPhone simulator boot and cross-SDK / real Metal compiler probe.
No success receipt if runtime, actual boot, SDK, or Metal unavailable. Full current Stage and link still follow.
"""
import json,os,pathlib,platform,re,subprocess,sys
from swift_identity import capture_toolchain,H,C
assert __debug__ and sys.platform=='darwin' and platform.machine()=='x86_64'
out=pathlib.Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(mode=0o700)
def query(a,timeout=60):return subprocess.check_output(a,timeout=timeout,text=True).strip()
def run(a,timeout=60):subprocess.run(a,timeout=timeout,check=True)
def ask(*a,timeout=180):return query(['xcrun','simctl',*a],timeout)
def sim(*a,timeout=180):return run(['xcrun','simctl',*a],timeout)
print(query(['xcodebuild','-version']));print(query(['xcodebuild','-showsdks']))
sdks={n:query(['xcrun','--sdk',n,'--show-sdk-path']) for n in ('iphoneos','iphonesimulator')};assert all(pathlib.Path(s).is_dir() for s in sdks.values())
print(query(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-print-target-info']));print(query(['xcrun','--sdk','iphonesimulator','swiftc','-target','x86_64-apple-ios16.0-simulator','-print-target-info']))
# Previous exact runner had both SDK targets but no pre-created available
# iPhone devices. Inspect actual compatible runtime inventory; create one
# real lane-owned Simulator only when it is offered by CoreSimulator.
def installed_devices():
 inventory=json.loads(ask('list','devices','available','--json',timeout=200));options=[]
 for runtime,devices in inventory['devices'].items():
  m=re.fullmatch(r'com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)(?:-(\d+))?(?:-(\d+))?',runtime)
  if not m or int(m.group(1))<16:continue
  for device in devices:
   if device.get('isAvailable') is not True or not device['name'].startswith('iPhone ') or device['state'] not in ('Booted','Shutdown'):continue
   model=re.search(r'\d+',device['name']);key=(device['state']=='Booted',tuple(int(v or '0') for v in m.groups()),int('Max' in device['name']),int('Pro' in device['name']),int(model.group()) if model else 0,device['name'],device['udid']);options.append((key,runtime,device))
 return options
def installed_runtimes():
 info=json.loads(ask('list','runtimes','--json',timeout=200));print("INTEL_RUNTIME_INVENTORY",json.dumps(info,sort_keys=True),flush=True)
 options=[]
 for r in info.get('runtimes',[]):
  ident=r.get('identifier','');m=re.fullmatch(r'com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)(?:-(\d+))?(?:-(\d+))?',ident)
  if m and int(m.group(1))>=16 and r.get('isAvailable') is True:options.append((tuple(int(v or '0')for v in m.groups()),ident,r))
 return sorted(options,reverse=True)
options=installed_devices();created=False
if not options:
 runtimes=installed_runtimes()
 # Probe known installed Xcode 26 environments when the current developer
 # selector exposes no usable iOS runtime. No architecture substitution.
 if not runtimes:
  candidates=[p for p in pathlib.Path('/Applications').glob('Xcode_26*.app') if (p/'Contents/Developer').is_dir()]
  original=os.environ.get('DEVELOPER_DIR')
  for app in sorted(candidates,reverse=True):
   os.environ['DEVELOPER_DIR']=str(app/'Contents/Developer')
   print('INTEL_INSTALLED_XCODE_PROBE',app.name,flush=True)
   try:
    options=installed_devices();runtimes=installed_runtimes()
   except (subprocess.CalledProcessError,subprocess.TimeoutExpired):continue
   if options or runtimes:break
  if not options and not runtimes:
   if original:os.environ['DEVELOPER_DIR']=original
   else:os.environ.pop('DEVELOPER_DIR',None)
   # Exactly one official runtime acquisition, if the installed Xcode
   # advertises universal support. No third-party image/toolchain.
   helptext=subprocess.run(['xcodebuild','-help'],capture_output=True,text=True,timeout=60)
   if '-downloadPlatform' in helptext.stdout+helptext.stderr and '-architectureVariant' in helptext.stdout+helptext.stderr:
    print('INTEL_INSTALL_OFFICIAL_UNIVERSAL_IOS_RUNTIME',flush=True)
    run(['xcodebuild','-downloadPlatform','iOS','-architectureVariant','universal'],timeout=1200)
    options=installed_devices();runtimes=installed_runtimes()
 if not options:
  assert runtimes,'No compatible real Intel iOS runtime after installed/official runtime checks'
  types=json.loads(ask('list','devicetypes','--json',timeout=120));type_map={v['identifier']:v for v in types.get('devicetypes',[]) if v.get('name','').startswith('iPhone ')}
  for _,runtime,r in runtimes:
   supported=r.get('supportedDeviceTypes',[])
   if supported:
    ids=[v.get('identifier') if isinstance(v,dict) else v for v in supported]
    candidates=[type_map[v]for v in ids if v in type_map]
   else:candidates=list(type_map.values())
   def rank(v):
    name=v['name'];m=re.search(r'\d+',name);return (int(m.group())if m else 0,'Pro' in name,'Max' in name,name)
   for kind in sorted(candidates,key=rank,reverse=True):
    try:
     uid=ask('create', 'iPhone Highway Native Build70',kind['identifier'],runtime,timeout=90)
    except (subprocess.CalledProcessError,subprocess.TimeoutExpired):continue
    assert re.fullmatch(r'[a-fA-F0-9-]{36}',uid);created=True
    device={'udid':uid,'name':'iPhone Highway Native Build70','state':'Shutdown'}
    options=[((False,(),0,0,0,device['name'],uid),runtime,device)];break
   if options:break
  assert options,'No real compatible iPhone creation admitted by CoreSimulator'
_,runtime,device=max(options,key=lambda e:e[0]);udid=device['udid'];assert re.fullmatch(r'[a-fA-F0-9-]{36}',udid)
(out/'BOOT-CANDIDATE.json').write_text(json.dumps({'udid':udid,'startedByLane':device['state']=='Shutdown','createdByLane':created},sort_keys=True)+'\n')
if os.environ.get('DEVELOPER_DIR'):
 with open(os.environ['GITHUB_ENV'],'a') as f:f.write('DEVELOPER_DIR='+os.environ['DEVELOPER_DIR']+'\n')
# SDK paths and target information must match the final real developer selector.
sdks={n:query(['xcrun','--sdk',n,'--show-sdk-path']) for n in ('iphoneos','iphonesimulator')};assert all(pathlib.Path(s).is_dir() for s in sdks.values())
print(query(['xcodebuild','-version']));print(query(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-print-target-info']));print(query(['xcrun','--sdk','iphonesimulator','swiftc','-target','x86_64-apple-ios16.0-simulator','-print-target-info']))
# The previous exact run booted a real Intel iPhone in ~4m40s,
# then the first iPhoneOS metal probe timed out (120s, an xcodebuild
# orphan). Provision the official Metal component *before* boot so
# the first real device compile cannot silently wait for an installer
# and no booted simulator competes for memory/CPU during provisioning.
print('INTEL_PROVISION_OFFICIAL_METAL_TOOLCHAIN_BEFORE_BOOT',flush=True)
run(['xcodebuild','-downloadComponent','MetalToolchain'],timeout=900)
# Actual Metal front-end and linker for each SDK; this is only an early probe, not the current app proof.
source=out/'probe.metal';source.write_text('#include <metal_stdlib>\nusing namespace metal;\nkernel void build70Probe(device uint *v [[buffer(0)]], uint i [[thread_position_in_grid]]) {v[i]=i;}\n')
for sdk in sdks:
 air=out/f'{sdk}.air';lib=out/f'{sdk}.metallib';cmd=['xcrun','--sdk',sdk,'metal','-c',str(source),'-o',str(air)]
 print('INTEL_ACTUAL_METAL_COMPILE',sdk,flush=True)
 r=subprocess.run(cmd,capture_output=True,text=True,timeout=600)
 if r.returncode and ('MetalToolchain' in r.stderr or 'Metal Toolchain' in r.stderr or 'Metal toolchain' in r.stderr):
  print('METAL_COMPONENT_MISSING_INSTALLING_OFFICIAL_XCODE_COMPONENT',sdk,flush=True);run(['xcodebuild','-downloadComponent','MetalToolchain'],900);run(cmd,600)
 else:
  assert r.returncode==0,r.stderr
 run(['xcrun','--sdk',sdk,'metallib',str(air),'-o',str(lib)],120);assert lib.read_bytes()[:4]==b'MTLB'
 air.unlink();lib.unlink()
source.unlink()
# Actual Build69 r3 passed boot and full ARM64 link, then a late xcrun version lookup timed out. Freeze real Xcode/Swift/SDK identity BEFORE the existing actual boot.
identity=capture_toolchain()
assert {n:identity['targets'][n]['sdk']['resolvedPath'] for n in sdks}=={n:str(pathlib.Path(s).resolve()) for n,s in sdks.items()}
with open(os.environ['GITHUB_ENV'],'a') as f:f.write('DEVELOPER_DIR='+identity['developerDir']+'\n')
print('INTEL_REAL_IPHONE_SELECTED',device['name'],runtime,device['state'],flush=True)
if device['state']=='Shutdown':sim('boot',udid,timeout=180)
sim('bootstatus',udid,'-b',timeout=600)
print('INTEL_REAL_IPHONE_BOOT_CONFIRMED',device['name'],runtime,flush=True)
(out/'PREFLIGHT.json').write_text(json.dumps({'runnerArchitecture':'x86_64','deviceTarget':'arm64-apple-ios16.0','simulatorTarget':'x86_64-apple-ios16.0-simulator','actualSimulatorBoot':True,'actualDeviceAndSimulatorMetalCompiler':True,'actualSwiftIdentityPreBoot':True,'swiftToolchainIdentity':identity,'swiftToolchainIdentitySHA256':H(C(identity)),'device':device['name'],'runtime':runtime,'udid':udid,'fullLink':False,'actualUIKit':False,'actualStage':False,'physicalIPhone':False},sort_keys=True)+'\n')
