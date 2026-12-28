# Native cosmetic selection · Ashley lane

Independent value-only Swift port from the original source at
`e903161bb5eac7ffd39669eca4eea086f7ddf944`. This module owns only cosmetic
body-kit selection and local Stock/undo state. It is not linked into the
practice app, renderer, physics, network, garage UI or persistence layer;
project generation and activation remain the integrator’s responsibility. The
module lives outside auto-discovered core/renderer/platform/network roots to
keep all existing Xcode project outputs byte-identical.

- The original integer wire code (legacy 2-bit fields, extended wings,
  signature and selected workshop flags) is preserved. Typed decode refuses
  noncanonical or malformed input; `normalized` exposes the explicit legacy
  fallback policy for migration only. Raw fitting and slot reads reproduce
  the legacy no-op/default contract. Nothing changes the existing mechanical
  `TuningSelection`.
- `NativeBodyGarage` separates the equipped code from local undo per car,
  using the 33 source-authored vehicle IDs. Selecting the same part keeps the
  spare; a different part clears it; Stock/restore changes only its car.
  A fresh Stock toggle performs no write. The equipped-only accessor cannot
  leak the local spare into rendering/ghosts/network.
- No new storage namespace or preferences migration is introduced. The next
  qualified step can add named cosmetic looks, then an appearance-to-mesh
  contract and true Garage UI under an agreed owner.

## Reproducible verification

From the repository root, with Node and swiftc:

```sh
npm ci
sh native/ios/appearance/tests/verify-appearance.sh
```

The generator hashes the exact pinned original JS files before calling their
actual exports. It enumerates all 1,048,576 raw 20-bit values, retaining 5,400
canonical codes; all 216,000 slot-fitting transitions, 5,400 signature and
part readings, malformed integer cases, and 37,800 Stock/undo transitions
are captured. Native host checks compare every accepted/rejected raw code,
every resulting value, typed JSON decode/encode and unrelated car isolation.
Source JS tests are separate from compiled Swift evidence. The generated
oracle is ephemeral, not a game asset. No physical iPhone test or game
integration is claimed by this host gate.
