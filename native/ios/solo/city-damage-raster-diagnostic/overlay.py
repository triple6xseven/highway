"""Diagnostic-only layer isolation. No change to production source recipes."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='dc10ed4b94cdd7080e7d8f6ddb2c280c876500667067333ed381a9ee36075d08'
def digest(files):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('probe seam '+a)
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=305 or digest(files)!=BASE:raise ValueError('exact prior damage-drive graph required')
 out=dict(files);n='CityAsterionSceneMetal.swift'
 needle='    /// Caller holds real one-shot Stage scope.'
 out[n]=edit(out[n].decode(),needle,(HERE/'FacadeProbe.swift.txt').read_text()+'\n'+needle).encode()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_DAMAGE_RASTER_DIAGNOSTIC_GRAPH inputs=305 graphSHA='+digest(out)+' productionUnchanged=true')
