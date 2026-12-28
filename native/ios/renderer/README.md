# Renderer

Reserved for the Metal renderer and explicit resource ownership: device,
queues, pipelines, textures, depth/AA targets and scene buffers. First slice
is one road, car and authored environment from the reference commit. Accept
read-only simulation snapshots; keep geometry/visual comparison receipts and
allocation lifetimes measurable. Do not reduce the selected visual quality
to make a benchmark pass. No physics or network authority here.
