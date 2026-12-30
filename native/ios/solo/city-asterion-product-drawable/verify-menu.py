"""Actual existing menu publication and exclusive-mode owner, third choice
inside same app, preserves original 159 choices and no unavailable fallthrough."""
import sys,os,subprocess,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
owner,g=map(lambda p:Path(p).resolve(),sys.argv[1:])
source=(HERE.parent/'product-menu/tests/MenuOwnerChecks.swift').read_text()
s=overlay.edit(source,'$0 != .city && $0 != canyon','$0 != .city && $0 != canyon && $0 != .expandedCity')
s=overlay.edit(s,'check(unavailable.count==157)','check(unavailable.count==157 && NativeSoloLaunchCatalog.choices.count==160)')
s=overlay.edit(s,'first.offers==[.city:.boundedCityPreview,canyon:.restrictedCanyonPractice]','first.offers==[.city:.boundedCityPreview,canyon:.restrictedCanyonPractice,.expandedCity:.expandedCityPreview]')
s=overlay.edit(s,'let choice:NativeSoloChoice=k%2==0 ? .city:canyon','let choice:NativeSoloChoice=k%3==0 ? .city:k%3==1 ? canyon:.expandedCity')
s=overlay.edit(s,'lease.mode==(k%2==0 ? .city:.downhill)','lease.mode==(k%3==0 ? .city:k%3==1 ? .downhill:.expandedCity)')
s=overlay.edit(s,'ASHLEY_NATIVE_MENU_OWNER_PASS assertions=','ASHLEY_ASTERION_PRODUCT_MENU_PASS assertions=')
s=overlay.edit(s,'originalChoices=159 offered=2','originalChoices=159 additionalPreview=1 offered=3')
subset=['NativeModeSwitchOwner.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','NativeStageModeCoordinator.swift','PlaybackGate.swift','SliceAsset.swift']
with tempfile.TemporaryDirectory(prefix='asterion-menu-') as name:
 d=Path(name);test=d/'MenuChecks.swift';test.write_text(s)
 swift=os.environ.get('SWIFTC','swiftc')
 subprocess.run([swift,'-parse-as-library','-swift-version','5','-D',overlay.FLAG,*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(d/'modules'),*[str(g/n) for n in subset],str(test),'-o',str(d/'host')],check=True)
 asset=owner/'native/ios/core/Fixtures/ZxcSlice.json'
 overlay.need(overlay.sha(asset.read_bytes())=='2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467','authentic route asset')
 subprocess.run([d/'host',asset],check=True)
