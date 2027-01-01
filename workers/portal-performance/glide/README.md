# Glide account views

The Windows renderer, web launcher and standalone email links share the same form and motion. The launcher requests signup and recovery emails only while signed out. A separate same-origin page completes verification or password setup from an email link. It removes the fragment before enabling the form. No token is redeemed automatically.

## Build and check

Set RC_WEB_BUILD to a dedicated directory outside the checkout. Supply the trusted Current 0.1.58 Worker as previous-portal.mjs, its alternate login bundle as previous-alternate.js and the previous Pages documents for /account-access and /account-access/ as access-short.html and access.html. The builder checks their SHA-256 digests. Use Node 24 with Playwright. Set RC_CHROMIUM to the Chromium executable when using a non-default installation.

From this directory run

```sh
node build.cjs
node test-worker.cjs
node test-login.cjs
node test-portal.cjs
```

The output includes portal-candidate.mjs, alternate-login.js and candidate.json. The browser suites target real public static resources and use isolated API fixtures. To repeat the checks against deployed files, append --live to each test command.

## Delivery

Keep the portal's existing routes, resources, runtime and bindings. Publish the portal before switching alternate entries. Route https://repocompany.uk/account-access* to the same portal Worker. Only GET responses for the two known account documents are replaced. Other resources and redirects pass through. The player Worker changes only its guestLogin string. For a rollback, restore the player entry, remove the extra account route and restore the previous portal. Check both browser and Electron responses after any change.
