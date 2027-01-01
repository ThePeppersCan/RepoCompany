# Craftydd achievements

The exact HTTPS route `/craftydd-skills/sync` forwards the original request through a service binding to the existing Craftydd game Worker. Other routes, including the login bridge and the game itself, keep their existing routes.

The game service checks the access token and profile, applies its skill gains and imports, and returns the account's cumulative XP. Only that successful response is used. No save data, client-supplied achievement names, bearer tokens or travel vouchers are copied to the achievement ledger. The skill service remains responsible for validating individual gains and allowing imports. Synced local XP can therefore qualify. Creative play does not grant skill XP.

The first successful non-empty sync backfills earlier progress. Each subsequent sync runs the achievement work in the background. Identical snapshots are deduplicated briefly in memory. Failed writes retry on the next sync, and the D1 unlock trigger awards each score once.

Run `node tools/test-craftydd-achievements.cjs` with Node 24 from the repository root. Apply the matching achievement rules to the dashboard ledger before attaching the route. Keep direct achievement POSTs disabled for Craftydd. To roll back, remove only the exact sync route so the original `/craftydd-skills/*` handler serves sync again. Leave the game Worker, skill storage and earned achievement ledger untouched.
