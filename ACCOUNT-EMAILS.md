# Open registration and verified email

Choose **Create account** in the launcher or visit `/account-access/`. Enter a username and email. The signup API sends a single-use link valid for one hour. Opening the link and submitting a password of 12–128 characters verifies the address and creates a new account. No human approval is needed. Visitors can retry with **Send again**. Signup does not change passwords or contacts on existing accounts.

The Pages Function creates the private username alias through Supabase's server-only admin API after verifying the link. Keep direct client and anonymous signups disabled in Supabase. The existing `handle_new_user` trigger creates the character. Sign in normally with the username and password to play. Game-specific playtest restrictions still apply.

Ship the account-access page and its scripts together with `functions/api/accounts/[[path]].js` and `lib/accounts.mjs`. No D1 schema change is required. Older `?mode=request` links and POSTs to `/api/accounts/request` enter the same signup flow. The review and list endpoints have been removed. Historical requests are retained for compatibility with unexpired invitation links. Pending applicants may sign up directly. Nobody in the old queue is automatically contacted or enrolled.

Account emails are private verified contact records in D1, deliberately separate from the legacy internal username login aliases. This preserves username sign-in for the installed app and all games. Existing users receive an email prompt on sign-in and can use Account Settings later. Changing a contact email requires the current password and a single-use verification link. The old verified contact remains usable until the new address is confirmed. Password recovery sends a native Supabase recovery token only to the verified contact; completed resets revoke refresh sessions and require a normal sign-in. Already-issued access tokens follow Supabase's expiry.

`RESEND_API_KEY` is a production-only Pages secret with Sending access restricted to `accounts.repocompany.uk`. `ACCOUNT_ADMIN_KEY` may hold the Supabase server secret; the existing `WIBS_STORAGE_KEY` server secret is the current fallback. Neither is sent to clients. The sender is Repo Company <Wibs@accounts.repocompany.uk>. Mail uses the Resend API directly, so Supabase custom SMTP is not required. Link secrets are in URL fragments, removed from browser history by the landing page, hashed in D1 and consumed by a POST after an explicit action. No secrets belong in logs or screenshots.

The shared email allowance stops at 80 sends in any rolling 24 hours and 2,500 in 32 days. Failed or uncertain sends retain reservations. Resend's Free plan separately enforces its limits; paid overages are not enabled. Signup accepts up to three submissions per IP per day, two per address per hour and 50 per day across the site. Mail limits also apply to delivery retries. Provider failures do not lock existing players out. Delayed signup attempts hold the same username and address for up to one minute while the provider creates the account. In the event of an interruption after creation, sign in and verify the contact in Settings.

Schema: `dashboard-accounts-schema.sql`. Tests: `tools/test-accounts.cjs`, `tools/test-phone-app.cjs`, `tools/test-phone-install.cjs`.

# Phone app

Open `/app/` in Safari and choose Share → Add to Home Screen (Open as Web App if offered). Android supports Install app or Add to Home Screen. The entry reuses the live Wibs, Wibsworth, Reparty and account components, with phone sizing and safe areas. It omits collection/game-runner scripts and routes game artwork to achievements. The desktop collection remains available from the normal site.

The service worker caches only a public offline page and brand icon. Chats, account data, sessions and AI answers are never cached by it. Calls require the app open and an internet connection. This is a Home Screen web app, without native background-call or App Store distribution claims. Browser tests emulate phone dimensions; physical iPhone calling still needs device verification.
