"""Generate exact original X40/X42 test prefixes for a distinct moving witness."""
import gzip,hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
owner,d=map(lambda p:Path(p).resolve(),sys.argv[1:]);d.mkdir()
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=gzip.decompress((HERE/'SourceWetRaster.v1.json.gz').read_bytes());proof=gzip.decompress((HERE/'WetWorldProof.v1.json.gz').read_bytes())
assert len(raw)==1480771 and sha(raw)=='007b52422f716af8e1077b567ccec33196a4f570d1e7ee493eee89ab0092d4cd'
assert len(proof)==1869464 and sha(proof)=='039d047a5033d26fd4c46ac37f0c5562c7bb8570846e56e0a32a529641afb99b'
r=json.loads(raw);p=json.loads(proof)
assert r['kind']=='asterion-wet-land-original-mesa-qualified' and r['worldProofSHA']==sha(proof)
assert r['analytic']['probeCount']==p['probeCount']==8454
assert r['analytic']['maxWorld']==p['maxWorld']<=.005 and r['analytic']['maxDepth']==p['maxDepth']<=.00002
for f,g in zip(r['frames'],p['frames'],strict=True):
 assert f['frame']==g['frame']
 assert [(a['x'],a['y']) for a in f['source']['probes']]==[(a['x'],a['y']) for a in g['probes']]
frame=owner/'native/ios/city-lab/frame';old=frame/'helios-wet-raster-x40';diag=frame/'helios-wet-raster-diagnostics-x42'
def read(p,h):
 b=p.read_bytes();assert sha(b)==h;return b.decode()
def change(s,a,b):
 assert s.count(a)==1,a;return s.replace(a,b,1)
s=read(old/'RasterFixture.swift','29167385a0c3ff36081e3ccb5a81766e80f515930e19099a6a37487ac5c64a49')
s=change(s,'let frame,h,w,height:Int,x,z:Double','let frame,w,height:Int,h,x,z:Double')
s=change(s,'        let schema:Int,pin,tree,viewSHA256,materialSHA256:String,frames:[Frame]','''        struct Analytic:Decodable{let probeCount:Int;let worldLimit,depthLimit,maxWorld,maxDepth:Double}
        let schema:Int,pin,tree,kind,sourceFrameSHA,worldProofSHA:String,frames:[Frame]
        let analytic:Analytic''')
s=change(s,'22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c',sha(raw))
s=change(s,'d.count==5_719_117','d.count==1_480_771')
s=change(s,'''              s.viewSHA256=="3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a",
              s.materialSHA256=="199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6",
              s.frames.map(\\.frame)==Array(792...831),s.frames.filter(\\.active).count==32''','''              s.kind=="asterion-wet-land-original-mesa-qualified",s.sourceFrameSHA=="29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5",
              s.worldProofSHA=="039d047a5033d26fd4c46ac37f0c5562c7bb8570846e56e0a32a529641afb99b",
              s.analytic.probeCount==8454,s.analytic.worldLimit==0.005,s.analytic.depthLimit==0.00002,s.analytic.maxWorld<=0.005,s.analytic.maxDepth<=0.00002,
              s.frames.map(\\.frame)==[572,680,838,908,1156,1314,1315,1358,1660,1810],s.frames.filter(\\.active).count==5''')
s=change(s,'(0..<8).contains(f.h)','f.h.isFinite')
s=change(s,'f.raw[12][0]==0,f.raw[12][1]==0,f.raw[12][3]==0','f.raw[12][0]>0,f.raw[12][1]>0,f.raw[12][3]==0')
s=change(s,'f.raw[12][2]<Float(0.327)','f.raw[12][2]<Float(0.181)')
(d/'RasterFixture.swift').write_text(s);(d/'source.json').write_bytes(raw)
gpu=read(old/'AppleRasterChecks.swift','776de83c332c58c1cd15912c408c0bce43aa2c575f10a1a08d9d55ceae2b9592').split('/// Actual Apple raster proof.')[0]
assert sha(gpu.encode())=='afdda329a9fb90d605a64095eda279d42df4303706cd26f707de5a8453731c38'
main=read(diag/'DiagnosticMain.swift.txt','2d66ebe3c345cf88df999f157e539cd78c26a7174385f9d25e1999f6632e54b5')
main=change(main,'active==32,inactive==8,probeCount==34599','active==5,inactive==5,probeCount==8454')
main=change(main,'X42_RASTER_PASS all 40 original frames, unchanged X40 conditions','ASHLEY_ASTERION_WET_RASTER_PASS frames=10 active=5 inactive=5 probes=8454 sameFailures=0 crossFailures=0 originalX40Thresholds=true abyss=0 physicalDevice=false')
(d/'AppleRasterChecks.swift').write_text(gpu+main)
print('ASHLEY_WET_PINNED_REFERENCE_PASS frames=10 probes=8454 sourceSHA='+sha(raw)+' geometryProofSHA='+sha(proof),flush=True)
