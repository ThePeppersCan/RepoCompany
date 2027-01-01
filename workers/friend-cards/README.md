# Friends card sync

The Windows launcher reads and saves the card colour and animation through `https://repocompany.uk/api/dashboard/friend-card`. This Worker owns that exact route only. It uses the dashboard's authentication, ownership checks, rate limits and response headers. The existing portal handles identity and inbox requests.

An ordinary GET returns only the viewer and accepted friends. An authenticated read-only POST with `{"lookup":"username"}` returns at most that one card under the same visibility rules as the player profile. A missing card, an inaccessible private profile and a block in either direction all return an empty list. The lookup uses the existing exact path because [Cloudflare route matching](https://developers.cloudflare.com/workers/configuration/routing/routes/#matching-behavior) includes the query string.

## Local verification

Run from the repository root with Node 24 and the root lockfile dependencies. The tests use fixture accounts and in-memory SQLite.

```powershell
$stage = Join-Path $PWD '../friend-card-check'
node tools/test-fast-api.cjs
node tools/test-friend-cards.cjs
.\node_modules\.bin\wrangler.cmd deploy --dry-run --config workers/friend-cards/wrangler.json --outdir "$stage"
node tools/test-friend-cards.cjs --worker "$stage/worker.js"
```

## Production rollout

1. Check the zone's existing routes and confirm that this exact endpoint is available. The production binding in `wrangler.json` must match the production `DASHBOARD_DB` in the repository's `wrangler.toml`.
2. Apply `dashboard-friend-cards.sql` to `repo-dashboard-staging` first. Verify the new table, then apply the same additive migration to `repo-dashboard-production` before routing requests. Reapplying the migration preserves existing cards.
3. Deploy only `workers/friend-cards/wrangler.json` with Wrangler. Keep the portal, Pages and other routes unchanged. An anonymous GET should return HTTP 401, `Cache-Control: no-store` and `X-Repo-Friend-Card: 1`. The old Pages fallback also returned 401, so check the header.
4. Using test accounts, save a card, reload it on another device and verify that an accepted friend can see it. Confirm an unrelated account sees the card only on the exact public profile lookup. Make the profile private and verify only accepted friends and the owner see it. A block overrides a friendship.

For rollback, remove only this Worker's exact route to restore the prior Pages fallback. Leave the additive table and saved preferences intact. The launcher retains unsynced edits locally until the user saves again.
