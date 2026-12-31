// A single route alongside the existing portal and Pages deployments.
import {onRequest as middleware} from '../../functions/api/_middleware.js';
import {onRequest as dashboard} from '../../functions/api/dashboard/[[path]].js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== 'https://repocompany.uk' || url.pathname !== '/api/dashboard/friend-card') {
      return new Response(null, {status: 404, headers: {'Cache-Control': 'no-store'}});
    }
    const response = await middleware({
      next: () => dashboard({request, env, params: {path: ['friend-card']}})
    });
    // An anonymous 401 alone cannot distinguish this route from the old Pages fallback.
    response.headers.set('X-Repo-Friend-Card', '1');
    return response;
  }
};
