# Genesis experience laboratory

Independent experimental implementation. No mandatory registry, coordinator or hosting provider.

## Run
Node 22+, no packages: `node lab.mjs`, open http://127.0.0.1:8789. Alternatively open experience.html directly for a standalone simulation. Neither requires GitHub at runtime.

## Verify
Run node proof.mjs, node interaction.mjs, node extension.mjs, node exchange.mjs. Optional GitHub Actions runs these plus HTTP tests.

## Portable evidence
node exchange.mjs export bundle.json
node exchange.mjs inspect bundle.json trusted-keys.json

Trusted keys must be independently established, not accepted merely because a bundle contains them.

## Boundaries
Local-only demo; ephemeral keys and state, simulated authentication, deterministic synthesis, no production security or remote execution attestation. The static workbench is not connected to signed state. No public deployment implied.
