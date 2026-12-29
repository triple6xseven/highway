#!/usr/bin/env python3
"""Verify the settings consumer graph, including actual owner input and disk tests."""
import argparse,importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
assembly=load('product_assembly',HERE.parent/'product-integration'/'assemble.py')
menu=load('menu_overlay',HERE.parent/'product-menu'/'overlay.py')
settings=load('settings_overlay',HERE/'overlay.py')
PRE='e6e54235c40e9d141450a680e0bed4a0fec96a5ade38a39a1fbbc2fcb929ea03'
EXPECT='5820e7a4cc9421af232836d786b794d97cbe399e968b60c40809f680b16367d2'
def digest(files):return assembly.sha(assembly.canonical({n:assembly.sha(b) for n,b in files.items()}))
def verify_inputs(files):
 if digest(files)!=PRE:raise ValueError('prior menu graph drift')
 final=settings.transform(files)
 actual={n for n in files if files[n]!=final[n]}
 if actual!=set(settings.PINS) or set(final)-set(files)!={'NativeSoloSettingsAdmission.swift'} or digest(final)!=EXPECT:raise ValueError('settings graph drift')
 count=0
 for n in settings.PINS:
  bad=dict(files);bad[n]+=b'\n'
  try:settings.transform(bad)
  except ValueError:count+=1
  else:raise ValueError('drifted owner admitted')
 bad=dict(files);bad['NativeSoloSettingsAdmission.swift']=b''
 try:settings.transform(bad)
 except ValueError:count+=1
 else:raise ValueError('duplicate owner admitted')
 print(f'ASHLEY_NATIVE_SETTINGS_PINS_PASS exactOwners=3 graphInputs=284 refusals={count}',flush=True)
 return final
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('--apple',action='store_true');a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='hwy-native-settings-') as name:
  work=Path(name);files,m,_,_=assembly.prepare(a.owner.resolve(),work)
  if digest(files)!=assembly.EXPECTED282:raise ValueError('prior product graph drift')
  final=verify_inputs(menu.transform(files));graph=work/'candidate';graph.mkdir();inputs=[]
  for n,b in sorted(final.items()):
   p=graph/n;p.write_bytes(b);inputs.append(str(p))
  if a.apple:
   sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',str(work/'modules'),'-parse-as-library','-swift-version','5','-typecheck']
  else:
   swift=os.environ.get('SWIFTC','swiftc');cmd=[swift,'-frontend','-parse','-swift-version','5']
   subset=['NativeSoloSettings.swift','NativeSoloSettingsStore.swift','NativeSoloCameraCatalogue.generated.swift','NativeSoloSettingsAdmission.swift','NativeModeSwitchOwner.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','SliceAsset.swift']
   subprocess.run([swift,'-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(work/'host-modules'),*[str(graph/n) for n in subset],str(HERE/'tests/SettingsOwnerChecks.swift'),'-o',str(work/'host')],check=True)
   subprocess.run([str(work/'host')],check=True)
  for defs in [m['default_flags'],m['diagnostic_flags']]:subprocess.run([*cmd,*[x for f in defs for x in ('-D',f)],*inputs],check=True)
  print(('ASHLEY_NATIVE_SETTINGS_IPHONEOS_PASS' if a.apple else 'ASHLEY_NATIVE_SETTINGS_LEXICAL_PASS')+' inputs=284 sha='+EXPECT+' appEntries=1 actualConsumerSource=true runtime=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
