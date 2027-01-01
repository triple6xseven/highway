"""Private actual Metal diagnostics only; never edit original Buildings source."""
from pathlib import Path
import hashlib
BASE='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d'
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def variants(original,merged,out):
 raw=Path(original).read_bytes(); assert hashlib.sha256(raw).hexdigest()==BASE
 combined=Path(merged).read_bytes();assert combined.startswith(raw+b'\n')
 old=combined.decode()
 # The ONLY intentional shader behavior change: sample explicit derivatives
 # of original wall UV for facade kind 4 and 5, captured before per-fragment
 # discard / material flow. Normal, wall selection and all shading preserved.
 a='float dist=length(v-eye);float3 n=normalize(cross(dfdx(v),-dfdy(v)));bool solidFace='
 b='''float dist=length(v-eye);
    // Acquire helper-quad derivatives while every local invocation is live.
    // Axis selection is the original facade normal/UV choice, not a new LOD.
    float3 worldDx=dfdx(v),worldDy=dfdy(v);
    float2 streetDx=dfdx(streetUV),streetDy=dfdy(streetUV);
    float3 n=normalize(cross(worldDx,-worldDy));
    bool wallX=abs(n.z)>.5f;
    float2 wallDx=float2(wallX?streetDx.x:streetDx.y,worldDx.y);
    float2 wallDy=float2(wallX?streetDy.x:streetDy.y,worldDy.y);
    bool solidFace='''
 g=once(old,a,b)
 expr={
   'rough.sample(roughS,wall/24.f).g':'rough.sample(roughS,wall/24.f,gradient2d(wallDx/24.f,wallDy/24.f)).g',
   'rough.sample(roughS,wall/8.f).g':'rough.sample(roughS,wall/8.f,gradient2d(wallDx/8.f,wallDy/8.f)).g',
 }
 for x,y in expr.items():g=once(g,x,y)
 reconstructed=g
 for x,y in expr.items():reconstructed=once(reconstructed,y,x)
 reconstructed=once(reconstructed,b,a)
 assert reconstructed==old,'exact source reconstruction'
 # Both material kinds can print actual rough sample float bits into the same
 # existing BGRA target. This changes shader output for diagnosis only.
 def rough(s,gradient):
  s=once(s,'    float3 color=paint;float light=','    float diagnosticValue=0.f;float3 color=paint;float light=')
  e4=expr['rough.sample(roughS,wall/24.f).g'] if gradient else 'rough.sample(roughS,wall/24.f).g'
  e5=expr['rough.sample(roughS,wall/8.f).g'] if gradient else 'rough.sample(roughS,wall/8.f).g'
  s=once(s,'else if(kind<4.5f)color*=light+.19f*'+e4+';', 'else if(kind<4.5f){float sampled='+e4+';color*=light+.19f*sampled;diagnosticValue=sampled;}')
  s=once(s,'else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);color*=light+.15f+.09f*'+e5+'-.26f*ribs;color+=rim*.12f*haze;}',
   'else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);float sampled='+e5+';color*=light+.15f+.09f*sampled-.26f*ribs;color+=rim*.12f*haze;diagnosticValue=sampled;}')
  tag='return float4(x34EOTF(169.f/255.f),x34EOTF(kind/255.f),x34EOTF(231.f/255.f),1.f);'
  encoding='''if(kind==4.f||kind==5.f){uint bits=as_type<uint>(diagnosticValue);return float4(x34EOTF(float(bits&255u)/255.f),x34EOTF(float((bits>>8)&255u)/255.f),x34EOTF(float((bits>>16)&255u)/255.f),float((bits>>24)&255u)/255.f);}
    '''
  return once(s,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);',encoding+tag)
 def tag(s):
  return once(s,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);','return float4(x34EOTF(169.f/255.f),x34EOTF(kind/255.f),x34EOTF(231.f/255.f),1.f);')
 outputs={'BuildingsGradient':g,'BuildingsRoughOriginal':rough(old,False),'BuildingsRoughGradient':rough(g,True),'BuildingsTagOriginal':tag(old),'BuildingsTagGradient':tag(g)}
 paths={}
 for name,s in outputs.items():
  p=Path(out)/(name+'.metal');p.write_text(s);paths[name]=[p]
  print('FACADE_GRADIENT_SHADER_PLAN',name,hashlib.sha256(p.read_bytes()).hexdigest(),flush=True)
 return paths
