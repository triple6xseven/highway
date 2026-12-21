"""Repack the two documented NASA SVS #3615 composites into one 2K atlas."""
from argparse import ArgumentParser

import numpy as np
from PIL import Image

args = ArgumentParser(description=__doc__)
args.add_argument("clear", help="NASA earth_noClouds-0330.jpg")
args.add_argument("cloudy", help="NASA flat_earth03.jpg")
args.add_argument("output")
opt = args.parse_args()
clear = Image.open(opt.clear).convert("RGB")
cloudy = Image.open(opt.cloudy).convert("RGB")
if clear.size != (2048, 1024) or cloudy.size != clear.size:
    raise ValueError("Expected registered 2048 × 1024 NASA SVS #3615 sources")

# Solve cloudy ≈ clear + (1 - clear) * cloud coverage in display space.
# Published sources differ slightly in encoding. Mask green-water residuals
# below 3.5% and leave the cloud-free RGB unchanged.
b = np.asarray(clear, dtype=np.float32) / 255
c = np.asarray(cloudy, dtype=np.float32) / 255
white = 1 - b
coverage = np.clip(np.sum((c - b) * white, axis=2) /
                   np.maximum(np.sum(white * white, axis=2), .01), 0, 1)
coverage = np.clip((coverage - .035) / .915, 0, 1) ** 1.08

# Never encode alpha zero. This is data, not transparency: even image
# decoders with premultiplied staging must retain the RGB of clear skies.
atlas = clear.copy()
atlas.putalpha(Image.fromarray(np.round(64 + 191 * coverage).astype(np.uint8)))
atlas.save(opt.output, "WEBP", quality=85, alpha_quality=70, method=6)
