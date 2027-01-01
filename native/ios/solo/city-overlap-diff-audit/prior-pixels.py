"""Authenticated previous artifact: exact union of changed pixel coordinates."""
from pathlib import Path
import hashlib,json,zipfile,re,sys,collections
SHA='adf75759aa4609b5119d1e31d064496fe2d0a4c95f9b1437ff89132968cfafca'
MODES=['A1','A2','B','C']; TICKS=[0,1,8880,8881,9120,9121,9360,9361]
FRAME=re.compile(r'^ASHLEY_CITY_PAIR_FRAME tick=(\d+) owner=(\d+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',re.M)
def extract(archive):
 assert hashlib.sha256(archive.read_bytes()).hexdigest()==SHA
 result={}
 with zipfile.ZipFile(archive) as z:
  lines={m:{int(t):(owner,rgba,depth,draws) for t,owner,rgba,depth,draws in FRAME.findall(z.read(f'overlap-results/{m}.log').decode())} for m in MODES}
  assert all(len(x)==104 for x in lines.values())
  for t in TICKS:
   image=[];zs=[]
   for m in MODES:
    for label,arr,hashval in [('bgra',image,lines[m][t][1]),('depth',zs,lines[m][t][2])]:
     raw=z.read(f'overlap-results/{m}/{t}.{label}')
     assert len(raw)==986*455*4 and hashlib.sha256(raw).hexdigest()==hashval
     arr.append(raw)
   assert all(x==zs[0] for x in zs)
   coords=[]
   for n in range(986*455):
    p=n*4
    if any(v[p:p+4]!=image[0][p:p+4] for v in image[1:]):
     assert all(v[p+3]==image[0][p+3] for v in image)
     coords.append([n%986,n//986])
   if coords:
    result[str(t)]=coords
    print('PRIOR_PIXEL_UNION',t,len(coords),'evenX',sum(x%2==0 for x,y in coords),'bbox',[min(x for x,y in coords),min(y for x,y in coords),max(x for x,y in coords),max(y for x,y in coords)])
 return {'artifactSHA':SHA,'width':986,'height':455,'pixelUnion':result}
if __name__=='__main__':
 p,out=map(Path,sys.argv[1:]);assert not out.exists();out.write_text(json.dumps(extract(p),indent=2,sort_keys=True)+'\n')
