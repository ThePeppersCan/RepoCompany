# Repo Company Royal for Windows x64

## Achievements in 0.1.56

Craftydd has 32 achievements worth 1,000 RepoScore. The game sends skill progress on its usual authenticated sync. Verify the new ledger rules and the achievement catalogue before enabling the sync route. Run `node tools/test-achievements.cjs`, `node tools/test-craftydd-achievements.cjs` and `node tools/test-achievement-runtime.cjs`. Check both the Achievements page and the Craftydd game shortcut. COMP-RUN retains all 31 achievement IDs and scores.

## Profile and appearance in 0.1.55

Run `node tools/test-friend-editor.cjs`, `node tools/test-profile-ribbon.cjs`, `node tools/test-friend-cards.cjs` and `node tools/test-accounts.cjs` from the repository root. The browser checks use simulated accounts.

- Open Edit profile from your own profile and from Account. Both routes lead to the same Settings panel. The camera shortcut scrolls to the picture choices.
- Save a colour and flow, edit the profile, then select a different launcher theme. Reopen the profile and verify the card appearance. Check the transition to a friend's profile, a public player outside the list, a private player and back to the launcher. Repeat with reduced motion.
- The existing Friends card Worker needs the updated single-player lookup for public profiles. The account service and signup page must ship together as described in `../ACCOUNT-EMAILS.md`. Preserve changes already on the live site when preparing those endpoints.

## Update channel

Version 0.1.56 targets stable sequence 56. The release uses the existing launcher identity, account directory and signed update channel. The Windows executable is not Authenticode signed. The app verifies a separate signed manifest that pins the installer bytes and source commit.

**Keep the installer private until the matching feed is available.** Starting a packaged 0.1.56 client against the 0.1.55 feed will leave the update gate locked. Use isolated development profiles for pre-release checks.

## What to check

- Open a player from Friends, search or the sidebar. Check presence, public RepoScore, mutual friends and both playtime columns. Confirm the Friends dropdown opens the removal and blocking confirmations. Try a private player, a failed request, rapid player changes and reduced motion. Use Back to return from a mutual friend and then to the original list.

- The green leaf in either hotbar and the Sprout tile in Toolshed request activation of the registered Windows app. When unavailable, the launcher opens its bundled Sprout homepage. The animation starts at the selected leaf. The house in the native window bar returns to Collection with a 360 ms fade. The covered ribbon pauses until the return. Escape or the close button returns to the previous screen. Both Sprout downloads stay disabled.
- The shared ribbon eases into the space between the Achievements title and the totals. Selecting badges leaves the grid clear. Interruptible page transitions take 960 ms. Reduced motion applies to the ribbon and the Sprout preview.
- Settings opens on Account. Expand Windows launcher under the account card for native controls. Profile & appearance includes the Friends card editor. An unsaved edit survives a delayed load. Retry a failed save with the backend available.
- Craftydd keeps its playtest access checks. Hovering reveals the scene with the original wordmark and no extra caption.
- During a game, the covered launcher suspends decorative drawing and skips external game discovery. Room playback, call controls, notification delivery and managed game tracking continue. On return, verify the current room, volume, unread badge and account animation.
- Toolshed shows Pigeon 1.1.0, RIV 0.9.0 and the existing Sprout entry. Pigeon and RIV each open a native Windows save dialog. The launcher verifies the file size and SHA-256 before saving to a new filename and never starts either installer. Check both download statuses after changing tabs, cancelling, retrying and choosing an existing file. Release details come from the bundled catalogue. The automatic updates preference is saved for future installations.

## Build and verify

Use Node 24 on Windows. The source commit includes the validated Royal assets, so the standard packaging command does not require an online build or a portal snapshot beyond normal dependency downloads. Run these commands in desktop.

~~~powershell
npm ci
node node_modules/electron/install.js
npm test
npm run verify:royal
npm run package
~~~

The preflight checks every manifest path, digest, asset URL and injected tag. Release verification compares the runtime files extracted from NSIS with the exact Git commit. Packaging does not publish.

To change the UI, regenerate before committing with the reviewed 0.1.48 portal snapshot.

~~~powershell
npm run build:royal -- "C:\path\to\portal-048\site.mjs" --prepare-only
npm run verify:royal
~~~

This rebuild verifies both desktop entry points and preserves the phone companion. Royal loads after the live portal responds successfully with the reviewed menu, views, community, collection, workspaces, identity and shell references. When upstream changes these references, update workers/portal-performance/royal-index.cjs and verify the current portal again. An unknown portal passes through unchanged.

With the root Playwright dependency available, run the following isolated checks from desktop. The last command requires the complete Morogue fixture, including its base payload.

~~~powershell
node tests/shell-state-desktop.cjs
node tests/sprout-desktop.cjs
node tests/required-update-desktop.cjs
node tests/desktop-smoke.cjs --release "C:\path\to\qa\morogue"
~~~

From the repository root, run the catalogue checks with node tools/test-account-mosaic.cjs. Run node workers/portal-performance/sprout-page.cjs Sprout.html to preview the standalone Sprout page without launcher controls.

## Release order

1. The Friends Worker and its migration shipped with 0.1.50. Confirm its existing endpoint. Test with two accepted friends, an unrelated account and a block before promotion.
2. Confirm the current stable version, sequence, immutable URLs, public download route and portal references. If another update has shipped, build a new version and sign a new sequence.
3. Publish the exact reviewed source commit on the release branch. Use desktop/tools/publish-launcher-release.cjs with the staged installer and signed manifest. Check the public asset bytes before promoting the feed.
4. Promote the signed release through the existing launcher feed Worker. Preserve historic manifests, add the versioned route and verify the stable feed and Windows download redirect. Do not deploy the whole dashboard from this branch.
5. On an isolated Windows account, verify the 0.1.55 update, restart, login, game access and Home navigation. A client that has accepted sequence 56 requires a newer signed corrective release for rollback.
