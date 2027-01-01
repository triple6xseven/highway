# Build59 cold-frame mismatch: offline localization, no approval gate

No shader change, no new GPU run, no tolerance, and **no release approval**. This read-only audit consumes three exact GitHub artifacts:

1. 18381180830 (run 53087335177), the failed old/new street allocation comparison.
2. 18381541008 (run 53086820818), a separate terrain specialization experiment retaining stock A/A frames.
3. 18378722347 (run 53082162423), the published Build58 donor, solely for the byte-authenticated original point and facade packs.

Run `python3 localize.py GLOW.zip TERRAIN.zip BUILD58.zip` with NumPy. Compare stdout to observed.json. Archive identities, input formats, original matching full-frame hashes, the comparison masks and negative gate are checked before producing a result.

For the authentic original starting pose at 986×455, the first stock color and all compared depth planes are byte-identical across the two Apple runs. Old A1/A2 and candidate B1 match exactly in the glow run. Candidate B2 changes two adjacent pixels by one RGB step with identical alpha and depth. In the independent run the stock A/A control changes the same color to the same other color one pair to the left on the same scanline. This refutes the assumption that this failure class requires the new selector; it does not prove that the selector passes the original gate.

The original point shader wraps world positions, applies camera rotation, distance fade, depth bias and the original screen-space point size. Projecting the superset of every shipped point at both double and float32 precision excludes the four disputed centers even with a full extra pixel surrounding each billboard. Nearest street point bounds are at least 47.16 pixels away, building point bounds 7.56. Conservative distance rejection is expanded, not tightened. Original point MSL entry points: cityX30StreetGlowVertex and cityX42BuildingGlowVertex. The inherited CPU selector cannot directly emit point fragments at these screen locations at this state.

Intersecting the actual thirteen recorded facade draw ranges from the original render with the four sample rays identifies a matching material-4 triangle: mesh 170, original triangle 446. Its interpolated depth is within 0.57 Float32 ULP of the stored Metal depth in all four cases. This is geometric attribution, **not an observed GPU primitive ID, a finding about all frames, or a proof of which instruction changed the color**.

Do not rerun this full comparison until its nondeterministic path has been isolated. A small next diagnostic is an offscreen crop/readback preserving original screen-space coordinates, scissor/viewport and geometry: on a stock renderer capture the actual primitive ID/depth, interpolated world position, normal, rough-texture and pre-conversion RGB at mesh 170 faces 446 and 453, across the y=189 pixel pairs. Preserve strict full-frame checks separately. If a binary is needed before resolving this, assemble a different candidate retaining the exact Build58 street owner+shaders, with only independently validated diagnostics changes; link it afresh, package and verify it on its own merits. The existing failed combined binary cannot be reused.
