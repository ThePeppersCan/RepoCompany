# Reparty performance overlay

The embedded player at /reparty/ has newer guest access, VDO.Ninja and queue code than this release branch. Build the overlay against the verified deployed version so those features stay in place. The script reads public static assets only. It makes no API calls and performs no deployment.

## Reproduce

From the repository root with Node and Playwright installed, use a fresh scratch path outside the repository.

```powershell
node reparty/tools/build-low-power.cjs ../reparty-test --capture
node tools/test-reparty-low-power.cjs ../reparty-test
node tools/test-reparty-low-power.cjs ../reparty-test --plain
```

Omit `--capture` to rebuild offline from the saved `live/` folder. The builder checks the exact SHA-256 of the HTML and all three changed sources before generating any output. Review any new live release and rebase the transform before updating these pins. Tests use Edge on Windows by default, or set `CHROME_BIN` to a Chromium executable. They mock accounts, networking and media providers. They never enter a real room.

The comparison loads a local copy of the deployed UI and then the patched UI in fresh pages. Four mock participants have decorated frames by default. The `--plain` run tests the same room without frames. Each test lets the page settle, then collects Chromium's renderer main thread CPU time, task time, style recalculations, avatar canvas clears and DOM mutations for five seconds. Change `REPARTY_SAMPLE_MS` to lengthen the sample. Monitor refresh rate, CPU load and GPU acceleration can affect results. The numbers describe UI overhead, excluding video decoding, network latency, real streams, other renderer processes and the rest of the machine.

## Changes and checks

- The room keeps static frame art on the small avatars. It avoids continuous particle overlays, redundant portrait rebuilds on profile refresh, and perpetual sparkle repaints on watch progress bars. Level-up celebrations still work. The track meter and Suno decorations animate briefly when playback starts.
- Unchanged snapshots leave the controls alone. A timestamp alone cannot trigger another toolbar update. The playback position and real state changes continue to reach the parent. Leaving a room shuts down the three room-specific timers.
- Hidden or covered UI skips timeline rendering. The playback correction loop, room subscription, snapshots, watch clock rules, messages and Suno queue advancement continue on their existing schedules.
- The test verifies that the queue, control state, chat, room settings, visibility changes, hidden playback, mock Suno advancement, VDO iframe, mute, pause, resume and leave still work. Real multi-user sessions, protected media, provider decoding and packaged launcher playback require a staging check.

## Release scope

The four files under `optimized/reparty/` are a small overlay for the existing /reparty/ deployment. Preserve the existing origin, headers and all unchanged assets at their current URLs. Serve the three new, content-named files alongside the existing files before switching only the embedded /reparty/ entry HTML. Keep its no-store policy, guest and room query strings, and current routing. The capitalized /Reparty portal belongs to a separate layer. Keep the original HTML for rollback. To revert, restore that HTML and keep both generations of referenced assets available for existing sessions.

A full site release from this branch would roll back newer features. Do not replace the deployed player with the legacy reparty/ tree here. Once the deployed source is reconciled with this repository, port these changes into that source and retire this transform.
