# Core

Reserved for the portable deterministic simulation and generated data adapters.
Use `src/physics/`, existing road/vehicle references and fixtures as the
initial oracle. The first rendering slice reads recorded snapshots; no
duplicate physics implementation or registry until a parity fixture exists.
No UI, GPU, OS permissions, credentials or WebSocket ownership in this module.
