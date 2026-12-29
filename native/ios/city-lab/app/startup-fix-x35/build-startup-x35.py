"""Same Native Lab identity; startup-only hotfix with a new versioned build."""
import hashlib,importlib.util
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'frame-pacing-product-x35/build-product-x35.py'
if hashlib.sha256(OLD.read_bytes()).hexdigest()!='485077ac80fc2ac1a7de49045fd467c3fe280039e47190372fb17470486c7631':raise ValueError('X35 package owner drift')
spec=importlib.util.spec_from_file_location('x35_build',OLD);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
def source():
    s=module.source()
    for a,b in [("base.VERSION='0.1.4';base.BUILD='35'","base.VERSION='0.1.5';base.BUILD='36'"),('X35BuildManifest.json','X35StartupBuildManifest.json'),('Highway-Native-Lab-X35-Preview-unsigned.ipa','Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa'),('X35 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA','X35 STARTUP FIX ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA')]:
        if s.count(a)!=1:raise ValueError('X35 startup build seam drift: '+a)
        s=s.replace(a,b,1)
    return s
def build(*args):
    original=module.OLD
    ns={'__file__':str(original),'__name__':'x35_startup_product'}
    exec(compile(source(),str(original),'exec'),ns);ns['build'](*args)
if __name__=='__main__':print('X35 startup package source',hashlib.sha256(source().encode()).hexdigest())
