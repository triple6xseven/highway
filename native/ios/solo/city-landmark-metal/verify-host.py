import os,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 owner,g,witness=map(lambda p:Path(p).resolve(),sys.argv[1:])
 with tempfile.TemporaryDirectory(prefix='hwy-landmark-host-') as name:
  d=Path(name);paths=[]
  # Actual pure source prefix only; leave session and Metal owners intact.
  for n,m in [('CityParkedTrafficArchive.swift','/// The integrator may hold this once'),('CityParkedTrafficAuthority.swift','/// Same actual City session'),('CityParkedTrafficOrder.swift','#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK'),('CityTrafficVisualAuthority.swift','struct CityTrafficVisualPose:Equatable')]:
   s=(g/n).read_text();overlay.need(s.count(m)==1,'source seam '+n);p=d/n;p.write_text(s.split(m)[0]);paths.append(p)
  for n in ('CityTileArchive','CityHeliosRailRelic','CityLandmarkDrawData','PassReferenceTrig','NativeRelicHunt','NativeRelicCatalog.generated','NativeRelicDrawPlan','CityTrafficRegistry','CityBuildingGlow','CityBuildingGlowOrder','CityX33TransparentOrder','CityX33SharedPassTransaction','CityX34SharedPassTransaction'):paths.append(g/(n+'.swift'))
  compiler=os.getenv('SWIFTC','swiftc')
  run(compiler,'-O','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paths,HERE/'HostChecks.swift','-o',d/'checks')
  run(d/'checks',owner/'native/ios/city-lab/frame/helios-product-skyrail-relic-x42/AssetPack.v1.json',witness)
if __name__=='__main__':main()
