# Current browser launcher

The public launcher uses the Windows renderer's sign-in form, logo, Current motion, Silk artwork and typography. The browser also offers guest access, password recovery, installation links and public navigation. The regular browser portal uses the packaged Royal presentation with the existing web account and game services. Library opens each public game page. Tools that need a native installation offer the app download. The phone companion at /app/ keeps its Wibs-first navigation.

The build uses the reviewed public portal version from immediately before this release. It retains prior hashed assets, passes unrecognized upstream HTML through unchanged and preserves the native desktop integration. The exact Cloudflare route for the home page excludes query strings. The fallback login script handles alternate entries and sends simple room, version and install links through their canonical pages. Other queries retain their original route and use the shared login.

## Rebuild and test

Use Node 24, Playwright with Chromium and sharp 0.35.6. Set RC_WEB_BUILD to a dedicated directory outside the repository with the reviewed previous-portal.mjs and previous-login.js. Both inputs are checked against the release digests before use. Use trusted Worker code only. Set RC_CHROMIUM if Chromium is installed outside Playwright's default location.

From this directory run

```sh
node build.cjs
node test-worker.cjs
node test-login.cjs
node test-portal.cjs
```

The browser tests use real public static resources and isolated fixture accounts. They intercept account and community APIs and prevent real registration and messages. The --live flag checks deployed front-end files with the same fixtures. The Worker test with --live compares the portal HTML, desktop integration and each published asset byte for byte.

## Delivery

The builder creates portal-candidate.mjs, alternate-login.js and a local test manifest. It never publishes them. The portal Worker retains HOME, SHELF, DASHBOARD_DB, the previous assets, the existing runtime and all 28 routes. The separate player Worker receives only the replacement guestLogin string, preserving its secret binding, player code and four routes. Deploy the portal before the alternate script. For a rollback restore the alternate entry first so it cannot reference missing portal media.

For a later release, start from the active Worker versions, preserve additions since this snapshot and recheck the anchor strings in both builders. The older Pages checkout alone lacks active site changes and rebuilding it as a release would omit the portal overlay.
