#!/usr/bin/env python3
"""Exact X40 GPU implementation with diagnostic-only main replacement."""
from pathlib import Path
from hashlib import sha256
import sys
HERE=Path(__file__).resolve().parent
raw=(HERE.parent/'helios-wet-raster-x40/AppleRasterChecks.swift').read_bytes()
assert sha256(raw).hexdigest()=='776de83c332c58c1cd15912c408c0bce43aa2c575f10a1a08d9d55ceae2b9592'
marker=b'/// Actual Apple raster proof.'
assert raw.count(marker)==1
prefix=raw.split(marker)[0]
assert b'private final class RasterGPU' in prefix and b'@main' not in prefix
result=prefix+(HERE/'DiagnosticMain.swift.txt').read_bytes()
with Path(sys.argv[1]).open('xb') as f:f.write(result)
print('X42_GPU_PREFIX',len(prefix),sha256(prefix).hexdigest(),'byte-identical original draw/texture/command')
