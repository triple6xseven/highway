#!/usr/bin/env python3
"""Actual selected resource mutation negative: certifier must refuse."""
import subprocess,tempfile,sys
from pathlib import Path
src=Path(sys.argv[1])/'CityComposedVisualAssetsV1'
here=Path(__file__).parent
mutations=['CityTerrainVisualContextV1/TerrainVisualContextManifest.json','CityTerrainVisualContextV1/TerrainRegions.bin','CityTerrainVisualContextV1/TerrainLODVertices.bin','CityTerrainVisualContextV1/HeightField.r32f','CityPracticeAssets/textures/bendField.bin','CityPracticeAssets/textures/gardens.bin']
for leaf in mutations:
 with tempfile.TemporaryDirectory() as d:
  base=Path(d)/'CityComposedVisualAssetsV1';base.mkdir()
  for f in mutations:
   orig=src/f;path=base/f;path.parent.mkdir(parents=True,exist_ok=True)
   if f==leaf:
    b=bytearray(orig.read_bytes());b[len(b)//2]^=1;path.write_bytes(b)
   else:path.symlink_to(orig)
  r=subprocess.run([sys.executable,'-B',str(here/'terrain-certificate.py'),d,d],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  assert r.returncode!=0 and not (Path(d)/'terrain-tile-certificates.bin').exists() and not (Path(d)/'eligible-bits.bin').exists(),leaf
print('TERRAIN_CERTIFICATE_NEGATIVE_PASS',len(mutations),'tampered immutable leaves refused atomically')
