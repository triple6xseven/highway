#!/usr/bin/env python3
"""Correction-only composition: immutable original source mip chain, exact
old shader, actual native input bytes, unchanged source image and thresholds.
The old auto-mip red remains independently authenticated and rerun."""
import hashlib,json,pathlib,shutil,sys
lane,old,source,prior,previous,out=map(pathlib.Path,sys.argv[1:]);assert not out.exists();sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(lane/'SOURCE-ASPHALT-MIPS.json')=='c23b2cef68cb5b3c0df8ff3d4559bb213d65663eff6b45d8eaaa6d5993f3d143';assert sha(lane/'OriginalHighwayAsphaltMipChain.swift')=='dd240b93898dc0445193aa97573b07da336d2309df56c3a1c8a35c1a653d0217'
ref=json.loads((lane/'SOURCE-ASPHALT-MIPS.json').read_text());base=source/'native-gpu-r1/source-inputs-r2/original-asphalt.rgba8';b=base.read_bytes();width=512
# Independently regenerate all immutable original source mip bytes from the
# same base authenticated by prior source EGL, not from Apple GPU expected output.
for row in ref['mips']:
 assert row['width']==width and row['bytes']==len(b) and hashlib.sha256(b).hexdigest()==row['sha256']
 if width==1:break
 n=width//2;new=bytearray(n*n*4)
 for y in range(n):
  for x in range(n):
   t=(2*y*width+2*x)*4;u=t+width*4;d=(y*n+x)*4
   for c in range(4):new[d+c]=(((b[t+c]+b[t+4+c]+1)//2)+((b[u+c]+b[u+4+c]+1)//2)+1)//2
 b=bytes(new);width=n
assert width==1 and len(ref['mips'])==10
# Exact prior actual native input and literal source/hand-port failure. Source
# and generated shader math already independently compared on same Apple GPU.
assert sha(prior/'visual-native/native-inputs/NATIVE-GPU-ROAD-INPUTS.json')=='a502a23e7f28d93c5ddaa0cd7d1c889ceba6ba3637f76e4622694d03173c7051'
assert sha(source/'SOURCE-SEAL.json')=='2db81013570cc12a72d89adfb1f78170c451a24f8f7b1374f706a6d188c6f58f'
literal=json.loads((previous/'literal-readbacks/LITERAL-METAL-DIAGNOSTIC.json').read_text());assert literal['device']=='Apple Paravirtual device' and len(literal['frames'])==30 and len(literal['rejected'])==13 and not literal['unchangedBoundsPass'];assert all(x['manual']['p50']==x['manual']['p95']==x['manual']['p99']==0 for x in literal['frames'])
for m,r in zip(literal['actualAsphaltMips'],ref['mips']):
 p=previous/'literal-readbacks/actual-asphalt-mips'/m['path'];assert sha(p)==m['sha256'] and m['width']==r['width'] and (m['sha256']==r['sha256'])==(m['level']==0)
# Old prior actual raw images and actual native inputs are preserved; never
# alter existing repo witness or original source oracle.
assert sha(old/'HighwayWideRoadHorizon.metal')=='ffcd6a9864b92eccbb80b228869ee3041b0fefe7553dd6c54866be2f48b258f7';shutil.copytree(old,out);shutil.copy2(lane/'OriginalHighwayAsphaltMipChain.swift',out/'OriginalHighwayAsphaltMipChain.swift')
def once(t,a,b):assert t.count(a)==1,a;return t.replace(a,b)
oldcopy='blit.copy(from:stagedNoise,sourceOffset:0,sourceBytesPerRow:2048,sourceBytesPerImage:1048576,sourceSize:.init(width:512,height:512,depth:1),to:rough,destinationSlice:0,destinationLevel:0,destinationOrigin:.init(x:0,y:0,z:0));blit.generateMipmaps(for:rough);blit.endEncoding()'
for name in ['HighwayWideRoadAppleChecks.swift','HighwayHorizonAppleChecks.swift']:
 p=out/name;t=p.read_text();t=once(t,',stagedNoise=try buffer(noise)','');t=once(t,oldcopy,'let sourceMips=try OriginalHighwayAsphaltMipChain.encode(base:noise,device:device,texture:rough,encoder:blit);blit.endEncoding()');t=once(t,'try require(upload.status == .completed,"original asphalt upload completed")','try require(upload.status == .completed,"original asphalt upload completed");try OriginalHighwayAsphaltMipChain.verify(sourceMips)');t=once(t,'"diagnosticInstrumentationOnly":true]','"diagnosticInstrumentationOnly":true,"originalSourceMipChainExplicit":true]');assert 'iou>=0.98 && p50<=3 && p95<=16 && p99<=45' in t and 'generateMipmaps(for:rough)' not in t;p.write_text(t)
p=out/'check-visual-apple.sh';t=p.read_text();
for name in ['HighwayWideRoadAppleChecks.swift','HighwayHorizonAppleChecks.swift']:t=once(t,'"$here/'+name+'" -o','"$here/OriginalHighwayAsphaltMipChain.swift" "$here/'+name+'" -o')
p.write_text(t);print('FREE_RIDE_AUTHENTIC_ORIGINAL_SOURCE_MIP_CHAIN_REGENERATED_10_ALL_LEVEL_PINS','actual old auto mip differs levels1-9; exact original shader/thresholds preserved')
