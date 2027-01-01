# Reparty room · Afterglow 02

The launcher, site and Sprout open the shared Studio player. This is the second, incremental player build after `../build-afterglow-room.cjs`. It only changes the room entry, its assets and handling of the two immutable WebP layers. The builder expects a reviewed copy of the prior Worker including the live guest login. It refuses other revisions.

Keep Worker inputs and outputs outside the repository. Run with Node and the project's Playwright dependency.

```sh
node tools/afterglow-room/build.cjs <previous-worker.mjs> <private-build-dir>
node tools/afterglow-room/test.cjs <private-build-dir> <studio-public-root>
```

For the offline test, supply the matching public site files including `reparty/workspace.js`, `reparty/core.mjs`, player support modules and root styles. Playwright uses local Chromium or `CHROMIUM_EXECUTABLE_PATH`. Only simulated users and playback operate on the queue. The test exercises member and guest actions, selection by ID, retries, keyboard removal, the existing options menu and the final empty state.

Verify the generated manifest, test all three entry paths, and compare the original login and immutable assets before routing traffic. Keep the previous version available for rollback. A new upstream Worker version requires reviewing and rebasing the transform.
