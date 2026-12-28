# Collection performance build

This build starts from the reviewed 0.1.41 portal Worker. The public portal and the player under /reparty/ include changes absent from this Git snapshot. Keep the existing Pages site, HOME service and authentication routes. A full upload from this checkout could undo newer guest, room and COMP-RUN behavior.

## Build and test

Run from the repository root in a clean checkout with Node 24, locked npm dependencies and Edge. The paths below assume the supplied performance package is unpacked as a sibling named performance. The pinned Worker, cached public files and original case art are inputs. Keep the case art available in the checkout.

```powershell
npm ci
node workers/portal-performance/build.cjs ../performance/inputs/base.mjs ../performance/inputs/live ../portal-preview
node tools/test-portal-worker.cjs ../performance/inputs/base.mjs ../portal-preview
node reparty/tools/build-low-power.cjs ../performance/inputs/reparty-test
$env:PORTAL_REPARTY = (Resolve-Path ../performance/inputs/reparty-test).Path
$env:PORTAL_REPORT = "$PWD/../portal-report.json"
node tools/test-portal-performance.cjs ../performance/inputs/base.mjs ../portal-preview/site.mjs ../performance/inputs/live 5 3
.\node_modules\.bin\wrangler.cmd deploy --dry-run --config ../portal-preview/wrangler.json
```

See reparty/tools/LOW-POWER.md for the player tests. The portal benchmark alternates fresh local pages. It uses test identities, a local backend and simulated media. The launch metric stops at frame creation. UI CPU time covers one renderer thread and excludes video decoding, most compositor work, the operating system and game startup.

For a separate Windows run, leave PORTAL_REPARTY set and use the following commands. Each pass launches a fresh headless Edge process tree and samples the collection, then the full portal with the four-person room open. CPU time sums stable browser processes, including CPU work in the GPU process. Windows private bytes are committed memory. These metrics do not measure physical RAM, hardware GPU utilization or the rest of the PC.

```powershell
$env:PORTAL_PROCESS_REPORT = "$PWD/../process.json"
node tools/test-portal-performance.cjs ../performance/inputs/base.mjs ../portal-preview/site.mjs ../performance/inputs/live 5 3
Remove-Item Env:\PORTAL_PROCESS_REPORT
```

## Release checks

- Compare the running Worker, routes and frontend files with the captured inputs. Rebase any intervening changes before shipping. The builder rejects unexpected input versions.
- The generated wrangler.json contains production routes. Use a separate staging configuration and test bindings. The generated Worker uses HOME and SHELF. Retain the full shelf directory and existing immutable asset URLs.
- Check sign-in, guest navigation, opening a case, game load and exit, a shared room with actual media, voice, hidden playback and recovery. Compare whole process CPU, working set and GPU with identical media and window states.
- Roll back by restoring the previous Worker version and previous player HTML. Retain both generations of hashed files for cached pages.

## Studio collection and Reparty

Build from the reviewed 0.1.42 portal and player directories. Supply the Studio refresh, scenic gallery, first native-quality and ambient releases as the final four inputs to retain existing files for open tabs. The Windows launcher uses the same hosted collection and embedded player.

```powershell
node workers/portal-performance/studio-build.cjs ../portal-optimized ../reparty-publish ../studio-rollout ../clean-release ../studio-refresh ../scenic ../quality-release ../ambient-release
node tools/test-reparty-viewer-controls.cjs ../clean-release ../studio-refresh/live
node tools/test-reparty-sync.cjs ../clean-release ../studio-refresh/live
node tools/test-playtime.cjs
node tools/test-game-playtime.cjs
```

For a player-only update, confirm the portal hash is unchanged and deploy only the player. If both changed, deploy the player first. Run the first check before deploying the portal and the second after both are current. These commands compare the public responses with the output manifest and bundled assets.

```powershell
node tools/verify-studio.cjs ../clean-release player
node tools/verify-studio.cjs ../clean-release
```

Check Home in normal view, theatre and after leaving the room. Also check the Profile control in browsers and the native title bar. Use the baseline player fixture under `../clean-release/live` and run `node tools/test-reparty-low-power.cjs ../clean-release` to test four watch levels, XP arc alignment, fullscreen, hidden controls, background listening and return to the collection.

Reparty provides the shared transport, with the native YouTube controls disabled during ordinary playback. Moving the mouse to the top or bottom edge restores the controls during playback. CC and V toggle subtitles for this viewer. Press Q or select the resolution badge to temporarily switch to the provider's settings. Choose a resolution using the gear, then press Done. This switches the controls parameter by recreating the local embed at the room position. It can briefly buffer. Ordinary playlist transitions reuse the same embed.

The clock tests cover malformed timestamps, a stalled viewer, early Play after cueing, stale end events, explicit rewinds and recovery. An automatic catch-up can only seek forward. If the player reports a decoding error, Retry video reconnects locally. Check that a zero position or pause from a failed embed cannot affect other viewers.

The embedded player maintains the quality preference in the viewer's browser profile. Recording every resolution event would overwrite that preference on slower connections and low-resolution videos. The optional checks below use a muted live YouTube embed in an isolated local room. They compare decoded dimensions with the badge across HD, SD and 4K clips. YouTube may adapt the resolution based on viewing conditions.

```powershell
node tools/test-reparty-quality-memory.cjs ../clean-release 1080
node tools/test-reparty-quality-memory.cjs ../clean-release 360
```

Craftydd screenshots are listed in `scenes/gallery.json`. Each scene uses a full game capture and an 800-pixel WebP preview. The builder derives immutable URLs for both. The gallery keeps the preview visible until the large image decodes. Test all three shots in the launcher and browser, including fast arrow-key navigation and closing with Escape.

The portal now also serves the exact phone companion entry at `/app/`. The frame shop and inventory UI have been retired without changing ownership records. The playtime connection under `/rc041-craftydd-*` uses the existing production dashboard D1 database. It calls the authenticated play handler for Craftydd only. No database migration is needed. Verify the portal and its tracker files before switching the Craftydd game. The game build under `workers/craftydd-launch` uses the original Kites Worker and preserves the base payload, media and multiplayer code.
