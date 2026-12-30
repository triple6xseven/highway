"""Actual original moving traffic matrix and per-instance source admission."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,corridor,frame,three,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior=owner/'native/ios/city-lab/frame/helios-product-traffic-x41/capture.mjs'
assert sha(prior)=='4b7a9dc61542deb586d46849cee4db05034873aae383a7f2425dda138a966dbd'
assert sha(corridor)=='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'
assert sha(frame)=='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5'
s=prior.read_text().split(' // Actual original legacy truck209 collision.')[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
s=s.replace('3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957','f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b').replace('de5b15a986dc0104a356ea6ec2f8eba835971ec870da1dc25aef3d2de76f96ff','29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5')
s=s.replace("   views.push(overhead(g,'wide',464,false,false,280))\n   if(tick%20===0)views.push(overhead(g,'tight',292,true,false,42))","")
s=s.replace('v?.camera?.permitted && v.camera.glClip.length===16','v?.supported && v.camera.glClip.length===16')
s+='''
 assert.equal(traces.length,1);assert.equal(traces[0].rows.length,2461)
 const bytes=JSON.stringify({pin,tree,oracleSHA:sha(oracleBytes),advancedSHA:sha(advancedBytes),stats,traces})+'\\n'
 await writeFile(output,bytes,{flag:'wx'})
 console.log('ASHLEY_ASTERION_TRAFFIC_SOURCE_PASS sha='+sha(bytes)+' '+JSON.stringify(stats))
}finally{await rm(work,{recursive:true,force:true})}
'''
with tempfile.TemporaryDirectory(prefix='asterion-traffic-src-') as name:
 p=Path(name)/'replay.mjs';p.write_text(s)
 subprocess.run(['node',p,out,three,corridor,frame],check=True)
