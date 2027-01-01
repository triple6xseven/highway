"""Read exact authenticated existing geometry bytes, count potential masonry
triangles. Not a rasterized coverage/performance claim or new geometry."""
from pathlib import Path
import collections,struct,hashlib,json,sys
p=Path(sys.argv[1]);b=p/'CityPopulationAssetsV1/Buildings';base=json.loads((b/'buildings.v1.json').read_text());tc=collections.Counter();vv=collections.Counter();tri=collections.Counter();eligible=0;allrows=[]
inputs=[(b,'BuildingTiles.native.bin',base,'57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585'),(p/'CityAsterionFacadePrior','ExtraFacades.native.bin',json.loads((p/'CityAsterionFacadePrior/SupplementReceipt.v1.json').read_text()),'7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7'),(p/'CityAsterionFacades','AsterionFacades.native.bin',json.loads((p/'CityAsterionFacades/AsterionFacadeReceipt.json').read_text()),'28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166')]
for folder,file,man,digest in inputs:
 rows=man['records'] if 'records' in man else [r for r in man['rows'] if r['packed']];d=(folder/file).read_bytes();assert hashlib.sha256(d).hexdigest()==digest==man['geometrySHA256']
 for row in rows:
  allrows.append(row['id']);vo,io,n,ni,st=[row[k] for k in ('vertexOffset','indexOffset','vertices','indices','indexStride')];vv.update(d[vo+15:io:16]);tc.update({int(k):v for k,v in row['kinds'].items()});inds=struct.unpack_from('<'+('H' if st==2 else 'I')*ni,d,io)
  assert all(i<n for i in inds) and hashlib.sha256(d[vo:io]).hexdigest()==row['vertexSHA256'] and hashlib.sha256(d[io:io+ni*st]).hexdigest()==row['indexSHA256']
  for i in range(0,ni,3):
   ia,ib,ic=inds[i:i+3];tag=d[vo+16*ia+15];assert all(d[vo+16*v+15]==tag for v in (ia,ib,ic));tri[tag]+=1
   if tag not in [0,4,5]:continue
   aa,bb,cc=[struct.unpack_from('<fff',d,vo+16*j) for j in (ia,ib,ic)];u=[b-a for a,b in zip(aa,bb)];v=[c-a for a,c in zip(aa,cc)];nn=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);n2=sum(q*q for q in nn)
   if n2>1e-14 and abs(nn[1])/(n2**.5)<=.72:eligible+=1
assert len(allrows)==len(set(allrows))==177 and tc==collections.Counter({k:v*3 for k,v in tri.items()})
print(json.dumps({'authenticatedRows':len(allrows),'sourceVertices':sum(vv.values()),'sourceTriangles':sum(tri.values()),'opaque0_4_5Triangles':sum(tri[k] for k in [0,4,5]),'nondegenerateVerticalPotentialTriangles':eligible,'excludedDynamicRawTriangles':sum(v for k,v in tri.items() if k>=160),'actualVisibleCoverage':False,'actualGPU':False},sort_keys=True))
