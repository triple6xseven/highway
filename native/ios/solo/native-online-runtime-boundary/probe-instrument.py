"""Test-only diagnostic owner: expose domain/code of the actual active catch.
The exact owner is also compiled/run unmodified, with no logging seam.
"""
from pathlib import Path
import hashlib,sys
assert __debug__ and len(sys.argv)==3
src,out=map(Path,sys.argv[1:])
b=src.read_bytes()
assert hashlib.sha256(b).hexdigest()=='ea3645114a605a78ac7552f7fa4b8f037c2f7d532dea2eec4a2f82ef90755e2e'
assert not out.exists() and not out.is_symlink()
s=b.decode()
for phase,a in [('receive','} catch {if let self,self.run==token{self.stop(.socketFailure)};return}'),('write','}catch{if let self,self.run==token{self.stop(.socketFailure)}}')]:
 assert s.count(a)==1
 stop='self.stop(.socketFailure)'
 diag='let ns=error as NSError;print("NATIVE_SOCKET_ERROR phase='+phase+' domain=\\(ns.domain) code=\\(ns.code)");'
 s=s.replace(a,a.replace(stop,diag+stop))
out.write_text(s)
print('NATIVE_DIAGNOSTIC_OWNER_TEST_ONLY projectionSHA256='+hashlib.sha256(out.read_bytes()).hexdigest()+' exactOriginalAlsoRun=true noProductChange=true')
