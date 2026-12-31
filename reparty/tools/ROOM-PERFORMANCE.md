# Reparty room performance

The hosted Studio room is newer than the legacy player in this tree. This
build starts from the reviewed Worker version `96af37aa-e6de-4909-a667-21dc8444871a`.
It validates the whole source, appends two immutable scripts, and updates
only their two references in the entry document. Previously loaded tabs
can still request every file from the earlier version.

## Reproduce and test

Use Node 24, Playwright and Edge. Place the original Worker module in a
scratch directory as `active.mjs`. Use a copy of the matching static room
fixture in the scratch directory's `live` folder, including the shared
avatar and workspace scripts. The builder writes the active entry and
immutable assets into that copy, then writes the candidate into `optimized`.

~~~powershell
node reparty/tools/build-room-performance.cjs ../room-test/active.mjs ../room-test
node tools/test-reparty-low-power.cjs ../room-test --studio-pair
node tools/test-reparty-snapshots.cjs ../room-test
~~~

The tests use local synthetic users, messages, playback and provider
frames. The first waits for both players to finish the same entrance
animation before measuring idle renderer work. The second compares
11 room states across a 600-track queue, 20 incoming messages, five
track changes, shuffle, participant changes, a metadata revision,
volume and leaving. It checks row creation counts and ETag handling.

## Cache lifetime

Snapshots own their playlist arrays. A validated playlist ETag can reuse
the same array. A new array always gets a new track index and full content
comparison. Continue to replace arrays when editing playlists. The row
metadata and track index use weak keys. Closing a room clears the lists
and releases the Studio queue token. The existing player clocks, queue
advance, receipt of snapshots and provider integrations are unchanged.

## Publication

Only the dedicated `reparty-vdo-player` module changes. Retain its
existing routes, compatibility date and secret bindings. Verify the
staged digest against `build.json` before sending traffic. Check the
embedded and guest entries, historical assets, search access and actual
launcher navigation after deployment. If another release has shipped,
rebase the pinned build against that source before publishing.
