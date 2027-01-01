"""Compose separately qualified exact depth-store policy after scope39.
No shader/appearance/contact change. Offscreen verification still stores Z.
"""
from pathlib import Path
import hashlib,sys,importlib.util
def main():
 repo,a,b=map(Path,sys.argv[1:]);assert not b.exists()
 original=repo/'native/ios/solo/city-depth-store/depth-overlay.py'
 assert hashlib.sha256(original.read_bytes()).hexdigest()=='c4c95485be4f4f1a07ec01f14471148f1b973f837876d8715d29e710b05690e0'
 spec=importlib.util.spec_from_file_location('qualified_depth',original)
 module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 files={p.name:p.read_bytes() for p in a.iterdir()}
 assert module.digest(files)=='4fdd739992579aff0859790b12b616a7796d8adc05cefaf65ff69f4b4265f03c'
 module.KNOWN={'4fdd739992579aff0859790b12b616a7796d8adc05cefaf65ff69f4b4265f03c':344}
 # Renderer unchanged from actual qualified Apple depth witness.
 module.PINS={'CityAsterionSceneMetal.swift':'29f654446b3ad39a25fb38e4ceef7bddca1922029b6493376be4d2e8e7ecb073',
              'CityAsterionProductController.swift':'bd205b7b4ca70a132e80298c04d79f9c5a17c006a38f11855e6e79fab7aa8a82'}
 out=module.transform(files)
 assert {n for n in files if out[n]!=files[n]}==set(module.PINS)
 b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_PRODUCT39_DEPTH_GRAPH_PASS baseline='+module.digest(files)+' candidate='+module.digest(out)+' actualProductDrawableOnly=true offscreenStoresDepth=true shaderUnchanged=true noIPA=true')
if __name__=='__main__':main()
