# Stage CPU latency qualification (diagnostic only)

Build 49's Apple GPU receipt sampled 60 rendered frames along the 11,262-tick
original route. Its CPU p95 begins after Stage.advance. It therefore is not a
measurement of physical streaming, tick latency, or whole-frame pacing.

This wrapper runs the existing authenticated selected-38 Stage host replay
with the same inputs and qualification gates, but times the actual
`continuous.advance` call and, independently, the source preparation/observation
block. It compiles the host with `-O`, not the original correctness harness's
`-Onone`. No shipping Swift source, Metal shader, package, quality setting,
physical archive or acceptance threshold is changed. Reference comparisons,
test input injection, transition classification, and logging are excluded
from the advance timer. CPU scene preparation is separately timed, not GPU
submission or display. No frame rate claim is made.

Use the same arguments as `city-expanded-admission/verify-host.py`:

```sh
python3 -B native/ios/solo/city-stage-latency/verify.py \
  "$owner" "$expanded_admission" "$corridor" "$registry" \
  "$frame_witness" "$population_witness" "$traffic_witness" "$facades" \
  "$damage38" "$damage_witness" "$drive_witness" "$continuous_oracle"
```

All input hashes and existing route checks are enforced by the original runner.
The first zero-elapsed callback is reported separately. Each subsequent real
tick is classified into exactly one of steady, owner-only change, or physical
tile-window change. All seams are printed individually; nearest-rank
percentiles are not meaningful for rare seams without their counts and max.
The route includes a real persisted pickup. Disk I/O during that committed
tick belongs in the advance measurement rather than being excluded.

The tests use synthetic callback timestamps and a Linux or macOS host.
No physical iPhone, rendered framebuffer, audio output, thermal state, real
present cadence, or end-to-end gameplay FPS is measured. A new performance
change should be based on the observed distribution, then checked against the
same route and a real XS Max soak.
