'use strict';
const { EventEmitter } = require('node:events');

class Account extends EventEmitter {
  constructor({ config, getSession, fetchImpl }) {
    super(); this.config = config; this.getSession = getSession; this.fetch = fetchImpl;
    this.state = { status: 'checking', username: '', displayName: '', error: '' };
    this.identity = null; this.token = null; this.pending = null;
  }
  snapshot() { return { ...this.state }; }
  // The signed-out shell can request an email only. Verification and password
  // selection happen on the website, outside the launcher's session.
  async requestAccess(value) {
    const { mode, body } = value || {};
    const signup = mode === 'signup';
    const fields = signup ? ['username', 'email', 'website'] : ['email'];
    const invalid = { ok: false, error: 'Check your details and try again.' };
    if (this.state.status !== 'signed-out' || (!signup && mode !== 'recover') ||
        !body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => !fields.includes(key))) return invalid;
    if (this.requestingEmail) return { ok: false, error: 'An email request is already in progress.' };
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))
      return { ok: false, error: 'Enter a valid email address.' };
    const payload = { email };
    if (signup) {
      const { username, website = '' } = body;
      if (typeof username !== 'string' || !/^[a-zA-Z0-9_-]{3,16}$/.test(username.trim()) ||
          typeof website !== 'string' || website.length > 254) return invalid;
      payload.username = username.trim();
      payload.website = website;
    }
    const unavailable = { ok: false, error: 'Unable to send the email. Please try again later.' };
    this.requestingEmail = true;
    try {
      const response = await this.fetch(this.config.portalOrigin + '/api/accounts/' + mode, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: this.config.portalOrigin },
        credentials: 'omit', redirect: 'error', cache: 'no-store',
        body: JSON.stringify(payload), signal: AbortSignal.timeout(15000)
      });
      if (response.status === 429) return { ok: false, error: 'Please wait before trying again.' };
      if (response.status === 400) return invalid;
      if (!response.ok || (await response.json())?.ok !== true) return unavailable;
      // Never relay server-supplied fields, errors or account details to IPC.
      return { ok: true, message: signup ? 'Check your inbox for a link to finish creating your account.'
        : 'If the details match an eligible account, an email will arrive shortly.' };
    } catch { return unavailable; }
    finally { this.requestingEmail = false; }
  }
  set(state, identity = null, token = null) {
    this.identity = identity; this.token = token; this.state = state; this.emit('change', this.snapshot());
  }
  async refresh() {
    if (this.pending) return this.pending;
    this.pending = this._refresh().finally(() => { this.pending = null; });
    return this.pending;
  }
  async refreshAfterSignIn() {
    if (this.pending) await this.pending;
    return this.refresh();
  }
  // Portal state changes include social updates and reward notifications. Only
  // the local session matters here. Timers and protected actions always refresh.
  async refreshIfSessionChanged() {
    if (this.pending) await this.pending;
    if (this.state.status === 'online') {
      try {
        const session = await this.getSession();
        if (session?.user?.id === this.identity && session.access_token === this.token) return;
      } catch { /* Let the normal verifier handle an unavailable portal. */ }
    }
    await this.refresh();
  }
  async _refresh() {
    const controller = new AbortController();
    try {
      const session = await this.getSession();
      if (!session?.access_token) {
        this.set({ status: 'signed-out', username: '', displayName: '', error: '' }); return this.snapshot();
      }
      if (typeof session.access_token !== 'string' || session.access_token.length > 16384) throw new Error('Invalid account session.');
      // Both services authenticate the same token independently. Never publish
      // either result before verifying the identity, profile and latest session.
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
      const readProfile = path => this.fetch(this.config.portalOrigin + '/api/dashboard/' + path, {
        headers: { Authorization: 'Bearer ' + session.access_token }, signal
      });
      // Older Pages releases return 404 for unrecognized dashboard routes.
      // Do not retry a rejected session or an account conflict on another route.
      const profileRequest = readProfile('identity')
        .then(response => response.status === 404 && !signal.aborted ? readProfile('state') : response)
        .then(response => response.ok ? response.json() : null).catch(() => null);
      const response = await this.fetch(this.config.authOrigin + '/auth/v1/user', {
        headers: { apikey: this.config.authKey, Authorization: 'Bearer ' + session.access_token },
        signal
      });
      if (response.status === 401 || response.status === 403) {
        this.set({ status: 'signed-out', username: '', displayName: '', error: 'Sign in again to connect your account.' }); return this.snapshot();
      }
      if (!response.ok) throw new Error('Your account service is temporarily unavailable.');
      const user = await response.json();
      if (!user?.id || user.id !== session.user?.id) throw new Error('Your account could not be verified.');
      const profile = await profileRequest;
      if (!profile) throw new Error('Your profile could not be loaded. Please retry.');
      if (typeof profile.username !== 'string' || !/^[a-zA-Z0-9_-]{3,16}$/.test(profile.username)) throw new Error('Your player profile is unavailable.');
      const latest = await this.getSession();
      if (latest?.user?.id !== user.id || latest.access_token !== session.access_token) throw new Error('Your account changed while connecting.');
      // Account tokens stay in the main process and the existing website auth store.
      this.set({ status: 'online', username: profile.username, displayName: profile.profile?.display_name || profile.username, error: '' }, user.id, session.access_token);
    } catch (error) {
      this.set({ ...this.state, status: 'offline', error: error.message === 'Portal unavailable' ? 'Connect to Repo Company to sign in.' : 'Your account connection is unavailable. Reconnect to play.' });
    } finally { controller.abort(); }
    return this.snapshot();
  }
  async requireOnline(gameOrigin) {
    await this.refresh();
    if (this.state.status !== 'online' || !this.identity || !this.token) throw new Error(this.state.error || 'Sign in to Repo Company before playing.');
    if (gameOrigin) {
      const response = await this.fetch(gameOrigin + '/api/leaderboards/account', {
        headers: { Authorization: 'Bearer ' + this.token }, signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('Morogue could not connect to your account. Please retry.');
      const player = await response.json();
      if (player.id !== this.identity) throw new Error('Your game account has changed. Sign in again.');
    }
    return this.identity;
  }
}
module.exports = { Account };
