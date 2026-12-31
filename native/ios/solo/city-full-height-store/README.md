# Full City physical source / bounded height storage candidate

The next City expansion must not multiply resident terrain buffers or
copy incorrect collision behavior. Build 49 has **38/324** admitted height
owners, not a fully driveable City. This independent lane extracts the
entire pinned original world using the same source/tree as the existing
38-owner archive. It does not activate the remaining 286 owners.

## New source-backed data

- 324 original 120 m tiles, 544,644 exact Float32 height words including
  duplicated shared edges; 26,568 toroidal seam words verified.
- 1,369 original static records, 11,310 original street records, seven
  ramp identities, 82,944 wall-grid bins and 11,664 ordered street bins.
  Original tags/shapes are retained; unsupported shapes are not flattened
  into boxes or marked physically admitted.
- Strict projection of the shipped 38: all height words, ordered tile
  memberships and qualified original shape fields match. No prior archive
  or thresholds altered. Shared static/prop identity is retained.
- Source-generated Last Light graph matches the existing 285-node/1,042-edge
  catalogue verbatim. With the conservative +/-9 m height halo and 5 m
  edge samples, only 17 nodes and 40 directed edges fit the current 38.
  This is an address-coverage receipt, not the Stage's live geometry /
  spawn / corner / travel receipt. Last Light remains unavailable.

The seekable little-endian file has a 16-byte header and one 6,724-byte
payload per owner. All 324 heights take **2,178,592 bytes**, compared with
2,905,632 bytes of base64 height payload alone (25.02% less before JSON
overhead); the independent 28,271-byte authenticated manifest records
per-tile SHA-256. No compression/decompression in the drive loop.
Collision metadata is separate, 3,256,830 bytes, **not** yet a native
decoder or memory-budget claim. Files are generated from source, not
duplicated as authored binary blobs in Git. Full exact SHA-256 values are
sealed in the dedicated CI; no shipping package modification.

## Swift storage

One synchronous future physical owner reads the fixed offset, verifies
the sealed manifest and per-tile digest, then atomically installs up to
four tiles. Reuses retained overlap; unchanged windows and height queries
do not touch disk. Failed new reads do not replace the previous window.
Committed payload maximum 26,896 bytes, possible transient old+new payload
maximum 53,792 bytes, excluding metadata/allocator overhead. Separate
storage-only test verifies every native height word, 10,000 repeated
queries, overlap/reorder, invalid window, coordinate, header, size,
manifest, changed tile and atomic refusal; retirement releases cache.
Actual Mac execution and iPhoneOS ARM64 SDK compile are the next gate.
No Metal code, established product graph, Bundle ID, direct port or main
changed. Not a new IPA or a device FPS result.

Next integration: replace qualified 38 height transport under the same
Stage physical owner, compare actual route and retention; separately
qualify the additional styles of floor/road/static/prop collision and
visual draw owners before admitting new districts. Full-height storage
alone never grants a drive lease.
