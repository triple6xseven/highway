#!/usr/bin/env python3
"""Retain every original source byte and append private exact vertex variants."""
from pathlib import Path
import hashlib,sys
H=lambda b:hashlib.sha256(b).hexdigest()
raw=Path(sys.argv[1]).read_bytes();assert H(raw)=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146'
s=raw.decode()
a=s.index('vertex CityTerrainVarying cityTerrainContextVertex(');b=s.index('\n}',a)+2
orig=s[a:b]
def once(s,a,b):
 assert s.count(a)==1;return s.replace(a,b,1)
cand=once(orig,'cityTerrainContextVertex','cityTerrainContextZeroVertex')
for old,new in [('dirtRoute(p.xz)','float2(60.f,0.f)'),('gardens.sample(terrainGardenSampler,p.xz/2160.0f+0.5f,level(0.0f))','float4(0.f)'),('bendField.sample(terrainNearestSampler,float2(uv.y,0.5f),level(0.0f)).r','0.f')]:
 cand=once(cand,old,new)
def diagnostic(q,name):
 q=q.replace('vertex CityTerrainVarying '+('cityTerrainContextZeroVertex' if 'ZeroVertex' in q else 'cityTerrainContextVertex'),'vertex TerrainZeroProbeVary '+name,1)
 q=once(q,'texture2d<float> heights [[texture(2)]])','texture2d<float> heights [[texture(2)]],constant uint4& grid [[buffer(3)]])')
 return once(q,'return out;', '''// Actual vertex-stage outputs, without varying or normalized color conversion.
    TerrainZeroProbeVary o;
    uint id=instanceID*grid.x+vertexID;
    uint2 pixel=uint2(id%grid.y,id/grid.y);
    float2 uvPoint=(float2(pixel)+0.5f)/float2(grid.y,grid.z);
    o.position=float4(uvPoint.x*2.f-1.f,1.f-uvPoint.y*2.f,0.f,1.f);
    o.pointSize=1.f;
    o.clip=as_type<uint4>(out.position);
    o.worldLane=as_type<uint4>(float4(out.world,out.laneShift));
    o.ink=as_type<uint4>(out.localInk);
    o.trailDistrict=uint4(as_type<uint2>(out.trailMark),out.hasDistrictFinish,0xfacecafeu);
    return o;''')
suffix='''

// Private offscreen exact-terrain vertex experiment. All original shaders
// above are byte-identical. No product admission.
'''+cand+'''
struct TerrainZeroProbeVary {
    float4 position [[position]];
    float pointSize [[point_size]];
    uint4 clip [[flat]],worldLane [[flat]],ink [[flat]],trailDistrict [[flat]];
};
struct TerrainZeroProbePixel {
    uint4 clip [[color(0)]],worldLane [[color(1)]],ink [[color(2)]],trailDistrict [[color(3)]];
};
'''+diagnostic(orig,'cityTerrainZeroProbeStock')+'\n'+diagnostic(cand,'cityTerrainZeroProbeCandidate')+'''
fragment TerrainZeroProbePixel cityTerrainZeroProbeFragment(TerrainZeroProbeVary in [[stage_in]]) {
    TerrainZeroProbePixel o;
    o.clip=in.clip;o.worldLane=in.worldLane;o.ink=in.ink;o.trailDistrict=in.trailDistrict;
    return o;
}
'''
output=raw+suffix.encode();Path(sys.argv[2]).write_bytes(output)
print('SHADER_EXACT_PREFIX',H(raw),'append',len(suffix),'candidate',H(output))
