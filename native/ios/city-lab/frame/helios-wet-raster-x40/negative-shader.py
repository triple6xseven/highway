"""One exact test-only branch substitution; original generated MSL untouched."""
import hashlib,sys
from pathlib import Path
assert len(sys.argv)==3
a=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(a).hexdigest()=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146'
old=b'color+=float3(.19f,.89f,1.f)*shallow*pow(srcUniform.time.z,2.f)*(.25f*exp(-caustic*6.f)+.059f*glow);'
new=old.replace(b'float3(.19f,.89f,1.f)',b'float3(0.f)',1)
assert a.count(old)==1
p=a.replace(old,new,1)
assert p.replace(new,old,1)==a
with Path(sys.argv[2]).open('xb') as f:f.write(p)
print('X40 negative one-expression source SHA',hashlib.sha256(p).hexdigest())
