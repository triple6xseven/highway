"""Independently verify unchanged startup-delivery checks, exact new identity and source."""
import os,sys,subprocess,json
from pathlib import Path
root=Path(sys.argv[1]);artifact=Path(sys.argv[2]);head=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
p=root/'native/ios/city-lab/app/startup-fix-x35/verify-delivery.py'
s=p.read_text()
for a,b in [('Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa','Highway-Native-Lab-X35-City-Start-Fix-unsigned.ipa'),('X35StartupBuildManifest.json','X35CityStartBuildManifest.json'),("'0.1.5'","'0.1.7'"),("'36'","'38'"),('X35_STARTUP_DELIVERY_PASS','X35_CITY_START_DELIVERY_PASS')]:
    if not s.count(a):raise ValueError('verification drift '+a)
    s=s.replace(a,b)
m=json.loads((artifact/'BUILD-MANIFEST.json').read_text())
assert m['source']==head and m['base_product_source']=='0a7d0cb408d7595b0b17517c0ecad02208e94583'
sys.argv=[str(p),str(artifact),head]
exec(compile(s,str(p),'exec'),{'__name__':'__main__'})
