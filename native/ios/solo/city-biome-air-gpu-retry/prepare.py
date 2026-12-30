"""Repair exactly one test-only Swift local name; never change shader or gates."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-biome-air'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
raw=(OLD/'GPUChecks.swift').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='1f00c8ce4152ec6518794dcb27cdbe128e7d0c6b7d6a2ee13a0aa465a77cc8ff'
assert sha(OLD/'CityBiomeAir.metal')=='74d1d07767a4740ba925e18831b9afec6b6854f693da7e37a08fed70de389772'
before=b'''        let a=p.colorAttachments[0]!
        a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha'''
assert raw.count(before)==1
after=before.replace(b'let a=',b'let attachment=').replace(b'a.',b'attachment.')
s=raw.replace(before,after,1)
out=Path(sys.argv[1]);assert not out.exists();out.write_bytes(s)
assert s.replace(after,before,1)==raw
print('ASHLEY_BIOME_AIR_GPU_HARNESS_REPAIR_PASS localNameOnly=true oldSHA='+hashlib.sha256(raw).hexdigest()+' newSHA='+sha(out),flush=True)
