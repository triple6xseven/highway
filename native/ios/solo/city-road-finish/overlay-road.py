#!/usr/bin/env python3
"""One exact isolated shader overlay. Swift graph / resource ABI unchanged.
Usage: overlay-road.py EXACT_GENERATED_TERRAIN_MSL NEW_MSL
Allowed exact base or independently frozen linear contact profile; no blind patch.
"""
from pathlib import Path
import hashlib,sys
here=Path(__file__).resolve().parent;p,out=map(Path,sys.argv[1:]);raw=p.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest();base=sha(raw);assert base in ('efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146','996093d2f2b0526b7c1871c79ad295884181aa1b737270c18839dccd10848a6f'),base
s=raw.decode();snippet=(here/'RoadDryAggregate.metalh').read_text();marker='constant bool contextOuter [[function_constant(0)]];';assert s.count(marker)==1;s=s.replace(marker,snippet+'\n'+marker)
a='        asphalt+=srcUniform.haze.xyz*shine*(.14f+.49f*pools+.13f*wet);'
b='''        const float roadFinish=roadDryAggregateMask(a,dist,suburb,court,srcUniform.time.z,srcUniform.time.w,srcUniform.storm.y,srcUniform.effects.x);
        if(roadFinish>0.f){
          float2 materialTerms=roadDryAggregateTerms(n,roadFinish);
          asphalt+=materialTerms.x;
          asphalt+=srcUniform.haze.xyz*shine*(.14f+.49f*pools+.13f*wet)*materialTerms.y;
        }else{
          asphalt+=srcUniform.haze.xyz*shine*(.14f+.49f*pools+.13f*wet);
        }'''
assert s.count(a)==1;s=s.replace(a,b);assert s.replace(b,a).replace(snippet+'\n'+marker,marker).encode()==raw
# Exact source-level unchanged outside two insertion sites. All vertex,
# texture/sampler, shader function constants, emission, marks, shore,
# fog, contact, and output-transfer bytes retained, no added samples.
for pattern in ('.sample(','[[texture(','[[buffer(','fragment float4','vertex CityTerrainVarying','discard_fragment()'):
 assert s.count(pattern)==raw.decode().count(pattern),(pattern,s.count(pattern))
assert not out.exists();out.write_text(s);print('ROAD_MSL_OVERLAY_PASS base='+base+' candidate='+sha(out.read_bytes())+' unchangedOutsideHooks=true texturesDrawUniformsUnchanged=true')
