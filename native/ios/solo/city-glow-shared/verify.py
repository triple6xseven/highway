import gzip,hashlib,json,sys,subprocess,os,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
 frame=owner/'native/ios/city-lab/frame'
 raw=gzip.decompress((frame/'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz').read_bytes())
 overlay.need(overlay.sha(raw)=='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7','original motion witness drift')
 g=frame/'helios-product-glow-x42'
 glow=gzip.decompress((g/'SourceGlowViews.v1.json.gz').read_bytes())
 overlay.need(overlay.sha(glow)=='59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93','original trim drift')
 gs={(r['trace'],r['tick']):r for r in json.loads(glow)['views']}
 rows=[]
 for r in json.loads(raw)['rows']:
  c=r['camera'];v=gs[r['trace'],r['tick']];overlay.need(c['eye']==v['eye'],'same camera')
  rows.append(dict(clip=c['glClip'],model=r['pose']['matrices'][0],order=[a[0] for a in r['population']['ordered'] if a[0] in ('street.glow','building.glow','player.optics')],eye=c['eye'],view=c['view'],projection=c['glProjection'],points=v['ids']))
 with tempfile.TemporaryDirectory(prefix='hwy-glow-shared-') as name:
  d=Path(name);p=d/'rows.json';p.write_text(json.dumps(rows));swift=os.getenv('SWIFTC','swiftc')
  # Actual shared-pass code, real source geometry, no Metal stub.
  paths=[graph/n for n in ('CityTileArchive.swift','CityBuildingGlow.swift','CityBuildingGlowOrder.swift','CityX33TransparentOrder.swift','CityX33SharedPassTransaction.swift','CityX34SharedPassTransaction.swift')]
  run(swift,'-O','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paths,HERE/'HostChecks.swift','-o',d/'checks')
  run(d/'checks',p,g)
  for n,b,h in [('CityBuildingGlow/BuildingGlow.native.bin',g/'BuildingGlow.native.bin','e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764'),('CityBuildingGlow/BuildingGlowManifest.v1.json',g/'BuildingGlowManifest.v1.json','3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25'),('CityLandmarks/AssetPack.v1.json',frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json','8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')]:
   overlay.need(overlay.sha(b.read_bytes())==h,'original asset drift '+n)
  print('ASHLEY_CITY_GLOW_LANDMARK_ASSETS_PASS glowBytes=80443 railRelicBytes=61462 activation=false')
if __name__=='__main__':main()
