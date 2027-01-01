#!/usr/bin/env python3
"""No mock success receipt, actual link or live readiness generation."""
from pathlib import Path
import hashlib,json,shutil,sys,tempfile
import plan61 as q
import package61 as p
base,new,ipa,pub,prior,job,sdk,oldready=map(Path,sys.argv[1:])
def rejected(n,f):
 try:f()
 except (AssertionError,ValueError,TypeError,KeyError,FileNotFoundError):
  print('REFUSED',n)
 else:raise AssertionError(n+' unexpectedly accepted')
q.make(base,new,ipa,pub,prior,job,sdk)
p.plan()
with tempfile.TemporaryDirectory(prefix='build61-negative-') as name:
 r=Path(name)
 clone=r/'copy';shutil.copytree(new,clone)
 (clone/'CityLateFrameShadow.swift').write_bytes((clone/'CityLateFrameShadow.swift').read_bytes()+b'\n')
 rejected('mutated helper graph',lambda:q.check_graph(base,clone))
 rejected('prior graph instead of 346',lambda:q.check_graph(base,base))
 rejected('prior-link archive is not shadow SDK',lambda:q.evidence(prior,job,prior))
 rejected('SDK artifact not prior link',lambda:q.evidence(sdk,job,sdk))
 bad=r/'mutated-donor.ipa';bad.write_bytes(ipa.read_bytes()+b'\0')
 rejected('changed donor bytes',lambda:q.donor(bad))
 rejected('prior enabled server receipt cannot qualify new shadow',lambda:p.check_server(oldready,q.DONOR_READINESS,'0'*40))
 rejected('missing live server evidence',lambda:p.check_server(None,None,'0'*40))
 fake=r/'empty.json';fake.write_text('{}')
 rejected('receipt booleans alone insufficient',lambda:p.check_server(fake,q.sha(fake.read_bytes()),'0'*40))
 rejected('no new Apple link facts',lambda:p.verify_actual(prior,job,fake))
 _,old,_,_=q.donor(ipa)
 rejected('old Build60 executable cannot be relabelled',lambda:q.link_receipt(p.plan(),old[q.EXE],'0'*40,'Apple Swift version','26.5'))
 out=r/'out'
 rejected('assembly with old link/missing server gate cannot create IPA',lambda:p.assemble(ipa,prior,job,fake,oldready,q.DONOR_READINESS,out))
 assert not out.exists()
 print('BUILD61_SHADOW_NEGATIVE_GATES_PASS noIPA=true noServerTraffic=true')
