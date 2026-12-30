"""Late bound exact Apple-qualified atomic path repair. Prior releases unchanged."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'relic-atomic-diagnostic'))
from canonical import patch
BASE='7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):
 return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def extracted(s):
 a=s.index('@MainActor protocol NativeCityRelicStorage')
 b=s.index('@MainActor final class NativeCityRelicDefaultsStorage')
 c=s.index('@MainActor final class NativeCityRelicAtomicStorage')
 return ('import Foundation\n'+s[a:b]+s[c:]).encode()
def transform(files):
 if len(files)!=309 or digest(files)!=BASE:raise ValueError('exact expanded relic graph required')
 n='NativeCityRelicProgress.swift';s=files[n].decode()
 if sha(extracted(s))!='fbffa36735ac9a746d3046e5bd1c051a8fddcc0d66845f3e42f9e103f171d018':raise ValueError('prior isolated Apple owner drift')
 fixed=patch(s)
 if sha(extracted(fixed))!='b235fc0f04e9ea52e30e593f5e30d657e85e8a906b01dba990d09cef70ebc4a9':raise ValueError('qualified Apple owner drift')
 out=dict(files);out[n]=fixed.encode()
 return out
if __name__=='__main__':
 source,out=map(Path,sys.argv[1:])
 if out.exists():raise ValueError('fresh output required')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
 if len(files)!=len(list(source.iterdir())):raise ValueError('nonregular source')
 result=transform(files);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_EXPANDED_RELIC_ATOMIC_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' ownersChanged=1 oldBuildUnchanged=true',flush=True)
