"""Preserve non-matched historical source compiler graph without adding
CityFullCollisionStore to old lightweight archive tests. Matched build
uses typealias to the already-existing raw DTO, no duplicate runtime type.
Non-matched scope cannot admit any137 records; identical DTO shape is only
needed for compile-time old archive decoding and rule declaration."""
from pathlib import Path
import sys,hashlib,json
g,out=map(Path,sys.argv[1:]);assert not out.exists();sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in g.iterdir()}
def digest(f):return sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert digest(files)=='afafa9623d843354b217f4371316e742257d756768a8486f124b18cb1f8e2f69'
key='CityTileArchive.swift';s=files[key].decode();old='CityFullStaticRecord.OrchidStem?';assert s.count(old)==2;s=s.replace(old,'CityArchiveOrchidStem?')
tag='struct CityStaticCollider: Decodable, Equatable {'
assert s.count(tag)==1
s=s.replace(tag,'''#if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
typealias CityArchiveOrchidStem = CityFullStaticRecord.OrchidStem
#else
// The historical lightweight archive compiler has no matched raw store.
// This exact source wire DTO is never admitted by any non-matched scope.
struct CityArchiveOrchidStem:Decodable,Equatable {
    let x,y,z,height,turn,h,base,tip:Double
    let color:Int
}
#endif
'''+tag)
files[key]=s.encode();out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()];print('OBSERVED137_COMPAT_ALIAS',digest(files),'changed=CityTileArchive.swift matchedActualTypealias=true noProductFlag=true')
