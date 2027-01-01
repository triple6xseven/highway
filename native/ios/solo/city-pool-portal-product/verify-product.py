"""Use the exactly qualified Build53 product recipes with only Build54
graph / version / filename pins replaced. No legacy resource or signing change."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
BASE=HERE.parents[1]/'nextgen-live'
OLD='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
GRAPH='2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f'
mode=sys.argv.pop(1)
assert mode in ('sdk','package')
p=BASE/('verify-sdk.py' if mode=='sdk' else 'package.py')
assert hashlib.sha256(p.read_bytes()).hexdigest()=={'sdk':'cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328','package':'698105864bb9c7b22d11b6b3c99f3d748a520a776fe1a36f7d37885d74f2d86b'}[mode]
s=p.read_text()
assert s.count(OLD)==1
s=s.replace(OLD,GRAPH)
if mode=='sdk':
    assert s.count('341')==3
    s=s.replace('341','343')
else:
    assert s.count("VERSION='0.1.22'; BUILD='53'")==1
    s=s.replace("VERSION='0.1.22'; BUILD='53'","VERSION='0.1.23'; BUILD='54'")
    assert s.count('Highway-Native-Lab-0.1.22-build53-tidal-unsigned.ipa')==1
    s=s.replace('Highway-Native-Lab-0.1.22-build53-tidal-unsigned.ipa','Highway-Native-Lab-0.1.23-build54-city-contact-unsigned.ipa')
    assert s.count('Same-bundle Tidal experimental live entry; previous City/Downhill assets preserved; no physical-device qualification')==1
    s=s.replace('Same-bundle Tidal experimental live entry; previous City/Downhill assets preserved; no physical-device qualification','Same-bundle Tidal lossless visibility plus two qualified City pool/portal false refusal fixes; 38-owner City remains limited; no physical-device qualification')
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
