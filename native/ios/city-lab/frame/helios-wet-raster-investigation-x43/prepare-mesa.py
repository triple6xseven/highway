#!/usr/bin/env python3
"""Distinct source reference loader: old X40 and its thresholds remain exact."""
from pathlib import Path
from hashlib import sha256
import gzip,json,sys
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==3,'fresh generated loader path, fresh uncompressed reference path'
ref=gzip.decompress((HERE/'SourceMesaRaster.v1.json.gz').read_bytes());proof=gzip.decompress((HERE/'MesaWorldProof.v1.json.gz').read_bytes())
assert len(ref)==5855480 and sha256(ref).hexdigest()=='c28829a9f25dd245218b1e01903787f2daec03a2922ce50614a6b74ba1eadd43'
assert len(proof)==7827305 and sha256(proof).hexdigest()=='47f4f8a44134fc6eacc85e0e54684ff1e72e7f742753a507dfddf14b78d3fd4d'
r=json.loads(ref);p=json.loads(proof);assert r['referenceKind']=='original-mesa-raster-analytic-qualified-x43' and r['worldProofSHA']==sha256(proof).hexdigest() and r['x40SHA']==p['x40SHA']=='22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c'
assert p['probeCount']==r['analytic']['probeCount']==34599 and p['worldLimit']==r['analytic']['worldLimit']==.005 and p['depthLimit']==r['analytic']['depthLimit']==.00002
assert p['maxWorld']==r['analytic']['maxWorld']<=.005 and p['maxDepth']==r['analytic']['maxDepth']<=.00002
assert p['compiledNegatives']==r['analytic']['compiledNegatives'] and p['compiledNegatives']['actualCompiledWorldError']>.005 and p['compiledNegatives']['actualCompiledDepthError']>.00002 and p['compiledNegatives']['actualCompiledRoadColorFailures']>100
old=(HERE.parent/'helios-wet-raster-x40/RasterFixture.swift').read_bytes();assert sha256(old).hexdigest()=='29167385a0c3ff36081e3ccb5a81766e80f515930e19099a6a37487ac5c64a49';s=old.decode()
def change(a,b):
 global s;assert s.count(a)==1,a;s=s.replace(a,b)
change('        let schema:Int,pin,tree,viewSHA256,materialSHA256:String,frames:[Frame]','''        struct Analytic:Decodable {let probeCount:Int;let worldLimit,depthLimit,maxWorld,maxDepth:Double}
        let schema:Int,pin,tree,viewSHA256,materialSHA256:String,frames:[Frame]
        let referenceKind,x40SHA,worldProofSHA:String;let analytic:Analytic''')
change('static let sourceSHA="22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c"','static let sourceSHA="c28829a9f25dd245218b1e01903787f2daec03a2922ce50614a6b74ba1eadd43"')
change('d.count==5_719_117','d.count==5_855_480')
change('        guard s.schema==1,s.pin==','''        guard s.referenceKind=="original-mesa-raster-analytic-qualified-x43",s.x40SHA=="22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c",s.worldProofSHA=="47f4f8a44134fc6eacc85e0e54684ff1e72e7f742753a507dfddf14b78d3fd4d",s.analytic.probeCount==34599,s.analytic.worldLimit==0.005,s.analytic.depthLimit==0.00002,s.analytic.maxWorld<=0.005,s.analytic.maxDepth<=0.00002 else{throw X40RasterError.source}
        guard s.schema==1,s.pin==''')
with Path(sys.argv[1]).open('x') as f:f.write(s)
with Path(sys.argv[2]).open('xb') as f:f.write(ref)
print('X43_DISTINCT_REFERENCE analytic-qualified original Mesa',sha256(ref).hexdigest(),'worldProof',sha256(proof).hexdigest(),'sourceShader/camera/bins unchanged; comparison thresholds unchanged')
