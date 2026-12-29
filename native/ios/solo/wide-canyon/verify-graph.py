#!/usr/bin/env python3
"""Actual 287-source inactive wider-ribbon candidate; original route and native mesh gates."""
import argparse,importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
assembly=load('product_assembly',HERE.parent/'product-integration'/'assemble.py')
menu=load('menu_overlay',HERE.parent/'product-menu'/'overlay.py')
settings=load('settings_overlay',HERE.parent/'product-settings'/'overlay.py')
hud=load('hud_overlay',HERE.parent/'product-hud'/'overlay.py')
wide=load('wide_canyon_overlay',HERE/'overlay.py')
PRE='9c48c457be783c3a0e05523031a5170ee4649e3c55ea1143783e00c6e20787c9'
EXPECT='033ec619e4e5512298a259de881951bc2e884fb785424a5c055f51300669fc6e'
def digest(files):return assembly.sha(assembly.canonical({n:assembly.sha(b) for n,b in files.items()}))
def verify_inputs(files):
 if digest(files)!=PRE:raise ValueError('prior HUD graph drift')
 final=wide.overlay(files)
 actual={n for n in files if files[n]!=final[n]}
 if actual!=set(wide.PINS) or set(final)-set(files)!={'CanyonWideRoadCoverage.swift','NativeWideLensPlan.swift'} or digest(final)!=EXPECT:raise ValueError('wide graph drift')
 count=0
 for n in wide.PINS:
  bad=dict(files);bad[n]+=b'\n'
  try:wide.overlay(bad)
  except ValueError:count+=1
  else:raise ValueError('drifted owner admitted')
 bad=dict(files);bad['CanyonWideRoadCoverage.swift']=b''
 try:wide.overlay(bad)
 except ValueError:count+=1
 else:raise ValueError('duplicate owner admitted')
 # No change to actual common renderer/physical/input/City owner; existing
 # construction does not opt in to expanded geometry in product.
 for n in ['NativeRenderer.swift','NativeRendererMath.swift','CityPracticeStage.swift','CityModeStageController.swift','ArrowSurfaceLayout.swift','NativeSoloSettingsPanel.swift']:
  if files[n]!=final[n]:raise ValueError('unapproved owner change '+n)
 print(f'ASHLEY_WIDE_CANYON_PINS_PASS exactOwners=4 graphInputs=287 refusals={count} existingProductUnchanged=true',flush=True)
 return final
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('--apple',action='store_true');a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='hwy-native-wide-canyon-') as name:
  work=Path(name);files,m,_,_=assembly.prepare(a.owner.resolve(),work)
  if digest(files)!=assembly.EXPECTED282:raise ValueError('prior product graph drift')
  final=verify_inputs(hud.transform(settings.transform(menu.transform(files))));graph=work/'candidate';graph.mkdir();inputs=[]
  for n,b in sorted(final.items()):
   p=graph/n;p.write_bytes(b);inputs.append(str(p))
  fixture=work/'source.json'
  subprocess.run(['node',str(HERE/'tests/source-coverage.mjs'),str(fixture)],check=True)
  if a.apple:
   sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',str(work/'modules'),'-parse-as-library','-swift-version','5','-typecheck']
   rail=work/'rail.json'
   subprocess.run(['node',str(ROOT/'native/ios/renderer/scenery/full/tests/generate-full-scene-rail.mjs'),str(rail)],check=True)
   subset=['SliceAsset.swift','NativeRendererMath.swift','MetalGeometry.swift','CanyonSceneryData.swift','CanyonFullSceneryData.swift','CanyonFullRibbon.swift','NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift','NativeWideLensPlan.swift','CanyonWideRoadCoverage.swift']
   subprocess.run(['xcrun','--sdk','macosx','swiftc','-parse-as-library','-swift-version','5','-O','-module-cache-path',str(work/'mac-modules'),*[str(graph/n) for n in subset],str(HERE/'tests/CanyonWideNativeChecks.swift'),'-o',str(work/'native')],check=True)
   subprocess.run([str(work/'native'),str(ROOT/'native/ios'),str(fixture),str(rail)],check=True)
  else:
   swift=os.environ.get('SWIFTC','swiftc');cmd=[swift,'-frontend','-parse','-swift-version','5']
   subset=['NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift','NativeWideLensPlan.swift','CanyonWideRoadCoverage.swift']
   subprocess.run([swift,'-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(work/'host-modules'),*[str(graph/n) for n in subset],str(HERE/'tests/CanyonWideCoverageChecks.swift'),'-o',str(work/'host')],check=True)
   subprocess.run([str(work/'host'),str(fixture)],check=True)
  for defs in [m['default_flags'],m['diagnostic_flags']]:subprocess.run([*cmd,*[x for f in defs for x in ('-D',f)],*inputs],check=True)
  print(('ASHLEY_WIDE_CANYON_IPHONEOS_PASS' if a.apple else 'ASHLEY_WIDE_CANYON_LEXICAL_PASS')+' inputs=287 sha='+EXPECT+' appEntries=1 currentProductChanged=false runtime=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
