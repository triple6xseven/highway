"""One real Stage-owned source interval, separate from the blocked GPU route."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='6c8a260fab1f5c6ee9abdbc1589027891f45df23e7e7bcc254562179e3aa8b5a'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def pinned(p,h):
 b=p.read_bytes();need(sha(b)==h,'exact pin '+str(p));return b
def stage(s):
 s=edit(s,'    private var heliosX43Source:HeliosSourceX43?','    private var heliosX43Source:HeliosSourceX43?\n    private var asterionFrameSource:AsterionFrameSource?')
 s=edit(s,'        heliosX43Source?.retire();heliosX43Source=nil;heliosX43Interval=nil','        heliosX43Source?.retire();heliosX43Source=nil;heliosX43Interval=nil\n        asterionFrameSource?.retire();asterionFrameSource=nil')
 s=edit(s,'        heliosX43Source?.receipt=nil','        heliosX43Source?.receipt=nil;asterionFrameSource?.receipt=nil')
 s=edit(s,'        guard heliosX43Source?.run==request else{return}','        guard heliosX43Source?.run==request || asterionFrameSource?.run==request else{return}')
 return s+'\n'+(HERE/'StageSource.swift.txt').read_text()
def binding(s):
 return s+'\n'+'''extension CityHeliosProductBindingX44 {
    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        try session.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles)
    }
    func prepareAsterionSource(run:CityStageRun,width:Int,height:Int)throws->CityAsterionSourceFrame? {
        try session.prepareAsterionSource(run:run,width:width,height:height)
    }
    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool {session.acceptsAsterionSource(receipt)}
}
'''
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh output required')
 files={p.name:p.read_bytes() for p in src.iterdir()};need(len(files)==296 and digest(files)==BASE,'exact prior palette graph')
 for n,fn in [('CityPracticeStage.swift',stage),('CityHeliosProductBindingX44.swift',binding)]:files[n]=fn(files[n].decode()).encode()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print('ASHLEY_ASTERION_FRAME_GRAPH_PASS inputs=296 graphSHA='+digest(files)+' activation=false',flush=True)
