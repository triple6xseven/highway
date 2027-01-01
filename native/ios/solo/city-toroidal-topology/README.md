# Source-world toroidal neighborhood geometry

This is an isolated source candidate, not an activated City boundary change.
The current archive seam loop uses id+1 even when column17 crosses into the
next row; that is not the true east neighbor. Current physical admission also
explicitly refuses wrap. A future complete-world tile authority needs correct
periodic neighbor IDs before enabling seam traversal, especially owner125's
east neighbor108 rather than126. Source grid is 18×18 ×120 m; four corners
of the true 9m/17m terrain footprint span at most a circular 2×2 neighborhood.

Actual optimized Swift host test on pinned hardened41: all 648 periodic
shared boundaries (36 wrap) and 26,568 exact Float32 words from the authenticated
original height file. 93,312 real source-grid address footprints, 86,536
identical old nonwrap footprints, 6,776 new wrap addresses checked against
actual original corner ownership, 13 negative geometry/owner/radius checks.
Membership holes/diagonal contact/false row wrap reject. No physical
scope, collision, active map, camera, wheel, traffic, lease, or drive permission
change. Integrate with actual typed physical authority and qualify true seam
routes, camera, map, Recover and stale arrivals before enabling traversal.

Reproduce: SWIFTC=swiftc python3 -B verify.py HARDENED41_GRAPH ORIGINAL_HEIGHT.bin
