#!/usr/bin/env python3
"""Select only real declarations needed by the host and Metal harness."""
from pathlib import Path
import sys
g,t=map(Path,sys.argv[1:])
def cut(name,a,b,out,preamble='import Foundation\n#if canImport(simd)\nimport simd\n#endif\n'):
    s=(g/(name+'.swift')).read_text();i=s.index(a);j=s.index(b,i)
    (t/(out+'.swift')).write_text(preamble+s[i:j])
cut('CityVehiclePose','struct CityVehicleModel:Equatable','/// Immutable projection','CarModel')
if len(sys.argv)>3:raise AssertionError()
if sys.platform=='darwin':
    cut('CityVehicleDrawContract','struct CityVehicleDrawResource:Equatable','/// Bounded fixed','StockResource')
    cut('ZxcMaterialMetal','struct ZxcMaterialUniforms','final class ZxcMaterialMetal','StockUniforms')
    cut('CityStageAdvancedMetalResources','enum CityDrawableAttachmentPolicy','struct CityLandmarkBundlePaths','AttachmentPolicy','import Foundation\nimport Metal\n')
    s=(g/'CityStageAdvancedMetalResources.swift').read_text();a=s.index('extension CityDrawableAttachmentPolicy');b=s.index('struct CityDrawableContractFailure',a)
    with (t/'AttachmentPolicy.swift').open('a') as f:f.write(s[a:b])
