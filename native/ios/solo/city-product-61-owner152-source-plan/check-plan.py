"""Reproduce the source plan and check fail-closed input/overwrite negatives. No Apple or product run."""
from pathlib import Path
import json,sys,subprocess,shutil,hashlib
D=Path(__file__).resolve().parent
base,visual,combined,archive,manifest,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists();out.mkdir()
def call(args):
    p=subprocess.run([sys.executable,'-B',str(D/'prepare.py'),*map(str,args)],text=True,capture_output=True)
    return p
args=[base,visual,combined,archive,manifest,out/'good']
p=call(args);assert p.returncode==0,p.stderr;print(p.stdout,end='')
r=json.loads((out/'good/source-plan.json').read_bytes())
assert r['candidateGraph']=='c6afc58837128842e456246c585ba66d06095c0e91e325226370e0316236a3f5'
assert r['futureResourceInventory']=='8d89d20bb8d24c00a88be36987fd56ab4f6f9405f3dca04093da4413b231236a'
assert r['compileFlagEnabled']==False and r['productActivation']==False and r['ipaCreated']==False
bad=out/'bad-archive.json';bad.write_bytes(archive.read_bytes()+b'\n')
foreign=out/'bad-manifest.json';foreign.write_bytes(manifest.read_bytes()+b'\n')
graph=out/'bad-combined';shutil.copytree(combined,graph);s=graph/'CityGroundedWallResponse.swift';s.write_bytes(s.read_bytes()+b'\n')
refusals=0
for replaced in [(3,bad),(4,foreign),(2,graph),(5,out/'good')]:
    q=args[:];q[replaced[0]]=replaced[1]
    if replaced[0]!=5:q[-1]=out/f'bad-output-{refusals}'
    result=call(q);assert result.returncode!=0
    if replaced[0]!=5:assert not q[-1].exists()
    refusals+=1
# Exact future flags remain a textual proposal, never a build invocation.
print('CITY152_BUILD61_PLAN_NEGATIVE_PASS refusals='+str(refusals)+' archiveTamper=true manifestTamper=true conflictingOwner=true noOverwrite=true productActivation=false')
