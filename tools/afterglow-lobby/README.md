# Afterglow room picker

This incremental build starts with the published Afterglow 02 Studio Worker. The launcher and web views share its room document. The transform verifies the source digest, keeps the login and the 52 previous asset URLs intact, and updates only the Rooms markup and active app and style assets.

Use private directories outside the repository for Worker modules and outputs. From the repository root, run

```sh
node tools/afterglow-lobby/build.cjs <previous-worker.mjs> <private-build-dir>
node tools/afterglow-lobby/test.cjs <private-build-dir> <studio-public-root>
```

The test needs Playwright, Chromium and a local copy of the public Studio support files. Use `CHROMIUM_EXECUTABLE_PATH` to specify a local browser. The offline fixture intercepts all requests, supplies synthetic rooms and guest accounts, and simulates playback and clipboard operations. The suite writes screenshots and a report under the private build directory.

The room service still leaves the old room before attempting a switch. If the requested room is unavailable, the picker makes the previous room selectable again. Only the UI deduplicates the active room. The directory data sent to the host and the server pagination offsets are unchanged.
