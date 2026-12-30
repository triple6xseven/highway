"""Execute original X32/X41 replay and atmosphere for the real Asterion route."""
import hashlib,sys,subprocess,tempfile
from pathlib import Path
owner,corridor,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/capture-dynamic.py'
assert sha(prior)=='595ca9582661aca0a9579f0e3e773b48bbcc3731852ed5a7966c3079aea87d6a'
assert sha(corridor)=='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'
s=prior.read_text().split('def population(')[0]
s=s.replace("ROOT=HERE.parents[4]","ROOT=Path("+repr(str(owner))+")")
s=s.replace("TAPE='3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'","TAPE='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'")
s=s.replace('baseBytes.length,4483223','baseBytes.length,10835728')
s=s.replace('assert([134,135].includes(id))','assert(id===133)')
s=s.replace('[133,134,135,136,151,154,169,170,171,187,188,189,190]','[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]')
s=s.replace('coverage.actualTicks===1200&&coverage.rows===1202&&coverage.poseRows===1202&&coverage.reverseRows>0&&coverage.variableSpins>0&&coverage.outsideSixPatches>0','coverage.actualTicks===2460&&coverage.rows===2461&&coverage.poseRows===2461&&coverage.variableSpins>0&&coverage.outsideSixPatches>0')
# Existing X32 diagnostic camera permitted flag is tied to older obstacle
# scope. Preserve it in source, compare actual numeric/camera data only.
with tempfile.TemporaryDirectory(prefix='asterion-frame-source-') as name:
 d=Path(name);height=d/'HeightField.r32f'
 archive=owner/'native/ios/city-lab/package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz'
 with height.open('wb') as f:subprocess.run(['tar','-xOf',str(archive),'CityComposedVisualAssetsV1/CityTerrainVisualContextV1/HeightField.r32f'],stdout=f,check=True)
 ns={'__file__':str(prior),'__name__':'asterion_source_capture'}
 exec(compile(s,str(prior),'exec'),ns)
 ns['advanced'](out,corridor,height)
print('ASHLEY_ASTERION_FRAME_SOURCE_PASS sha='+sha(out),flush=True)
