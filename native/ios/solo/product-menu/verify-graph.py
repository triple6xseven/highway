#!/usr/bin/env python3
"""Validate the real 283-source menu candidate without packaging an app."""
import argparse,hashlib,importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
P=HERE.parent/'product-integration'/'assemble.py'
def load(name,p):
 s=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
assembly=load('product_assembly',P);menu=load('menu_overlay',HERE/'overlay.py')
EXPECT='e6e54235c40e9d141450a680e0bed4a0fec96a5ade38a39a1fbbc2fcb929ea03'
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('--apple',action='store_true');a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='hwy-native-menu-') as name:
  work=Path(name);files,m,_,_=assembly.prepare(a.owner.resolve(),work)
  if assembly.sha(assembly.canonical({n:assembly.sha(b) for n,b in files.items()}))!=assembly.EXPECTED282:raise ValueError('prior source receipt drift')
  final=menu.transform(files);digest=assembly.sha(assembly.canonical({n:assembly.sha(b) for n,b in final.items()}))
  if digest!=EXPECT:raise ValueError('menu graph drift')
  graph=work/'candidate';graph.mkdir();inputs=[]
  for n,b in sorted(final.items()):
   p=graph/n;p.write_bytes(b);inputs.append(str(p))
  if a.apple:
   sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',str(work/'modules'),'-parse-as-library','-swift-version','5','-typecheck']
  else:
   swift=os.environ.get('SWIFTC','swiftc');cmd=[swift,'-frontend','-parse','-swift-version','5']
   subset=['NativeModeSwitchOwner.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','NativeStageModeCoordinator.swift','PlaybackGate.swift','SliceAsset.swift']
   subprocess.run([swift,'-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(work/'host-modules'),*[str(graph/n) for n in subset],str(HERE/'tests/MenuOwnerChecks.swift'),'-o',str(work/'host')],check=True)
   asset=a.owner.resolve()/'native/ios/core/Fixtures/ZxcSlice.json'
   if asset.is_symlink() or assembly.sha(asset.read_bytes())!='2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467':raise ValueError('authentic Canyon slice drift')
   subprocess.run([str(work/'host'),str(asset)],check=True)
  for defs in [m['default_flags'],m['diagnostic_flags']]:subprocess.run([*cmd,*[x for f in defs for x in ('-D',f)],*inputs],check=True)
  print(('ASHLEY_NATIVE_MENU_IPHONEOS_PASS' if a.apple else 'ASHLEY_NATIVE_MENU_LEXICAL_PASS')+' inputs=283 sha='+digest+' appEntries=1 actualControllerSource=true runtime=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
