#!/usr/bin/env python3
"""Actual authorized original WebP; preserve straight RGB+cloud alpha and WebGL's source vertical orientation. Full atlas only, not compact canvas mode."""
from pathlib import Path
from PIL import Image,ImageOps,__version__
import hashlib,sys
p,o=map(Path,sys.argv[1:]);assert not o.exists();H=lambda b:hashlib.sha256(b).hexdigest();assert H(p.read_bytes())=='d44715bfc5f5b9f1a78a1deb1a1cddc5edb40ce1c14fee847e4d8fcce65344bc' and __version__=='13.0.0';i=Image.open(p).convert('RGBA');assert i.size==(2048,1024) and i.getchannel('A').getextrema()==(64,255);raw=ImageOps.flip(i).tobytes();assert len(raw)==8388608 and H(raw)=='4db8e87a7fbfcc0d56e897b22d0cdfe70597ffc15dacf844a8613180f52846b1';o.write_bytes(raw);print('COMPLEX_ACTUAL_ORIGINAL_FULL_EARTH_DECODE_PASS width=2048 height=1024 alpha64...255 sourceOrientation=flipY actualGPU=false')
