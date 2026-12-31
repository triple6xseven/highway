"""Use the unchanged Build49 SDK/Metal/packaging path, with hotfix graph."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-expanded-admission'
p=OLD/'verify-apple.py';raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='c479d2ccf4760ed2654ede44b5dabaac81c452c259f8585f76aedc39c93285fa'
s=raw.decode()
GRAPH='15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de'
def edit(a,b):
 global s
 assert s.count(a)==1,a[:120]
 s=s.replace(a,b,1)
edit('0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed',GRAPH)
edit("recipe.VERSION='0.1.18';recipe.BUILD='49';recipe.IPA='Highway-Native-Lab-0.1.18-build49-city-38-unsigned.ipa'","recipe.VERSION='0.1.19';recipe.BUILD='50';recipe.IPA='Highway-Native-Lab-0.1.19-build50-city-entry-unsigned.ipa'")
edit('version=0.1.18 build=49 libraries=13','version=0.1.19 build=50 libraries=13')
edit("'apple_continuous_route_offscreen':True,","'apple_continuous_route_offscreen':True,'city_drawable_attachment_contract':True,'canonical_landmark_bundle_paths':True,")
edit("+relic+APPLE_ROUTE_TAIL+'        try GarageAppleChecks.run(a[7])", "+relic+APPLE_ROUTE_TAIL+ENTRY_CHECKS+'        try GarageAppleChecks.run(a[7])")
edit("prefix=edit(prefix,'let physical=", "prefix='import QuartzCore\\n'+prefix\nprefix=edit(prefix,'let physical=")
edit("'APPLE_EXTENSION':(HERE/'AppleQualificationExtension.swift.txt').read_text()}","'APPLE_EXTENSION':(HERE/'AppleQualificationExtension.swift.txt').read_text(),'ENTRY_CHECKS':ENTRY_CHECKS}")
# Optional static construction probe. Both dynamic script transformations
# receive the exact same arguments and source; no Mac build is fabricated.
check=sys.argv[1:2]==['--check-plan']
if check:sys.argv.pop(1)
if check:
 # The old outer wrapper reads product-garage-entry/verify-apple.py into
 # s. Intercept its exact final invocation before it invokes Apple tools.
 needle="p=OLD/'verify-apple.py';s=p.read_text()"
 replacement=needle+"\ns=s.replace(\"exec(compile(script,str(baseDir/'build-ipa.py'),'exec'),\",\"exec(compile('print(\\\"ASHLEY_CITY_ENTRY_BUILDER_PLAN_PASS\\\")',str(baseDir/'build-ipa.py'),'exec'),\",1)"
 edit(needle,replacement)
# Delegate to the original wrapper; it uses its own exact relative paths.
sys.argv[0]=str(p)
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'first_frame_apple','ENTRY_CHECKS':(HERE/'AppleEntryChecks.swift.txt').read_text()})
