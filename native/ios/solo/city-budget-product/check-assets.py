"""Independent exact resource proof for Build51 before any Apple compile."""
from pathlib import Path
import hashlib,json,stat,sys,zipfile
def sha(x):return hashlib.sha256(x).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def verify(ipa,manifest,height):
 assert sha(ipa.read_bytes())=='ed5a61db8c38ff2e8fd4ddf89e68946ee8bc9635d030334d54a9d4036da2cd5a'
 m=json.loads(manifest.read_bytes())
 r=m['resources']
 assert len(r)==95 and sha(canonical(r))=='726353cfa74df979985c38ddce3e61a4d08930ca19f3d8908ec82b28536406c7'
 with zipfile.ZipFile(ipa) as z:
  assert len(z.infolist())==116 and len(set(z.namelist()))==116 and all(not stat.S_ISLNK(v.external_attr>>16) for v in z.infolist())
  for n,b in r.items():
   actual=z.read('Payload/HighwayNative.app/'+n)
   assert len(actual)==b['bytes'] and sha(actual)==b['sha256']
 for name,size,digest in [('height.bin',2178592,'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),('height.json',28271,'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')]:
  f=height/name
  assert f.is_file() and not f.is_symlink()
  data=f.read_bytes();assert len(data)==size and sha(data)==digest
  dest='CityFullHeightStoreV1/'+name
  assert dest not in r;r[dest]={'bytes':size,'sha256':digest}
 assert len(r)==97 and sha(canonical(r))=='7140b010dc8a96028a460b3c79c74df82696cb125b7ce53b5f663e876c2b7bbe'
 print('ASHLEY_CITY_BUILD51_RESOURCE_PLAN_PASS oldAssets=95 heightLeaves=2 resultAssets=97 oldIPAExact=true newIPA=false')
if __name__=='__main__':verify(*map(Path,sys.argv[1:]))
