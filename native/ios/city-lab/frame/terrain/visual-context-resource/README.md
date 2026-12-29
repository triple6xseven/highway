# Immutable full-city terrain visual resources (X29)

`CityTerrainVisualResource.load(contextRoot:cityAssetsRoot:)` opens the
canonical X28 context pack and the original City terrain material assets
once. It returns an immutable Swift value with four template ranges over
shared, unexpanded vertex/index buffers, one 720 × 720 R32Float height
field, the five original material texture descriptors and bytes, and the
two original GLSL files. Its `selection` uses the independently sealed
X28 region-table reader, with the original 1,296 region records and eight
ordered draw bins. No extra region buffer or texture per patch. The
private initializer prevents a caller from supplying its own evidence.

The 14,286-byte receipt itself is pinned *before* parsing. It binds the
original source revision/tree, geometry layout, material IDs, sampler
states, texture dimensions, original shader identities and all payload
digests, including references into the existing four-tile asset package.
Changing the map requires an explicitly qualified new receipt, not merely
a matching checksum file sent with the assets. Root directory names and
the context file inventory are checked. Resources must be ordinary files
of the admitted size; opened root/child/leaf links and special files are
rejected. Only the terrain dependencies from CityPracticeAssets are
accessed. The opened descriptors, byte budgets and content hashes apply
to the same owned bytes; reads do not depend on lazy file mappings.

This is a fixed visual resource, not a Metal renderer or a physics pack.
Do the load once at session/asset setup, share that value with the
selector and uploader, and retire GPU resources with their owning
renderer. There is no global path cache, automatic renderer activation,
per-frame hash, or widening of play bounds. Do not retain both a second
copy of these material fields and a legacy terrain owner when integrating.
The two original GLSL files verify source provenance, not native shader
execution. Render-time brush stamps, original dynamic effects and handset
playability are not certified here.

## Check

From the repository root, with the original pinned Git objects and
locked Three dependency available, run:

```sh
bash native/ios/city-lab/frame/terrain/visual-context-resource/verify-resource.sh
```

On a shallow checkout first fetch the source and X27 base objects
`9c9b6057e748332cb172de3b7a96a4158debb9c6` and
`2a4fddd0c5817cd05c99e63ab182ab2e11252231`. The no-argument producer
expects Linux x64 and the pinned Node/V8 profile. Supply two already
prepared canonical directories instead to test the consumer on another
host. Set `SWIFTC` or `HIGHWAY_NODE_MODULES` to select tools if needed.

The gate runs the real Swift admission entry point. It checks the X28
templates/material/selector, clipped/long/corrupted data, wrong source
identity and manifest shape, a self-issued digest and receipt, missing/
extra/linked/special resources, and ownership after both fixture folders
are removed. Three separately compiled faulty consumers must fail the
specific intended assertion; compilation failure does not count. A separate
compiler check refuses direct construction of a forged owner. Test
directories are disposable copies; the original assets are never edited.
No Xcode project, production app, GPU or installation is modified.
