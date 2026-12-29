"""Reuse complete X35 startup packaging, same app identity; independent source receipt."""
import hashlib,importlib.util,os,re,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
RUN=Path(os.environ['HIGHWAY_X35_AUDIO_BASE']).resolve()
OLD=RUN/'native/ios/city-lab/app/startup-fix-x35/build-startup-x35.py'
spec=importlib.util.spec_from_file_location('startup_build',OLD);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
source=module.source()
def patch(a,b):
    global source
    if source.count(a)!=1:raise ValueError('build seam drift '+a)
    source=source.replace(a,b,1)
head=subprocess.check_output(['git','-C',str(HERE),'rev-parse','HEAD'],text=True).strip()
if not re.fullmatch('[0-9a-f]{40}',head):raise ValueError('invalid Ashley revision')
patch("base.VERSION='0.1.5';base.BUILD='36'","base.VERSION='0.1.7';base.BUILD='38'")
patch('X35StartupBuildManifest.json','X35CityStartBuildManifest.json')
patch('Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa','Highway-Native-Lab-X35-City-Start-Fix-unsigned.ipa')
patch("source=run('git','-C',ROOT,'rev-parse','HEAD',capture_output=True,text=True).stdout.strip()",
      "source="+repr(head))
patch("'mode':'unified Downhill and bounded City native hardware preview, actual opt-in frame pacing diagnostics X35, optimized -O; not physical GPU/release qualification',",
      "'mode':'X35 hardware preview, first City presentation gate and live solver-driven vehicle audio, optimized -O; no physical-device claim',\n            'base_product_source':'0a7d0cb408d7595b0b17517c0ecad02208e94583',")
def build(*args):
    original=module.module.OLD
    ns={'__file__':str(original),'__name__':'x35_live_audio_product'}
    exec(compile(source,str(original),'exec'),ns);ns['build'](*args)
