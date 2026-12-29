"""Execute real stock GLSL with WebGL2 transform feedback on actual source rows.
No external webpage, gameplay, audio, images or substituted material. Browser optional.
"""
import argparse, base64, hashlib, json, pathlib, os, struct
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
SHA=lambda b:hashlib.sha256(b).hexdigest()

def main():
 p=argparse.ArgumentParser();p.add_argument('pack',type=pathlib.Path);p.add_argument('source_oracle',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--browser',required=True);a=p.parse_args()
 m=(a.pack/'street-mesh-catalog.v1.json').read_bytes();g=(a.pack/'StreetMeshes.native.bin').read_bytes();f=(a.pack/'StreetMaterial.source.bin').read_bytes()
 if (SHA(m),SHA(g),SHA(f))!=('bfd01d17c572ccdcbd2b3ef10c0affcd1495a96419eec43afa9932c2826ab27e','2aa88fbf684a26f8e40b99bfa295e912d21ba474fc5575769abc6bc676ee4078','4eb21234d8f515d545e2592dfddebab91ea6eec23f1a9672c074e5cce03f7c00'):raise ValueError('foreign source pack')
 cat=json.loads(m);models={x['kind']:x for x in cat['models']};source=json.loads(a.source_oracle.read_bytes())
 if source['sourceRevision']!='9c9b6057e748332cb172de3b7a96a4158debb9c6' or source['sourceTree']!='b6ee798ba74c022ec92094864d083bbe56fb7cd1':raise ValueError('source oracle')
 # First real pristine row per model; every real signal colour; stock contact
 # traces from X27 and authored near-car fade. Use whole distinct quads and
 # every source mode/negative mast piece; no synthetic vertices/hinges.
 samples=[];seen=set()
 for s in source['samples']+[x['normal'] for t in source['traces'] for x in t['rows']]:
  q=s['row'];
  if not q:continue
  e=struct.unpack('<4f',struct.pack('<4I',*q['event']));key=(q['batch'],e[0] if e[0]>=0 else -1,e[1] if q['batch']=='signal' else 0)
  if key in seen:continue
  seen.add(key);model=models[q['batch']];verts=[];classes=set();asset=g[model['firstVertex']*32:(model['firstVertex']+model['vertexCount'])*32]
  for i in range(0,len(asset),128):
   hinge=struct.unpack_from('<f',asset,i+24)[0];mode=asset[i+31];k=(hinge,mode)
   if k in classes:continue
   classes.add(k);verts.append(asset[i:i+128])
  b=b''.join(verts);row=struct.pack('<24I',*q['matrix'],*q['palette'],0,*q['event']);eye=[s['eye'][k] for k in ('x','y','z')]
  samples.append(dict(batch=q['batch'],id=s['id'],age=e[0],eye=eye,vertices=base64.b64encode(b).decode(),row=base64.b64encode(row).decode(),count=len(b)//32))
 if not samples or not any(s['batch']=='signal' and s['age']>0 for s in samples): raise ValueError('actual damage fixture missing')
 shader=f[:2483].decode();script=(HERE/'vertex-oracle.js').read_text()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.browser,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--in-process-gpu']);page=browser.new_page();page.route('**/*',lambda r:r.abort());res=page.evaluate(script,dict(shader=shader,samples=samples));ver=browser.version;browser.close()
 # Keep exactly observed float outputs, one record per source shader probe.
 a.output.write_text(json.dumps({'sourceRevision':source['sourceRevision'],'sourceShaderSHA256':SHA(shader.encode()),'samples':res},separators=(',',':'))+'\n')
 print('X30 original WebGL2 transform-feedback',ver,'samples',len(res),'actual vertices',sum(x['count'] for x in res),'damaged',sum(x['age']>=0 for x in res))
if __name__=='__main__':main()
