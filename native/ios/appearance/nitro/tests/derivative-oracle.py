"""Diagnose actual frozen original raster using a mathematical derivative model.
This is not a GPU execution replacement. Fine vs coarse, plus the affine
neighbor fallback, must be independently tested by the actual Metal gate.
"""
import json, math, sys
from pathlib import Path
ref=json.loads(Path(sys.argv[1]).read_text())
assert ref["dimension"]==64 and ref["glslSHA256"]=="94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981"
def d(shape,u,v):
    x,y=abs(u),abs(v)
    if shape==1:return abs(math.hypot(u,v)-.60)-.085
    if shape==2:return min(math.hypot((x-.36)*1.05,(v-.20)*1.21)-.36,math.hypot((x-.29)*1.37,(v+.29)*1.19)-.29,max(x-.075,y-.46))
    if shape==3:return min(math.hypot(x-.255,v-.25)-.342,max(v-.20,-v-.69,x-(v+.69)*.59))
    return max(x,y)+2.78*min(x,y)-.77
def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)
def coverage(shape,uv,dist,width):
    aa=min(.20,max(.023,width*.62))
    red=1-smooth(-aa,aa,dist)
    if shape==1:red=max(red,.78*(1-smooth(.085,.20,math.hypot(uv[0]+.26,uv[1]-.37))))
    return round(red*255)
def position(x,y):return ((x+.5)/32-1,(y+.5)/32-1)
def model(shape,x,y,coarse=False):
    a=x//2*2;b=y//2*2
    uv=position(x,y);value=d(shape,*uv)
    row=b if coarse else y;col=a if coarse else x
    w=abs(d(shape,*position(a+1,row))-d(shape,*position(a,row)))+abs(d(shape,*position(col,b+1))-d(shape,*position(col,b)))
    return coverage(shape,uv,value,w)
for shape,rle in enumerate(ref["rle"],1):
    values=[v for count,v in rle for _ in range(count)]
    assert len(values)==4096
    fine=[abs(model(shape,i%64,i//64)-v) for i,v in enumerate(values)]
    coarse=[abs(model(shape,i%64,i//64,True)-v) for i,v in enumerate(values)]
    assert max(fine)<=1
    print("NITRO_DERIVATIVE_WITNESS",shape,"fineMaxLSB",max(fine),"coarseMaxLSB",max(coarse),"coarseOver2",sum(e>2 for e in coarse))
    if shape==1:
        # Exact observed Apple failure: shape 1, two outliers; sample 1111
        # actual 199 vs original 196. Coarse derivative reproduces both count
        # and first reported value. Not an image orientation or tolerance issue.
        assert (max(coarse),sum(e>2 for e in coarse),model(shape,23,17,True),values[1111])==(3,2,199,196)
# Affine projected ornament plane: same clip W for all four vertices.
# Check neighbor reconstruction across rotated, mirrored and non-square
# pixel footprints; both horizontal and vertical opposite-lane directions.
count=0
for inverse in (False,True):
 for sx,sy,rot in ((.03125,.03125,0),(.05,.022,.7),(.014,.081,1.3)):
    dx=(sx*math.cos(rot),sx*math.sin(rot))
    dy=(-sy*math.sin(rot),sy*math.cos(rot)*(-1 if inverse else 1))
    def uv(x,y):return (-.86+x*dx[0]+y*dy[0],-.9+x*dx[1]+y*dy[1])
    for shape in range(1,5):
     for y in range(32):
      for x in range(32):
       p=uv(x,y);v=d(shape,*p)
       px=uv(x^1,y);py=uv(x,y^1)
       exact=abs(v-d(shape,*px))+abs(v-d(shape,*py))
       hx=1 if x%2==0 else -1;hy=1 if y%2==0 else -1
       fallback=abs(v-d(shape,p[0]+hx*dx[0],p[1]+hx*dx[1]))+abs(v-d(shape,p[0]+hy*dy[0],p[1]+hy*dy[1]))
       assert abs(exact-fallback)<1e-12
       count+=1
print("NITRO_AFFINE_FINE_DERIVATIVE_PASS",count,"unchangedThreshold",2)
