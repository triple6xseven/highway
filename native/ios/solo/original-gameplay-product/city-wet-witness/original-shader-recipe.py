#!/usr/bin/env python3
# Exact already-qualified original13 Mac shader source construction, no workflow or product changes.
from pathlib import Path
import hashlib,json,sys,subprocess
SHADER='389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c'
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert sha(b)==h,p;return b
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def shader_sources(repo,owner,d):
 lab=owner/'native/ios/city-lab';frame=lab/'frame';ios=lab.parent
 shaders=d/'shader-source';shaders.mkdir();player=shaders/'player'
 run('node',frame/'terrain/visual-context-draw/make-context-shader.mjs',shaders/'Terrain.metal')
 run('node',lab/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',shaders/'Traffic.metal')
 run(sys.executable,'-B',frame/'advanced-player-draw-x33/make-player-overlays.py',player)
 original=pinned(lab/'world/city-buildings-visual-x34/CityBuildingsVisual.metal','267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d')
 extra=pinned(repo/'native/ios/solo/city-facade-dynamic/DynamicVertex.metal.txt','5de9d74aa50a642b2d7db70dd53bcabdb6e4c04b42542c3e524ced10456468c9')
 dynamic=shaders/'DynamicFacade.metal';dynamic.write_bytes(original+b'\n'+extra.split(b'// Same helper invoked')[0]);assert sha(dynamic.read_bytes())=='55e39bee43d776c3795c46c06197edb6c8c03166b24607e56404b8a9096ca750'
 m=json.loads((lab/'app/native-mode-integration-x34/SourceJoinManifest.json').read_text());defaults=[]
 for r in m['defaultMetalSources']:
  p=ios/r['path'];assert len(pinned(p,r['sha256']))==r['bytes'];defaults.append(p)
 paths={'Terrain':[shaders/'Terrain.metal'],'Traffic':[shaders/'Traffic.metal'],'Street':[frame/'street-draw-x30/CityStreetDraw.metal'],
        'Player':[player/'ZxcAdvancedPlayer.metal'],'Sky':[frame/'advanced-sky-draw-x33/CityAdvancedSky.metal'],
        'Buildings':[dynamic],'Skyline':[lab/'world/city-skyline-visual-x34/CitySkyline.metal'],
        'Palm':[ios/'renderer/assets/contract/palm-pack/metal/PalmMaterial.metal'],'Parked':[lab/'world/vehicle-traffic-parked-x34/CityParkedTraffic.metal'],
        'default':defaults,'Landmarks':[repo/'native/ios/solo/city-landmark-metal/CityLandmarks.metal'],
        'BuildingGlow':[frame/'helios-product-glow-x42/CityBuildingGlow.metal'],'BiomeAir':[repo/'native/ios/solo/city-biome-air/CityBiomeAir.metal']}
 rows={n:[{'name':p.name,'bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in q] for n,q in paths.items()}
 assert len(paths)==13 and sha(canonical(rows))==SHADER,sha(canonical(rows))
 pinned(paths['Palm'][0],'f5d311352a00ca9bda1e8c653fd8ae2f7f8b12d6e51ce7901999f66b4a541e2a')
 return paths,rows

