#!/usr/bin/env python3
"""Real original resource selection and source projection audit. No GPU activation."""
import argparse,importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def load(name,p):
 s=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
prior=load('wide_canyon',HERE.parent/'wide-canyon'/'verify-graph.py')
overlay=load('city_overlay',HERE/'overlay.py')
def run(*a):subprocess.run(list(map(str,a)),check=True)
def verify(files,graph,resources,flagsets):
 if prior.digest(files)!=prior.EXPECT:raise ValueError('exact 287 source graph required')
 final=overlay.transform(files)
 if {n for n in files if files[n]!=final[n]}!=set(overlay.PINS) or len(final)!=288:raise ValueError('owner inventory')
 for n in overlay.PINS:
  bad=dict(files);bad[n]+=b'\n'
  try:overlay.transform(bad)
  except ValueError:pass
  else:raise ValueError('drifted owner accepted')
 graph.mkdir()
 for n,b in final.items():(graph/n).write_bytes(b)
 if prior.digest(final)!='45843ac32e5035874362b9ba783cf65fb49b9d05513348ceb955d52291b732da':raise ValueError('candidate digest drift')
 print('ASHLEY_CITY_WIDE_OWNER_PASS changed=3 added=1 inputs=288 sha='+prior.digest(final)+' StageChanged=false',flush=True)
 swift=os.environ.get('SWIFTC','swiftc')
 for flags in flagsets:run(swift,'-frontend','-parse','-swift-version','5',*[v for f in flags for v in ('-D',f)],*[graph/n for n in sorted(final)])
 print('ASHLEY_CITY_WIDE_LEXICAL_PASS inputs=288 flagsets='+str(len(flagsets))+' runtime=false',flush=True)
 # Compile exact pure declarations verbatim from the authenticated graph:
 # no fabricated camera/terrain/collider implementations or Stage stubs.
 for name,marker in [('CityAdvancedChaseCamera.swift','struct CityAdvancedChaseFrame {'),('CityChaseWorld.swift','/// Borrow the already accepted immutable tile snapshot'),('CityChaseCamera.swift','struct CityChaseProjection {')]:
  s=(graph/name).read_text()
  if s.count(marker)!=1:raise ValueError('pure owner seam drift')
  (graph/('Pure'+name)).write_text(s.split(marker)[0])
 subset=['PureCityAdvancedChaseCamera.swift','PureCityChaseWorld.swift','PureCityChaseCamera.swift',
         'CityAdvancedChaseWorld.swift','CityTileArchive.swift','CityTerrainPack.swift','CityTerrainVisualResource.swift',
         'CityTerrainVisualSelection.swift','CityTerrainContextDrawPlan.swift','CityStockTerrainContract.swift',
         'CityStreetAdvertAtlas.swift','CityBuildingsVisualPack.swift','CitySkylineVisualResources.swift',
         'CitySkylineSelection.swift','CityAdvancedSkyGeometry.swift','NativeSoloSettings.swift',
         'NativeSoloCameraCatalogue.generated.swift','NativeWideLensPlan.swift','CityWideCaptureProjection.swift']
 swift=os.environ.get('SWIFTC','swiftc')
 run(swift,'-O','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',graph.parent/'modules',*[graph/n for n in subset],HERE/'tests/CityWideChecks.swift','-o',graph.parent/'audit')
 run(graph.parent/'audit',resources)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('--local-graph',type=Path);p.add_argument('--local-resources',type=Path);a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='hwy-native-wide-city-') as name:
  work=Path(name)
  if a.local_graph:
   if not a.local_resources:raise ValueError('local resource path required')
   files={p.name:p.read_bytes() for p in a.local_graph.glob('*.swift')};resources=a.local_resources;flagsets=[[]]
  else:
   files,m,_,_=prior.assembly.prepare(a.owner.resolve(),work);flagsets=[m['default_flags'],m['diagnostic_flags']]
   files=prior.verify_inputs(prior.hud.transform(prior.settings.transform(prior.menu.transform(files))))
   paused=load('package_source',prior.assembly.INTEGRATION/'paused-garage'/'verify.py')
   assets=paused.prepare_assets(a.owner.resolve(),work)
   pkg=load('product',a.owner.resolve()/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py')
   target=work/'package';target.mkdir();resources,_,rows=pkg.stage(target,assets);paused.exact_package(rows)
  verify(files,work/'graph',resources,flagsets)
if __name__=='__main__':main()
