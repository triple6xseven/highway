"""Generate exact 38-owner archive from pinned original JS; no manual geometry."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
src=owner/'native/ios/city-lab/world/helios-product-expansion-x44/export.mjs'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)=='eba77338d879500d3684040864b1d5c0f83568807b8d2dd752722518d9547b1d'
s=src.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
edit("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
edit("const fixture=fileURLToPath(new URL('./terrain-asterion-36.json',import.meta.url)),bendFile=fileURLToPath(new URL('./bends-f32.bin',import.meta.url))","const fixture="+json.dumps(str(out))+",bendFile="+json.dumps(str(out.with_suffix('.bends.bin'))))
edit("147,149,150,162,163,164,165,168","147,148,149,150,162,163,164,165,167,168")
edit("[148,166,167,181,184]","[166,181,184]")
edit("&&Object.keys(o).sort().join(',')==='area,d,h,kind,serial,top,w,x,y,z'","&&(Object.keys(o).sort().join(',')==='area,d,h,kind,serial,top,w,x,y,z'||o.tapeBeachShelter===true&&o.shelterId===3&&o.serial>=1172&&o.serial<=1180)")
edit("marketCounter,meetGate}=o","marketCounter,meetGate,tapeBeachShelter,shelterId}=o")
edit("...mouthRail===undefined?{}:{mouthRail}}","...mouthRail===undefined?{}:{mouthRail},...tapeBeachShelter===undefined?{}:{tapeBeachShelter},...shelterId===undefined?{}:{shelterId}}")
edit("marketCounter,meetGate,rail}","marketCounter,meetGate,rail,tapeBeachShelter,shelterId}")
edit("zone,seed,delay,across}=o","zone,seed,delay,across,sibling}=o")
edit("zone,seed,delay,across}","zone,seed,delay,across,sibling}")
edit("assert.equal(ids.length,36)","assert.equal(ids.length,38)")
edit("const data={schema:5","const data={schema:6")
edit("const previousBytes=await readFile(new URL('../helios-tile132-qualification-x42/terrain-helios-14.json',import.meta.url))","const previousBytes=await readFile("+json.dumps(str(src.with_name('terrain-asterion-36.json')))+")")
edit("'a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528'","'d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055'")
edit("schema:4,tiles:tiles.filter(t=>prior.includes(t.id))","schema:5,tiles:tiles.filter(t=>previous.tiles.some(p=>p.id===t.id))")
edit("'locked 36-to-14 projection'","'locked 38-to-36 projection'")
edit("CITY_ASTERION_36_ARCHIVE","ASHLEY_DAMAGE_38_ARCHIVE")
with tempfile.TemporaryDirectory(prefix='hwy-damage-export-') as name:
 p=Path(name)/'export.mjs';p.write_text(s);subprocess.run(['node',str(p),'--write'],check=True)
