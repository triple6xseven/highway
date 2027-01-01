# Original default Orbital continuous admission qualification (host only)

Using the pinned unmodified JS City constructor (spawn x=0 z=127 heading=0 speed=0):
discrete actual input tape (gas/brake 0/.4, steering -1/0/1) travels west toward the
original road at z=110, then north toward x=-229, never warps/teleports or modifies
the starting pose. Steered by source road coordinates only. All 10,134 source
ticks remain within 13 m of an authored street; no unsupported contact, flight,
warp, traffic collision, or static collision. Source SHA/tree:
9c9b6057e748332cb172de3b7a96a4158debb9c6 / b6ee798ba74c022ec92094864d083bbe56fb7cd1.
Source tape SHA-256 99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf.

The same host physical owner (not a second simulation) using old 38 refuses
tick 9,554 and leaves 9,553 exactly committed, visits [189,188,170,169,151,133].
Candidate 39 commits all 10,134 with those same owners plus 115; entry 133 at
7,722 and 115 at 9,707. Peak cache four. Exact numeric residual 0.0 (including
the stricter source comparison) and exact discrete state. Archive SHA-256
df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22.

Run:
```sh
SWIFTC=/tmp/hwy-swift-bin/swiftc ./verify-host.sh \
 /tmp/hwy-swap/build51-candidate /tmp/hwy-swap/owner /tmp/highway-ashley \
 /tmp/hwy-next/damage38.json /tmp/hwy-next/full-source-v3 /tmp/hwy-city-full-collision/cooked \
 /tmp/hwy-city-route-limit/assets/CityHeliosPhysicalAssetsX44 /tmp/highway-ashley/native/ios/solo/city-next-owner-115 \
 /tmp/hwy-city-full-collision/CityFullCollisionStore.swift /tmp/hwy-city-collision-projection/CityCollisionSourceProjection.swift
```
The scope and explicit Orbital witness are host-only. This test does not grant
unsupported neighbouring owners, change the normal entry/selector, create a
Metal drawable, test UIKit, or claim a release.
