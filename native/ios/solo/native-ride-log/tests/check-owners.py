"""Portable owner-anchor and negative checks only. Apple CI independently builds the full selected graph."""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D))
import overlay as m
N=D.parents[1]
for n,fn in [(N/'solo/city-asterion-product-drawable/CityAsterionProductController.swift',m.city),
             (N/'nextgen-live/TidalLiveController.swift',m.tidal),(N/'nextgen-live/TidalLiveHUD.swift',m.hud)]:
    s=n.read_text();revised=fn(s)
    assert 'nativeRideSender' in revised or 'tapSendLog' in revised
    assert revised.count('UIPasteboard.general')==s.count('UIPasteboard.general')
    # Never harvest data from global clipboard. Retain the original explicit Copy outputs.
    assert ' = UIPasteboard' not in revised and '=UIPasteboard' not in revised
    try:fn(revised)
    except ValueError:pass
    else:raise AssertionError(n)
    print(n.name, 'anchor and duplicate negative PASS')
