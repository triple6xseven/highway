"""Exact old sealed owners vs typed owner admission; no archive extension."""
import hashlib,re,pathlib,math,json,sys
p=pathlib.Path(sys.argv[1])/'CityTileArchive.swift';b=p.read_bytes();assert hashlib.sha256(b).hexdigest()=='9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a';s=b.decode()
def ids(name):return set(map(int,re.search(r'static let '+name+r' = \[([\d,]+)\]',s)[1].split(',')))
west=ids('qualifiedWestIDs');wide=ids('qualifiedHeliosX36IDs');outer={132}|wide;asterion=ids('qualifiedAsterionX44IDs');damage=asterion|{148,167};north=damage|{115};combined=north|{172,205}
for name,id in [('north',115),('east',172),('south',205)]:assert f'private static let {name}=Owner(id:{id},' in s
scopes=[('west',west,(-240,120),(0,240)),('wide',wide,(-240,240),(-240,240)),('outer',outer,(-360,240),(-240,240)),('asterion',asterion,(-1080,240),(-240,240)),('damage',damage,(-1080,240),(-240,240)),('north39',north,(-1080,240),(-360,240)),('combined41',combined,(-1080,240),(-360,360))]
ramp_rows=json.load(open(pathlib.Path(__file__).with_name('golden.json')))['ramps']
def neg_ramp(id):
 x,z=(id%18*120-1080,id//18*120-1080)
 for r in ramp_rows:
  a,b=r['x']-r['w']/2-2.7,r['x']+r['w']/2+2.7;u,v=sorted([r['z']+r['dir']*(-.07-2.7),r['z']+r['dir']*(r['d']+2.7)])
  if x<=b and x+120>=a and z<=v and z+120>=u:return False
 return True
count=0
for name,sealed,xr,zr in scopes:
 dx=[i%18*120-1080 for i in sealed];dz=[i//18*120-1080 for i in sealed]
 derivedX=(min(dx),max(dx)+120);derivedZ=(min(dz),max(dz)+120)
 assert derivedX==xr and derivedZ==zr
 for id in sealed:
  x,z=(id%18*120-1080,id//18*120-1080)
  assert xr[0]<=x<=x+120<=xr[1] and zr[0]<=z<=z+120<=zr[1] and neg_ramp(id),(name,id)
 for i in range(324):
  X,Z=(i%18*120-1080,i//18*120-1080)
  for x in [X,math.nextafter(X,-math.inf),math.nextafter(X,math.inf),X+60,math.nextafter(X+120,-math.inf),X+120]:
   for z in [Z,math.nextafter(Z,-math.inf),math.nextafter(Z,math.inf),Z+60,math.nextafter(Z+120,-math.inf),Z+120]:
    if not(-1080<=x<1080 and -1080<=z<1080):
     assert not (xr[0]<=x<xr[1] and zr[0]<=z<zr[1]);count+=1;continue
    owner=int(math.floor((x+1080)/120))+18*int(math.floor((z+1080)/120));valid=0<=math.floor((x+1080)/120)<18 and 0<=math.floor((z+1080)/120)<18
    # Original window.tile(owner) independently checks the exact admitted
    # archive; no rectangle alone authorizes its interior holes.
    old=valid and owner in sealed and xr[0]<=x<xr[1] and zr[0]<=z<zr[1]
    new=valid and owner in sealed and derivedX[0]<=x<derivedX[1] and derivedZ[0]<=z<derivedZ[1]
    assert old==new,(name,x,z,owner,old,new)
    count+=1
 print('CITY_RECOVERY_TYPED_SCOPE_EQUIVALENCE',name,len(sealed),'allOwnerTilesNegativeRamp=true')
blocked=[i for i in range(324) if not neg_ramp(i)];assert blocked
future=[i for i in range(324)if i not in combined and neg_ramp(i) and ((i%18*120-1080)>=240 or (i//18*120-1080)<-360 or (i//18*120-1080)>=360)]
print('CITY_RECOVERY_TYPED_SCOPE_PASS',count,'scopeOwnerChecks','all324RampExtentBlockedOwners',blocked,'nonRampOutOfOldAxisButNOT_ADMITTED',len(future))
