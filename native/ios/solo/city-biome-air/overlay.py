"""One exact private source frame owner; inactive source evidence only."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh graph')
 files={p.name:p.read_bytes() for p in src.iterdir()};need(len(files)==296 and digest(files)==BASE,'exact prior source')
 # Keep prior qualified facade candidate as an independent source.
 f=HERE.parent/'city-facade-dynamic/CityFacadeDynamic.swift';files[f.name]=f.read_bytes()
 need(digest(files)=='aac634fc39a870ad86bce9b9b0a67044a2c072e3ed2e3fc4222f58ac1d849eae','prior facade graph')
 n='CityPracticeStage.swift';s=files[n].decode()
 s=edit(s,'    let population:CityAsterionPopulationFrame?\n    let materialWords','    let population:CityAsterionPopulationFrame?\n    let biomeAir:CityBiomeAir.Sample?\n    let materialWords')
 s=edit(s,'        var receipt:CityAsterionSourceFrame?,clock=0.0,started=false','        var receipt:CityAsterionSourceFrame?,clock=0.0,started=false\n        private var air=CityBiomeAir()')
 s=edit(s,'            guard let result=try camera.withAccepted(f,{ actual -> CityAsterionSourceFrame in','''            var candidateAir=air
            let particles=try candidateAir.update(z:b.z,masks:palette.masks,clock:next,eco:true)
            guard let result=try camera.withAccepted(f,{ actual -> CityAsterionSourceFrame in''')
 s=edit(s,'population:try population?.prepare(actual,snapshot:s),materialWords:words','population:try population?.prepare(actual,snapshot:s),biomeAir:particles,materialWords:words')
 s=edit(s,'            clock=next;started=true;receipt=result;return result','            air=candidateAir;clock=next;started=true;receipt=result;return result')
 files[n]=s.encode()
 for f in [HERE/'CityBiomeAir.swift',HERE/'CityBiomeAirMetal.swift']:files[f.name]=f.read_bytes()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print('ASHLEY_BIOME_AIR_GRAPH_PASS inputs='+str(len(files))+' graphSHA='+digest(files)+' activation=false',flush=True)
