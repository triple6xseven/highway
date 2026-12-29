#!/usr/bin/env python3
"""Disposable raw Float32-stage diagnostic from pinned actual X40 GPU code."""
from pathlib import Path
from hashlib import sha256
import gzip,sys
HERE=Path(__file__).resolve().parent
raw=(HERE.parent/'helios-wet-raster-x40/AppleRasterChecks.swift').read_bytes();assert sha256(raw).hexdigest()=='776de83c332c58c1cd15912c408c0bce43aa2c575f10a1a08d9d55ceae2b9592'
prefix=raw.split(b'/// Actual Apple raster proof.')[0];assert sha256(prefix).hexdigest()=='afdda329a9fb90d605a64095eda279d42df4303706cd26f707de5a8453731c38';s=prefix.decode()
def change(a,b):
 global s;assert s.count(a)==1,a;s=s.replace(a,b)
# Exactly the same actual geometry, textures, shader draw state, command
# buffer/attachment/depth/blit; only the raw diagnostic color format and
# fragment-stage selector are different. No app, standard X40 or X43 change.
change('desc.colorAttachments[0].pixelFormat = .rgba16Float','desc.colorAttachments[0].pixelFormat = .rgba32Float')
change('colorRow=w*8','colorRow=w*16');change('target(.rgba16Float)','target(.rgba32Float)')
change('bins:[CityTerrainVisualBin],control:Bool)throws->Image','bins:[CityTerrainVisualBin],control:Bool,stage:UInt32)throws->Image')
change('var height=Float(h);e.setFragmentBytes(&height,length:4,index:1)','var height=Float(h);e.setFragmentBytes(&height,length:4,index:1)\n        var diagStage=stage;e.setFragmentBytes(&diagStage,length:4,index:2)')
with Path(sys.argv[1]).open('x') as f:f.write(s+(HERE/'AppleStagesMain.swift.txt').read_text())
pair=gzip.decompress((HERE/'ComparativeStages.v1.json.gz').read_bytes());assert len(pair)==7721306 and sha256(pair).hexdigest()=='5aab96e009118d51c03eb70d9c8c7a4f36987dbe43f268e91bd3749cd5450a6e'
with Path(sys.argv[2]).open('xb') as f:f.write(pair)
print('X43_APPLE_RAW_STAGES exact X40 draw prefix + diagnostic color/selector only',sha256(pair).hexdigest())
