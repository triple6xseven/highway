"""Generate a distinct, original RGB diagnostic version of the game's night-road motif.
No downloaded images, external fonts, transparency, or status/checkmark claim.
"""
from pathlib import Path
from PIL import Image, ImageDraw

R=2
d=1024
N=d*R
def pos(*xy):return tuple(round(x*R) for x in xy)
def poly(draw,points,color):draw.polygon([pos(*p) for p in points],fill=color)
def line(draw,points,color,width):draw.line([pos(*p) for p in points],fill=color,width=round(width*R),joint="curve")
def ellipse(draw,box,fill=None,outline=None,width=1):draw.ellipse(pos(*box),fill=fill,outline=outline,width=round(width*R))
def rect(draw,box,color):draw.rectangle(pos(*box),fill=color)
def gradient(stops):
    image=Image.new('RGB',(N,N)); out=ImageDraw.Draw(image)
    for y in range(N):
        a,b,v=stops[-2],stops[-1],y/(N-1)
        for t1,t2 in zip(stops,stops[1:]):
            if t1[0]<=v<=t2[0]:a,b=t1,t2;break
        q=(v-a[0])/(b[0]-a[0])
        color=tuple(round(x+(z-x)*q) for x,z in zip(a[1],b[1]))
        out.line([(0,y),(N,y)],fill=color)
    return image

sky=gradient([(0,(8,14,39)),(.40,(37,20,78)),(.62,(15,26,52)),(1,(6,12,34))])
draw=ImageDraw.Draw(sky)
# A restrained actual sun disc in the left half, clipped into analog bars.
sun=gradient([(0,(255,213,167)),(.24,(255,184,143)),(.46,(245,88,146)),(1,(92,51,180))])
mask=Image.new('L',(N,N),0);m=ImageDraw.Draw(mask)
ellipse(m,(115,121,655,661),255)
for y,h in ((420,11),(454,15),(494,20),(540,22),(590,28)):rect(m,(0,y,1024,y+h),0)
sky.paste(sun,(0,0),mask)
draw=ImageDraw.Draw(sky)
ellipse(draw,(96,102,674,680),None,(113,73,137),3)
# Distinct skyline silhouettes; the optical diagnostic world remains
# recognizable, not a crop of the published game icon.
poly(draw,[(0,639),(0,431),(54,431),(54,480),(103,480),(103,395),(153,395),(153,521),(189,521),(189,458),(231,458),(231,539),(286,539),(286,498),(322,498),(322,557),(368,557),(368,518),(402,518),(402,574),(455,574),(455,641)],(24,22,57))
poly(draw,[(569,641),(569,536),(616,536),(616,473),(656,473),(656,520),(713,520),(713,418),(752,418),(752,450),(792,450),(792,392),(828,392),(828,476),(891,476),(891,428),(931,428),(931,504),(974,504),(974,459),(1024,459),(1024,641)],(21,24,57))
for x,y,h in ((116,409,57),(135,431,46),(720,430,33),(807,412,45),(821,420,53),(899,440,40)):
    line(draw,[(x,y),(x,y+h)],(89,101,150),4)
rect(draw,(0,618,1024,626),(58,39,102))
poly(draw,[(0,1024),(0,871),(473,600),(551,600),(1024,871),(1024,1024)],(24,25,53))
poly(draw,[(26,1024),(479,600),(545,600),(998,1024)],(14,17,40))
# Road perspective and test calibration marks. Bright teal/magenta edge,
# contrasted central lane retains the legacy game's recognizable motif.
poly(draw,[(0,1009),(472,608),(481,608),(28,1024),(0,1024)],(61,251,232))
poly(draw,[(1024,1009),(552,608),(543,608),(996,1024),(1024,1024)],(245,103,199))
for points in [[(509,631),(515,631),(516,648),(508,648)],[(507,682),(517,682),(519,715),(505,715)],[(502,772),(522,772),(526,834),(498,834)],[(489,927),(535,927),(542,1024),(482,1024)]]:poly(draw,points,(230,246,255))
# Crosshair and test plate, no check mark or text dependency. The teal
# optical cube-like "M" glyph distinguishes this app from Native/City Dev.
poly(draw,[(765,101),(909,101),(958,150),(958,301),(910,350),(765,350),(716,301),(716,150)],(8,21,42))
line(draw,[(765,101),(909,101),(958,150),(958,301),(910,350),(765,350),(716,301),(716,150),(765,101)],(46,234,232),7)
line(draw,[(756,279),(756,166),(837,236),(918,166),(918,279)],(222,251,249),19)
line(draw,[(837,236),(837,302)],(46,234,232),6)
line(draw,[(709,92),(676,92),(676,125)],(208,162,243),5)
line(draw,[(965,359),(998,359),(998,326)],(208,162,243),5)
output=sky.resize((d,d),Image.Resampling.LANCZOS)
p=Path(__file__).resolve().parent/'Assets.xcassets/AppIcon.appiconset/AppIcon.png'
assert output.mode=='RGB' and output.size==(1024,1024)
output.save(p,format='PNG',optimize=True)
