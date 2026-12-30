"""Original source population capture with exact Asterion Stage camera tape."""
import hashlib,sys,subprocess,tempfile
from pathlib import Path
owner,corridor,frame,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/capture-dynamic.py'
assert sha(prior)=='595ca9582661aca0a9579f0e3e773b48bbcc3731852ed5a7966c3079aea87d6a'
assert sha(corridor)=='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'
assert sha(frame)=='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5'
s=prior.read_text().split('def main():')[0]
s=s.replace("ROOT=HERE.parents[4]","ROOT=Path("+repr(str(owner))+")")
s=s.replace("TAPE='3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'","TAPE='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'")
s=s.replace('assert([134,135].includes(id))','assert(id===133)')
s=s.replace('original.length,4483223','original.length,10835728')
s=s.replace('assert.equal(rows.length,1202)','assert.equal(rows.length,2461)')
# Source atmosphere particle object becomes genuinely visible in Opal.
# Label only that exact authored object, not generic unknown draw items.
s=s.replace("s=change(s,'const detailed=tiles();'",'s=change(s,"if(combined)label.set(skyObject,\'sky\')","if(combined){label.set(skyObject,\'sky\');const snow=scene.children[1];assert(snow.isPoints&&snow.geometry.attributes.position.count===384&&snow.material.vertexShader.includes(\'uniform float clock,phase,flicker\'));label.set(snow,\'atmosphere.biomeParticles\')}")\n s=change(s,\'const detailed=tiles();\'')
ns={'__file__':str(prior),'__name__':'asterion_population_capture'}
exec(compile(s,str(prior),'exec'),ns)
ns['population'](out,corridor,frame)
print('ASHLEY_ASTERION_POPULATION_SOURCE_PASS sha='+sha(out),flush=True)
