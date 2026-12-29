#!/usr/bin/env python3
"""Verify actual HUD consumer graph and original touch geometry on the host."""
import argparse,importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
assembly=load('product_assembly',HERE.parent/'product-integration'/'assemble.py')
menu=load('menu_overlay',HERE.parent/'product-menu'/'overlay.py')
settings=load('settings_overlay',HERE.parent/'product-settings'/'overlay.py')
hud=load('driving_hud_overlay',HERE/'overlay.py')
PRE='5820e7a4cc9421af232836d786b794d97cbe399e968b60c40809f680b16367d2'
EXPECT='9c48c457be783c3a0e05523031a5170ee4649e3c55ea1143783e00c6e20787c9'
def digest(files):return assembly.sha(assembly.canonical({n:assembly.sha(b) for n,b in files.items()}))
def verify_inputs(files):
 if digest(files)!=PRE:raise ValueError('prior settings graph drift')
 final=hud.transform(files)
 actual={n for n in files if files[n]!=final[n]}
 if actual!=set(hud.PINS) or set(final)-set(files)!={'NativeDrivingHUDScale.swift'} or digest(final)!=EXPECT:raise ValueError('HUD graph drift')
 # Actual original input geometry and dispatch stay exactly the same.
 for n in ['ArrowSurfaceLayout.swift','ArrowTouchDispatch.swift','LandscapeArrowInput.swift','ZxcSportTouchBinding.swift','CityPracticeInputBinding.swift','CityPracticeStageAdapter.swift','NativeRenderer.swift','CityPracticeStage.swift']:
  if files[n]!=final[n]:raise ValueError('drive input or renderer changed '+n)
 count=0
 for n in hud.PINS:
  bad=dict(files);bad[n]+=b'\n'
  try:hud.transform(bad)
  except ValueError:count+=1
  else:raise ValueError('drifted owner admitted')
 bad=dict(files);bad['NativeDrivingHUDScale.swift']=b''
 try:hud.transform(bad)
 except ValueError:count+=1
 else:raise ValueError('duplicate owner admitted')
 if files['CanyonModeStageController.swift'].split(b'\n#else\nprivate final class StageController:')[1]!=final['CanyonModeStageController.swift'].split(b'\n#else\nprivate final class StageController:')[1]:raise ValueError('legacy controller drift')
 print(f'ASHLEY_DRIVING_HUD_PINS_PASS exactOwners=5 graphInputs=285 refusals={count} inputAndRendererUnchanged=true',flush=True)
 return final
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('--apple',action='store_true');a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='hwy-native-driving-hud-') as name:
  work=Path(name);files,m,_,_=assembly.prepare(a.owner.resolve(),work)
  if digest(files)!=assembly.EXPECTED282:raise ValueError('prior product graph drift')
  final=verify_inputs(settings.transform(menu.transform(files)));graph=work/'candidate';graph.mkdir();inputs=[]
  for n,b in sorted(final.items()):
   p=graph/n;p.write_bytes(b);inputs.append(str(p))
  if a.apple:
   sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',str(work/'modules'),'-parse-as-library','-swift-version','5','-typecheck']
  else:
   swift=os.environ.get('SWIFTC','swiftc');cmd=[swift,'-frontend','-parse','-swift-version','5']
   subset=['NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift','NativeSoloSettingsAdmission.swift','NativeDrivingHUDScale.swift','LandscapeArrowInput.swift','LandscapeArrowData.generated.swift','ArrowSurfaceLayout.swift','CityModeStageController.swift']
   subprocess.run([swift,'-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(work/'host-modules'),*[str(graph/n) for n in subset],str(HERE/'tests/DrivingHUDChecks.swift'),'-o',str(work/'host')],check=True)
   subprocess.run([str(work/'host')],check=True)
  for defs in [m['default_flags'],m['diagnostic_flags']]:subprocess.run([*cmd,*[x for f in defs for x in ('-D',f)],*inputs],check=True)
  print(('ASHLEY_DRIVING_HUD_IPHONEOS_PASS' if a.apple else 'ASHLEY_DRIVING_HUD_LEXICAL_PASS')+' inputs=285 sha='+EXPECT+' appEntries=1 actualConsumerSource=true runtime=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
