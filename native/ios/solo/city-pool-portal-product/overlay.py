"""One exact Build54 candidate. Only qualified original pool/portal walls
and route-stop observation, never widen the 38-tile scope."""
from pathlib import Path
import tempfile,hashlib,json,sys,subprocess
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def digest(f):return sha((json.dumps({n:sha(b) for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
base,out=map(Path,sys.argv[1:]);assert not out.exists()
f={p.name:p.read_bytes() for p in base.iterdir()}
assert len(f)==342 and digest(f)=='c4f506c0d796f14bf870afcb49034fb463fb2e57d47cabb5cc01801f3d35baff'
n='CityGroundedWallResponse.swift'
assert sha(f[n])=='1686303aa731e9ce0d7dd76508e49edabfc41bc7589bca52b8c66e6700102992'
with tempfile.TemporaryDirectory() as td:
    raw=Path(td)/n;raw.write_bytes(f[n])
    subprocess.run(['patch',str(raw)],input=(HERE/'wall-pool-portal.patch').read_bytes(),check=True)
    updated=raw.read_bytes()
assert sha(updated)=='72468241e0d170590c077c5ee2a01b036797bb6c1bedde0df4b38937c90790eb'
f[n]=updated
# Exactly the same conservative index ranges qualified on actual Apple GPU
# in run 53058621910 (252 full/culled pairs, byte-identical color/depth).
# Build once off main; the renderer keeps one reusable range list. Only
# the camera draw is filtered, NEVER either static shadow caster page.
mesh='TidalVisibilityPlan.swift'
plan=HERE.parents[1]/'nextgen-visibility'/mesh
assert sha(plan.read_bytes())=='ea84e687e1b19dc094cbb9cf4b0f1d337dfb7b55b9b7ba317373072ba074781b'
assert mesh not in f
f[mesh]=plan.read_bytes()
renderer=f['TidalLiveMetal.swift']
assert sha(renderer)=='372fff56d68847986a520ab9bf5d2834bfd9c7a5aff08d529e788d2dffebd57e'
r=renderer.decode()
def change(old,new):
    global r
    assert r.count(old)==1,old
    r=r.replace(old,new,1)
change('    private let indexCount: Int, paint: SIMD4<Float>, rim: SIMD4<Float>',
       '    private let indexCount: Int, paint: SIMD4<Float>, rim: SIMD4<Float>\n    private let visibilityPlan:TidalVisibilityPlan\n    @MainActor private var visibilityRanges:[TidalVisibilityPlan.Range]=[]')
change('        indexCount = mesh.indices.count','        indexCount = mesh.indices.count\n        visibilityPlan = try TidalVisibilityPlan(mesh:mesh,maxTriangles:2048)')
change("""        e.setFragmentTexture(atlas,index: 0)
        e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount,indexType: .uint32,indexBuffer: terrainIndices,indexBufferOffset: 0)
        if includeCar {""","""        e.setFragmentTexture(atlas,index: 0)
        if visibilityRanges.capacity < visibilityPlan.chunkCount {visibilityRanges.reserveCapacity(visibilityPlan.chunkCount)}
        _=visibilityPlan.ranges(clip:.init(c0:c.clip0,c1:c.clip1,c2:c.clip2,c3:c.clip3),into:&visibilityRanges)
        for range in visibilityRanges {
            e.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint32,indexBuffer:terrainIndices,indexBufferOffset:range.start*4)
        }
        if includeCar {""")
# Exact equality of the shadow caster section (first indexed draw).
a=renderer.decode().index('            e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount')
old=renderer.decode()[a:renderer.decode().index('        e.setRenderPipelineState(sky)',a)]
assert old in r
f['TidalLiveMetal.swift']=r.encode()
out.mkdir()
for name,body in f.items():(out/name).write_bytes(body)
print('ASHLEY_CITY_POOL_PORTAL_GRAPH_PASS inputs=343 graphSHA='+digest(f)+' scope38Unchanged=true exactQualifiedPatch=true')
