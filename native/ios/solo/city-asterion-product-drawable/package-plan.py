"""One exact same-bundle resource/shader plan, including Build42 leaves."""
import hashlib,sys,subprocess,importlib.util,tempfile,json
from pathlib import Path
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def sha(data):return hashlib.sha256(data).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def plan(owner,registry,facades,prior):
 lab=owner/'native/ios/city-lab';frame=lab/'frame';world=lab/'world'
 src={}
 def add(dest,path,count,h):
  need(path.is_file() and not path.is_symlink(),'missing sealed asset '+str(path))
  b=path.read_bytes();need(len(b)==count and sha(b)==h,'asset drift '+dest)
  src[dest]=b
 add('CityStreetPlacements/StreetPlacements.native.bin',frame/'helios-product-street-x44/StreetPlacements.native.bin',705752,'e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960')
 add('CityStreetPlacements/StreetPlacementsManifest.v1.json',frame/'helios-product-street-x44/StreetPlacementsManifest.v1.json',985,'5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7')
 add('CityHeliosPhysicalAssetsX44/terrain-asterion-36.json',world/'helios-product-expansion-x44/terrain-asterion-36.json',722350,'d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055')
 add('CityHeliosPhysicalAssetsX44/traffic-registry.json',registry,65081,'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5')
 add('CityHeliosPhysicalAssetsX44/traffic-only-elevation.bin',world/'traffic-only-terrain-x36/traffic-only-elevation.bin',1049904,'b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9')
 add('CityAsterionFacadePrior/SupplementReceipt.v1.json',prior/'supplement/SupplementReceipt.v1.json',4761,'9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226')
 add('CityAsterionFacadePrior/ExtraFacades.native.bin',prior/'supplement/ExtraFacades.native.bin',401080,'7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7')
 add('CityAsterionFacades/AsterionFacadeReceipt.json',facades/'AsterionFacadeReceipt.json',35955,'1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c')
 add('CityAsterionFacades/AsterionFacades.native.bin',facades/'AsterionFacades.native.bin',2866988,'28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166')
 add('CityAsterionLandmarks/AssetPack.v1.json',frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json',61462,'8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')
 add('CityAsterionGlow/BuildingGlowManifest.v1.json',frame/'helios-product-glow-x42/BuildingGlowManifest.v1.json',1559,'3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25')
 add('CityAsterionGlow/BuildingGlow.native.bin',frame/'helios-product-glow-x42/BuildingGlow.native.bin',78884,'e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764')
 return src
def asset_rows(rows,extra):
 need(len(rows)==82 and not set(rows)&set(extra),'original product inventory')
 full=dict(rows)
 full.update({k:{'bytes':len(v),'sha256':sha(v)} for k,v in extra.items()})
 return full
def write_assets(root,extra):
 for name,b in extra.items():
  p=root/name;p.parent.mkdir(parents=True,exist_ok=True)
  need(not p.exists(),'duplicate resource '+name);p.write_bytes(b)
 return sorted({n.split('/')[0] for n in extra})
def shaders(owner,d,paths):
 p=dict(paths);original=p['Buildings'][0];extra=HERE.parent/'city-facade-dynamic/DynamicVertex.metal.txt'
 need(sha(original.read_bytes())=='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d','original shared facade shader')
 need(sha(extra.read_bytes())=='5de9d74aa50a642b2d7db70dd53bcabdb6e4c04b42542c3e524ced10456468c9','dynamic vertex shader')
 dynamic=d/'DynamicFacade.metal';dynamic.write_bytes(original.read_bytes()+b'\n'+extra.read_bytes().split(b'// Same helper invoked')[0]);p['Buildings']=[dynamic]
 p['Landmarks']=[HERE.parent/'city-landmark-metal/CityLandmarks.metal']
 p['BuildingGlow']=[owner/'native/ios/city-lab/frame/helios-product-glow-x42/CityBuildingGlow.metal']
 p['BiomeAir']=[HERE.parent/'city-biome-air/CityBiomeAir.metal']
 for n,h in [('Landmarks','c29b806f1bcdf1c22c7e6245f0fc701afb43c7c174d278c91a2e60eea7236fcf'),('BuildingGlow','7b1b18d6e28a13bf035aca6e53b4e21c55acb7e555079cb980721b153441312e'),('BiomeAir','74d1d07767a4740ba925e18831b9afec6b6854f693da7e37a08fed70de389772')]:
  need(sha(p[n][0].read_bytes())==h,'source shader '+n)
 rows={n:[{'name':q.name,'bytes':q.stat().st_size,'sha256':sha(q.read_bytes())} for q in files] for n,files in p.items()}
 return p,rows
def main():
 owner,registry,facades=map(lambda p:Path(p).resolve(),sys.argv[1:])
 build=load('build39',HERE.parent/'product-package/build.py')
 with tempfile.TemporaryDirectory(prefix='asterion-product-plan-') as name:
  d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
  rows,old,paths=build.assembly.asset_and_shaders(owner,d)
  need(sha(canonical(rows))==build.recipe.RESOURCE_SHA and sha(canonical(old))==build.recipe.SHADER_SHA,'original build39 assets')
  prior=d/'prior';subprocess.run([sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',prior],check=True)
  full=asset_rows(rows,plan(owner,registry,facades,prior));_,s=shaders(owner,d,paths)
  print('ASHLEY_ASTERION_PRODUCT_PACKAGE_PLAN resources='+str(len(full))+' resourceSHA='+sha(canonical(full))+' shaderPlans='+str(len(s))+' shaderSHA='+sha(canonical(s)))
if __name__=='__main__':main()
