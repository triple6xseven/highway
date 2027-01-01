#!/usr/bin/env python3
"""Frozen 48 candidate activation. No repo or product release action.
Usage BASE_GRAPH NEW_GRAPH [EXACT_LIGHT_PROP_SOURCE]; one selected immutable domain,
strict product prerequisite flags. Separate explicit qualification remains available.
"""
from pathlib import Path
import hashlib,json,sys
old,new=map(Path,sys.argv[1:3]);sha=lambda d:hashlib.sha256(d).hexdigest();files={p.name:p.read_bytes()for p in old.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==344 and digest(files)=='991b33ab1783b508fdf21c193ef8fc0ff1bb8c14ec141ca33e79c5ad5aa87dca' and not new.exists()
strict='HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
qual='HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION && (HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
n='CityTileArchive.swift';s=files[n].decode();assert s.count('#if '+qual)==2;s=s.replace('#if '+qual,'#if ('+strict+') || ('+qual+')');files[n]=s.encode()
n='CityHeliosProductBindingX44.swift';s=files[n].decode();a='#if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return .extended41';assert s.count(a)==1;s=s.replace(a,'#if '+strict+'\n        return .extended48\n        #elseif '+a[len('#if '):]);files[n]=s.encode()
if len(sys.argv)==4:
 n='CityStreetResponse.swift';raw=Path(sys.argv[3]).read_bytes();assert sha(raw)=='ce6126b50224cefcbccd47986a48436460deaeb87b7879ce41544cef035dfc04';files[n]=raw
 # No automatic enabling of source-light-prop code by the 48 product flag.
 # Keep it separate, visible compile-time source qualification exactly as
 # the independently qualified owner provided. Root may later introduce
 # explicit product activation after source Stage and Apple result.
new.mkdir();[(new/n).write_bytes(b)for n,b in files.items()];print('WAVE48_SELECTED_PRODUCT_OVERLAY',digest(files),'changed=',sorted(n for n,b in files.items()if b!=(old/n).read_bytes()),'productRequires41_39_38=true sourceQualifierCannotChooseProduct=true')
