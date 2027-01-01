# Small isolated candidate extension; no checkout mutation, no shipping grants.
# Parent exact source pins enforced before producing scratch variants.
from pathlib import Path
import sys,hashlib
src,force,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
def read(p,expected):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==expected,(p,hashlib.sha256(b).hexdigest());return b.decode()
def repl(s,a,b):
 assert s.count(a)==1,a;return s.replace(a,b)
s=read(src/'CityAuthoredRampFlightCandidate.swift','ed93d46a33aae18774337b08d2f7da3274fc4cc6d86397d455ce84d2ae69b61f')
s=repl(s,'func prepare(_ i:Input,token requested:Token)throws->Prepared {','func prepare(_ i:Input,token requested:Token,resolveNext:((Flight.Motion,Double)throws->Flight.Floor)?=nil)throws->Prepared {')
s=repl(s,'let settled=try vertical.advance(vertical:old.vertical,motion:fInput,suspension:s,prior:i.prior,next:i.next)','let next=try resolveNext?(fInput,old.vertical.altitude) ?? i.next\n        let settled=try vertical.advance(vertical:old.vertical,motion:fInput,suspension:s,prior:i.prior,next:next)')
s=repl(s,'suspension:settled.suspension,ground:i.next,takeoff:', 'suspension:settled.suspension,ground:next,takeoff:')
(out/'CityAuthoredRampFlightCandidate.swift').write_text(s)
s=read(force/'CityRampForcePhase.swift','a75b82ec7ade0b21ba3e4308c6a512f1dd6249fa7ff92a78db416ab87d66e4db')
s=repl(s,'token requested:Token)throws->Prepared{','token requested:Token,resolveNext:((CityCenteredRampFlight.Motion,Double)throws->CityCenteredRampFlight.Floor)?=nil)throws->Prepared{')
s=repl(s,'inner.prepare(i,token:inner.token)','inner.prepare(i,token:inner.token,resolveNext:resolveNext)')
(out/'CityRampForcePhase.swift').write_text(s)
