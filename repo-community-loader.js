// Keep chat, voice and room scripts out of the signed-out page. The template
// retains versioned script URLs and their dependency order in both builds.
(() => {
  'use strict';
  const template = document.getElementById('repo-community-scripts');
  if (!template) return;
  const sources = Array.from(template.content.querySelectorAll('script[src]'), s => s.getAttribute('src'));
  let next = 0, loading = false, timer, retries = 0;
  window.repoCommunityPending = true;
  const signedIn = () => {
    const state = window.repoAccount?.state;
    return !!state?.user && !state.user.is_anonymous && !!state.character;
  };
  function load(src) {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('Could not load '+src)); };
      document.head.append(script);
    });
  }
  async function start() {
    if (loading || !signedIn() || !window.repoCommunityPending) return;
    clearTimeout(timer);
    loading = true;
    const hints = [];
    try {
      // Fetch in parallel, execute in order. Resume after a failed script
      // without registering earlier event listeners a second time.
      for (const src of sources.slice(next+1)) {
        const hint = document.createElement('link');
        hint.rel = 'preload'; hint.as = 'script'; hint.href = src;
        document.head.append(hint); hints.push(hint);
      }
      while (next < sources.length) {
        if (!signedIn()) return;
        await load(sources[next]);
        next++;
      }
      window.repoCommunityPending = false;
      template.remove();
      for (const event of events) removeEventListener(event,start);
      // Late subscribers need the current identity, including a sign-out
      // during the last request. This also resumes deferred deep links.
      dispatchEvent(new CustomEvent('repo-account-state',{detail:window.repoAccount.state}));
    } catch (error) {
      console.warn(error.message);
      timer = setTimeout(start, Math.min(30000, 1000 * 2 ** retries++));
    } finally {
      for (const hint of hints) hint.remove();
      loading = false;
    }
  }
  const events = ['repo-collection-ready','repo-account-state','online','pageshow'];
  for (const event of events) addEventListener(event,start);
  start();
})();
