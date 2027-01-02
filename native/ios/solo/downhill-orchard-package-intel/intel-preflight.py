#!/usr/bin/env python3
"""Early, real Intel iPhone simulator boot and cross-SDK / real Metal compiler probe.
No success receipt if runtime, actual boot, SDK, or Metal unavailable. Full current Stage and link still follow.
"""
import json,os,pathlib,platform,re,subprocess,sys
assert __debug__ and sys.platform=='darwin' and platform.machine()=='x86_64'
out=pathlib.Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(mode=0o700)
def query(a,timeout=60):return subprocess.check_output(a,timeout=timeout,text=True).strip()
def run(a,timeout=60):subprocess.run(a,timeout=timeout,check=True)
def ask(*a,timeout=180):return query(['xcrun','simctl',*a],timeout)
def sim(*a,timeout=180):return run(['xcrun','simctl',*a],timeout)
print(query(['xcodebuild','-version']));print(query(['xcodebuild','-showsdks']))
sdks={n:query(['xcrun','--sdk',n,'--show-sdk-path']) for n in ('iphoneos','iphonesimulator')};assert all(pathlib.Path(s).is_dir() for s in sdks.values())
print(query(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-print-target-info']));print(query(['xcrun','--sdk','iphonesimulator','swiftc','-target','x86_64-apple-ios16.0-simulator','-print-target-info']))
# A real boot on the standard Intel runner is required. No runtime download or alternate architecture on failure.
inventory=json.loads(ask('list','devices','available','--json',timeout=200));options=[]
for runtime,devices in inventory['devices'].items():
 m=re.fullmatch(r'com\\.apple\\.CoreSimulator\\.SimRuntime\\.iOS-(\\d+)(?:-(\\d+))?(?:-(\\d+))?',runtime)
 if not m or int(m.group(1))<16:continue
 for device in devices:
  if device.get('isAvailable') is not True or not device['name'].startswith('iPhone ') or device['state'] not in ('Booted','Shutdown'):continue
  model=re.search(r'\\d+',device['name']);key=(device['state']=='Booted',tuple(int(v or '0') for v in m.groups()),int('Max' in device['name']),int('Pro' in device['name']),int(model.group()) if model else 0,device['name'],device['udid']);options.append((key,runtime,device))
assert options,'No real available Intel iPhone simulator runtime'
_,runtime,device=max(options,key=lambda e:e[0]);udid=device['udid'];assert re.fullmatch(r'[a-fA-F0-9-]{36}',udid)
(out/'BOOT-CANDIDATE.json').write_text(json.dumps({'udid':udid,'startedByLane':device['state']=='Shutdown'},sort_keys=True)+'\n')
print('INTEL_REAL_IPHONE_SELECTED',device['name'],runtime,device['state'],flush=True)
if device['state']=='Shutdown':sim('boot',udid,timeout=180)
sim('bootstatus',udid,'-b',timeout=600)
print('INTEL_REAL_IPHONE_BOOT_CONFIRMED',device['name'],runtime,flush=True)
# Actual Metal front-end and linker for each SDK; this is only an early probe, not the current app proof.
source=out/'probe.metal';source.write_text('#include <metal_stdlib>\nusing namespace metal;\nkernel void build69Probe(device uint *v [[buffer(0)]], uint i [[thread_position_in_grid]]) {v[i]=i;}\n')
for sdk in sdks:
 air=out/f'{sdk}.air';lib=out/f'{sdk}.metallib';cmd=['xcrun','--sdk',sdk,'metal','-c',str(source),'-o',str(air)]
 r=subprocess.run(cmd,capture_output=True,text=True,timeout=120)
 if r.returncode and ('MetalToolchain' in r.stderr or 'Metal Toolchain' in r.stderr or 'Metal toolchain' in r.stderr):
  print('METAL_COMPONENT_MISSING_INSTALLING_OFFICIAL_XCODE_COMPONENT',sdk,flush=True);run(['xcodebuild','-downloadComponent','MetalToolchain'],600);run(cmd,120)
 else:
  assert r.returncode==0,r.stderr
 run(['xcrun','--sdk',sdk,'metallib',str(air),'-o',str(lib)],120);assert lib.read_bytes()[:4]==b'MTLB'
 air.unlink();lib.unlink()
source.unlink()
(out/'PREFLIGHT.json').write_text(json.dumps({'runnerArchitecture':'x86_64','deviceTarget':'arm64-apple-ios16.0','simulatorTarget':'x86_64-apple-ios16.0-simulator','actualSimulatorBoot':True,'actualDeviceAndSimulatorMetalCompiler':True,'device':device['name'],'runtime':runtime,'udid':udid,'fullLink':False,'actualUIKit':False,'actualStage':False,'physicalIPhone':False},sort_keys=True)+'\n')
