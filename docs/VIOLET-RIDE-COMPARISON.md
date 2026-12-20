# Interpreting matched Violet Fang rides

Use two existing, deliberately exported extended v8 recordings from the same
installed iPhone. These commands read only the named local files; they do not
contact the collector or modify the game.

    node scripts/ride-summary.mjs --compare-violet before.ndjson after.ndjson
    node scripts/ride-summary.mjs --compare-violet-policy before.ndjson after.ndjson

The first asks whether drawing was faster at the **same observed surface and
pace**. An Auto resize can legitimately leave no comparable same-surface windows.
The second compares wide, maximum-pressure Auto windows with the same recorded
visual controls and matched downhill station/speed and weather buckets. It
allows actual buffer dimensions, reserve and effective pace to differ.

Auto FPS does not prove that Adaptive Quality was enabled or that every custom
option matched. If the driver independently confirms the same device, Adaptive
Quality **On** for both recordings, and identical selected graphics options,
add `--confirmed-matching-graphics` to the policy command. Otherwise it reports
descriptive distributions and withholds paired FPS and callback-rate deltas.

Compare time at each framebuffer and pacing target, drawn FPS, callback
cadence, deliberate skips and stalls. Faster drawing at fewer pixels trades
sharpness for cadence, not faster rendering of the same image. Rotation,
dirty/mixed windows, coverage gaps and adaptation transitions are excluded from
the policy comparison; these windows do not describe the whole ride or establish
thermal equivalence, compositor FPS or GPU time. Keep measured device claims
separate from synthetic verification.
