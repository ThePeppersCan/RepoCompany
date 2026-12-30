// Keep unrelated API routes, legacy inbox clients and history pages on Pages.
// Reuse both authentication and response headers from the canonical handlers.
import {onRequest as middleware} from '../../functions/api/_middleware.js';
import {onRequest as dashboard} from '../../functions/api/dashboard/[[path]].js';
import {onRequest as social} from '../../functions/api/social/[[path]].js';

export async function fastAPI(request, env) {
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== 'https://repocompany.uk') return;
  if (url.pathname === '/api/dashboard/identity') {
    return middleware({next: () => dashboard({request, env, params: {path: ['identity']}})});
  }
  if (url.pathname === '/api/social/inbox' &&
      url.searchParams.get('community') === '1' && !url.searchParams.has('before')) {
    return middleware({next: () => social({request, env, params: {path: ['inbox']}})});
  }
}
