"""Private source observer: append pressure/underside receipts only. Original
pinned Git source is preserved in a separate workspace source directory.
"""
from pathlib import Path
import sys,subprocess,tarfile,io,hashlib,shutil
repo,dest=map(Path,sys.argv[1:]);dest.mkdir(exist_ok=False)
pin='9c9b6057e748332cb172de3b7a96a4158debb9c6';tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert subprocess.check_output(['git','-C',str(repo),'rev-parse',pin+':src'],text=True).strip()==tree
original=dest/'original';obs=dest/'observer';original.mkdir()
archive=subprocess.check_output(['git','-C',str(repo),'archive',pin,'src'])
with tarfile.open(fileobj=io.BytesIO(archive))as f:f.extractall(original,filter='data')
(original/'package.json').write_text('{"type":"module"}')
shutil.copytree(original,obs)
p=obs/'src/city/walls.js';raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'
s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
edit('function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n  __routeWitness.push({kind:"strike",serial:__routeSerial,nx,nz,depth,x:game.player.x,z:game.player.z});')
edit('    const b=nearby[i]','    const b=nearby[i];__routeSerial=b.serial')
edit('if(previousY+height<=bottom&&p.airV>0){','if(previousY+height<=bottom&&p.airV>0){\n      __routeWitness.push({kind:"underside",serial:__routeSerial,x:p.x,z:p.z});')
s+='\nlet __routeWitness=[],__routeSerial=-1;export function drainRouteWitness(){const r=__routeWitness;__routeWitness=[];return r}\n'
p.write_text(s)
print('SOURCE_ROUTE_OBSERVER',tree,hashlib.sha256(p.read_bytes()).hexdigest())
