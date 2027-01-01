#!/usr/bin/env python3
"""Independent source-composition guards; no writes to anybody else's inputs."""
from pathlib import Path
import shutil, sys, tempfile
from compose import BASE, FINAL, graph, pin, prove, safe_output, compose, assert_active, PATCH
assert_active();assert len(sys.argv)==7
repo,owner,base,final,healthreceipt,composereceipt=map(Path,sys.argv[1:])
old,new=graph(base,BASE),graph(final,FINAL)
negative=[]
def reject(name,call):
 try:call()
 except (AssertionError,ValueError,FileNotFoundError):
  negative.append(name)
 else:raise AssertionError('accepted '+name)
with tempfile.TemporaryDirectory() as d:
 d=Path(d); copy=d/'copy';shutil.copytree(base,copy)
 leaf=copy/'CityRouteStopEvidence.swift';data=leaf.read_bytes();leaf.write_bytes(data+b'\n')
 reject('wrong input receipt/graph',lambda:graph(copy,BASE))
 leaf.write_bytes(data+b'\nprivate let reproPIN = false\n')
 reject('future PIN graph must get a new exact receipt',lambda:graph(copy,BASE))
 leaf.write_bytes(data)
 leaf.unlink();leaf.symlink_to(base/leaf.name)
 reject('symlink input',lambda:graph(copy,BASE))
 leaf.unlink();leaf.write_bytes(data)
 (copy/'README').write_text('extra leaf')
 reject('extra input',lambda:graph(copy,BASE))
 bad=dict(new);bad['CityX44StreetPlacements.swift']+=b'\n'
 reject('unrelated owner changed',lambda:prove(repo,owner,old,bad,healthreceipt))
 bad=dict(new);bad['TidalSportSession.swift']=old['TidalSportSession.swift']
 reject('missing Tidal diagnostic owner',lambda:prove(repo,owner,old,bad,healthreceipt))
 health=d/'health.json';health.write_bytes(healthreceipt.read_bytes()+b'\n')
 reject('tampered Health/Send receipt',lambda:prove(repo,owner,old,new,health))
 reject('existing/owned input as output',lambda:safe_output(base,repo,owner,base))
 reject('new child of input as output',lambda:safe_output(base/'new',repo,owner,base))
 fake=d/'fake-overlay.py';fake.write_text('pass\n')
 reject('non-pinned Tidal patch',lambda:pin(fake,PATCH['overlay.py']))
 # Full second deterministic composition, new path, same independent graph.
 second=d/'second';receipt=d/'receipt.json'
 compose(repo,owner,base,second,healthreceipt,receipt)
 assert graph(second,FINAL)==new and receipt.read_bytes()==composereceipt.read_bytes()
 assert graph(base,BASE)==old and graph(final,FINAL)==new
print('TIDAL_HEALTH_SEND_NEGATIVES_PASS count='+str(len(negative))+' rejected='+repr(negative)+' cleanRepeat=true inputUnchanged=true')
