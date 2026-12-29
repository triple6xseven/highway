#!/usr/bin/env python3
"""Host validation of authentic build/IPA recipes, no fake bundle or SDK."""
import ast,subprocess,sys
from pathlib import Path
import recipe
owner=Path(sys.argv[1]).resolve();raw=(owner/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py').read_bytes()
ref=subprocess.check_output(['git','-C',str(owner),'show',recipe.REFERENCE+':native/ios/city-lab/app/startup-fix-x35/verify-delivery.py'])
head='a'*40;text=recipe.build_source(raw,head);delivery=recipe.delivery_source(ref)
assert text.count(recipe.IPA)==1 and recipe.INNER in text and 'source='+repr(head) in text and "'release_qualified':False" in text
assert recipe.IPA in delivery and recipe.BUNDLE in delivery and recipe.INNER in delivery and "'0.1.8'" in delivery
count=0
for operation in [lambda:recipe.build_source(raw+b'\n',head),lambda:recipe.build_source(raw,'not-sha'),lambda:recipe.delivery_source(ref+b'\n')]:
 try:operation()
 except ValueError:count+=1
 else:raise AssertionError('unreviewed recipe accepted')
print('ASHLEY_X44_ENGINEERING_RECIPE_PASS negativeRefusals='+str(count)+' sameBundle=true noIPA=true')
