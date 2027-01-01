"""Generate ONLY attribution shader variants; original renderer stays unchanged."""
from pathlib import Path
import hashlib
KINDS=('Tag','Rough','Light','Ribs')
BASE='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d'
def variants(original,merged,out):
 raw=original.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==BASE
 combined=merged.read_bytes()
 assert combined.startswith(raw+b'\n')
 def edit(s,a,b):
  assert s.count(a)==1,a[:100]
  return s.replace(a,b,1)
 paths={}
 for mode in KINDS:
  s=combined.decode()
  if mode in ('Rough','Ribs'):
   s=edit(s,'    float3 color=paint;float light=','    float diagnosticValue=0.f;float3 color=paint;float light=')
   old='''else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);color*=light+.15f+.09f*rough.sample(roughS,wall/8.f).g-.26f*ribs;color+=rim*.12f*haze;}'''
   value='sampled' if mode=='Rough' else 'ribs'
   new='''else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);float sampled=rough.sample(roughS,wall/8.f).g;color*=light+.15f+.09f*sampled-.26f*ribs;color+=rim*.12f*haze;diagnosticValue='''+value+''';}'''
   s=edit(s,old,new)
  # Raw bit coding into one sRGB BGRA plane. Alpha is a fourth raw byte
  # for the diagnostic only; alpha/depth checks on the stock path remain.
  body=''
  if mode!='Tag':
   value='light' if mode=='Light' else 'diagnosticValue'
   body='''if(kind==5.f){uint bits=as_type<uint>('''+value+''');return float4(x34EOTF(float(bits&255u)/255.f),x34EOTF(float((bits>>8)&255u)/255.f),x34EOTF(float((bits>>16)&255u)/255.f),float((bits>>24)&255u)/255.f);}\n    '''
  body+='return float4(x34EOTF(169.f/255.f),x34EOTF(kind/255.f),x34EOTF(231.f/255.f),1.f);'
  s=edit(s,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);',body)
  dst=out/f'Buildings{mode}.metal';dst.write_text(s)
  paths[f'Buildings{mode}']=[dst]
 return paths
