# Renderer finish admission: independent red evidence

Owner source under test: immutable Ashley `b1475925d5a4e933c744ea0ea566a4ea25d1bc26`
(tree `fa64d8bb0951232177bd39096a08ddc5ff2229d8`). All owner paths are unchanged.
This test does not authorize or convert this version's authoring GLBs into a
native render asset. It checks signed half-float finish semantics against the
real original source instead of only testing a GLB roundtrip of a previously
decoded number. No visual, GPU or physical-device claim.

Node 24.24.0, Three r187: current original `Float16BufferAttribute.getComponent`
returns the stored Uint16 word, whereas `getX/getY/getZ/getW` perform the actual
half-float conversion. The original source asks for the latter. Tideknife and
Chin first appended vertex source storage words are
`[15237,15237,15237,47185]`; the shader's original values are
`[0.93994140625,0.93994140625,0.93994140625,-0.53955078125]`. Actual current GLB
stores the former as Float32. A renderer that uses existing `zxc.dry.opaque`
correctly refuses these non-linear RGB and invalid signed-tag values.

Generate the actual owner pack from this exact checkout and independent
approved catalog seed, then compare the four semantic channels for each
of the five real parts and both authoring vertex orders:

```sh
npm ci --ignore-scripts
git fetch --no-tags --depth=1 origin 173cf8cc876df05af116f2e11d14b7c6a3e4f092
tmp=$(mktemp -d)
git show 173cf8cc876df05af116f2e11d14b7c6a3e4f092:native/ios/renderer/assets/contract/catalog.v1.json > "$tmp/catalog.json"
node native/ios/appearance/tests/export-zxc-front.mjs "$tmp/authoring" "$tmp/catalog.json"
node native/ios/renderer/assets/contract/appearance-resolution/tests/verify-ashley-finish-semantics.mjs "$tmp/authoring"
rm -rf "$tmp"
```

**Expected red on the owner source above:** 13,216 finish lane comparisons,
12,704 wrong. `DataUtils.fromHalfFloat(rawWord)` exactly matches the true
source accessors. The same test run against an isolated disposable copy
with only the following proposed owner fix is green (13,216/13,216 exact):

```js
const arr=(attr,i)=>['getX','getY','getZ','getW'].slice(0,attr.itemSize).map(m=>Math.fround(attr[m](i)))
```

Do not treat that isolated temporary fix as a published Ashley branch. The
owner must correct and independently qualify her exporter; its output hashes
necessarily change. The integrator should pin the actual corrected immutable
source/receipts before constructing a packed CPU decoder witness. Do not
reinterpret or silently accept the bad original GLB as a runtime mesh.
