"""Fix observed actual SDK dictionary inference, exactly one controller line."""
from pathlib import Path
import hashlib,json,sys
src,out=map(Path,sys.argv[1:]);assert not out.exists()
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(f):return sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
files={p.name:p.read_bytes()for p in src.iterdir()};assert len(files)==344 and digest(files)=='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654'
name='TidalLiveController.swift';s=files[name].decode()
a='let input=attempted.map{["steer":$0.steer,"throttle":$0.throttle,"brake":$0.brake,"handbrake":$0.handbrake,"nitro":$0.nitro ? 1:0]} ?? [:]'
b='let input:[String:Double]=attempted.map{ c -> [String:Double] in ["steer":c.steer,"throttle":c.throttle,"brake":c.brake,"handbrake":c.handbrake,"nitro":c.nitro ? 1.0:0.0]} ?? [:]'
assert s.count(a)==1;old=sha(files[name]);files[name]=s.replace(a,b).encode()
out.mkdir();[(out/n).write_bytes(v)for n,v in files.items()]
print('BUILD58_R2_GRAPH',digest(files),'changedOnly='+name,'old='+old,'new='+sha(files[name]))
