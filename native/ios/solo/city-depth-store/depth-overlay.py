"""Lossless City depth-store candidate, guarded exact-source copy. Never edit input."""
from pathlib import Path
import hashlib,json,sys
SCENE="CityAsterionSceneMetal.swift"
CONTROLLER="CityAsterionProductController.swift"
PINS={
 SCENE:"29f654446b3ad39a25fb38e4ceef7bddca1922029b6493376be4d2e8e7ecb073",
 CONTROLLER:"a00b2e7743a6282d98b821a5e2ffdc4848c1a95ad433bf7ce56acb47499ea0a9",
}
KNOWN={
 "379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408":316,
 "864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133":341,
}
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def patch(raw,old,new):
 s=raw.decode()
 assert s.count(old)==1,old
 return s.replace(old,new,1).encode()
def transform(files):
 before=digest(files)
 assert KNOWN.get(before)==len(files),"unknown graph revision"
 for n,h in PINS.items():
  assert hashlib.sha256(files[n]).hexdigest()==h,n
 out=dict(files)
 # Existing offscreen comparison callers remain byte-compatible in behavior.
 # Only the actual shipping Expanded City drawable path opts out of storing.
 out[SCENE]=patch(out[SCENE],
 'command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws->Counts {',
 '''command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,discardDepthAfterPass:Bool=false,current:@MainActor ()->Bool)throws->Counts {''')
 out[SCENE]=patch(out[SCENE],
 'z.texture=depth;z.loadAction = .clear;z.storeAction = .store;z.clearDepth=1',
 '''// Every composed layer shares this one pass and consumes depth only here.
        // No subsequent drawable pass reads it; the next frame clears it.
        // Keep explicit storage on old offscreen callers that inspect depth.
        z.texture=depth;z.loadAction = .clear;z.storeAction = discardDepthAfterPass ? .dontCare : .store;z.clearDepth=1''')
 out[CONTROLLER]=patch(out[CONTROLLER],
 'command:cmd,color:color,depth:depth,current:current)',
 'command:cmd,color:color,depth:depth,discardDepthAfterPass:true,current:current)')
 assert set(out)==set(files) and {n for n in files if out[n]!=files[n]}==set(PINS)
 return out
def main():
 a,b=map(Path,sys.argv[1:])
 assert not b.exists() and a.resolve()!=b.resolve()
 files={p.name:p.read_bytes() for p in a.iterdir()}
 out=transform(files)
 b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print(f"ASHLEY_DEPTH_STORE_GRAPH_CANDIDATE baseline={digest(files)} candidate={digest(out)} sources={len(out)} shippingFilesChanged=2 noIPA=true")
if __name__=='__main__':main()
