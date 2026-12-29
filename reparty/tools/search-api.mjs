// This module is included in the room Worker only. Keep credentials out of
// browser assets, request URLs, cache entries and client-visible errors.
const ytResults = new Map();
const ytAccounts = new Map();
const ytVideoId = /^[a-zA-Z0-9_-]{11}$/;
const ytLink = /(?:[a-z][a-z0-9+.-]*:\/\/|(?:https?|mailto|javascript|data):|(?:^|[\s(<])(?:\/\/|www\.|(?:[\p{L}\d-]+\.)+\p{L}{2,}(?=[:/?#\s)>]|$)))/iu;

function ytReply(body, status = 200, extra = {}) {
  return Response.json(body, {status, headers:{
    'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', ...extra
  }});
}

// Per-isolate limits are a first line of defence. Store only completed public
// results, never a request's in-flight fetch or its authentication context.
function ytRemember(map, key, entry, limit) {
  if (map.size >= limit) map.delete(map.keys().next().value);
  map.set(key, entry);
}

function ytRetryAfter(account, now) {
  const requests = (ytAccounts.get(account) || []).filter(t => t > now - 60000);
  if (requests.length >= 6) return Math.ceil((requests[0] + 60000 - now) / 1000);
  requests.push(now);
  ytAccounts.delete(account);
  ytRemember(ytAccounts, account, requests, 1024);
  return 0;
}

const ytEntities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', ndash:'–', mdash:'—',
  lsquo:'‘', rsquo:'’', ldquo:'“', rdquo:'”', hellip:'…'};

// Decode once into plain text. Clients assign these strings with textContent.
function ytText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name) => {
    const lower = name.toLowerCase();
    if (lower[0] !== '#') return Object.hasOwn(ytEntities, lower) ? ytEntities[lower] : entity;
    const code = lower[1] === 'x' ? parseInt(lower.slice(2), 16) : Number(lower.slice(1));
    return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
      ? String.fromCodePoint(code) : '\ufffd';
  }).replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim();
}

function ytDuration(value) {
  if (typeof value !== 'string') return null;
  const parts = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value);
  if (!parts || value.endsWith('T')) return null;
  const [, days=0, hours=0, minutes=0, seconds=0] = parts;
  const total = days * 86400 + hours * 3600 + minutes * 60 + Number(seconds);
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

// Workers only supports manual or follow. Leave redirects as non-OK
// responses so neither credential is ever forwarded to a new location.
function ytFetch(resource, params, key, timeout) {
  const url = new URL('https://youtube.googleapis.com/youtube/v3/' + resource);
  url.search = new URLSearchParams(params).toString();
  return fetch(url, {headers:{'X-Goog-Api-Key':key}, redirect:'manual', signal:AbortSignal.timeout(timeout)});
}

async function ytItems(rows, key) {
  const items = new Map(), ids = [];
  for (const row of rows) {
    const id = row?.id?.videoId, snippet = row?.snippet;
    if (typeof id !== 'string' || !ytVideoId.test(id) || items.has(id)) continue;
    const title = ytText(snippet?.title);
    if (!title) continue;
    items.set(id, {id, title, channel:ytText(snippet.channelTitle),
      thumbnail:'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', duration:null});
    if (!['upcoming','live'].includes(snippet.liveBroadcastContent)) ids.push(id);
    if (items.size === 15) break;
  }
  if (ids.length) {
    // One optional batch. Live streams and unavailable durations stay null.
    try {
      const response = await ytFetch('videos', {part:'contentDetails', id:ids.join(',')}, key, 2500);
      if (response.ok) {
        const data = await response.json();
        for (const row of data.items) {
          if (ids.includes(row?.id)) items.get(row.id).duration = ytDuration(row.contentDetails?.duration);
        }
      }
    } catch { /* A metadata failure should not discard useful search results. */ }
  }
  return [...items.values()];
}

export async function searchYouTube(request, env, config) {
  const url = new URL(request.url);
  if (url.pathname !== '/reparty/search') return ytReply({error:'Not found.'}, 404);
  if (request.method !== 'GET') return ytReply({error:'Use GET.'}, 405, {Allow:'GET'});
  const origin = request.headers.get('Origin'), site = request.headers.get('Sec-Fetch-Site');
  if ((origin !== null && origin !== url.origin) || (site && !['same-origin','none'].includes(site))) {
    return ytReply({error:'Open search in Reparty.'}, 403);
  }
  const bearer = request.headers.get('Authorization')?.match(/^Bearer ([^\s,]{1,8192})$/i);
  if (!bearer) return ytReply({error:'Sign in or continue as a guest.'}, 401);

  let account;
  try {
    const auth = await fetch(new URL('/auth/v1/user', config.url), {
      headers:{apikey:config.key, Authorization:'Bearer ' + bearer[1]},
      signal:AbortSignal.timeout(5000), redirect:'manual'
    });
    if (auth.status === 429 || auth.status >= 500) return ytReply({error:'Unable to verify your session right now.'}, 503);
    if (auth.ok) account = (await auth.json())?.id;
  } catch {
    return ytReply({error:'Unable to verify your session right now.'}, 503);
  }
  // Supabase also assigns verified anonymous sessions their own UUID.
  if (typeof account !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(account)) {
    return ytReply({error:'Your Reparty session has expired.'}, 401);
  }

  const key = env.YOUTUBE_API_KEY?.trim();
  if (!url.searchParams.has('q')) return ytReply({enabled:!!key});
  const q = url.searchParams.get('q').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (url.searchParams.getAll('q').length !== 1 || !q || [...q].length > 120 || /[\u0000-\u001f\u007f]/.test(q)) {
    return ytReply({error:'Enter a search of 1 to 120 characters.'}, 400);
  }
  if (ytLink.test(q)) return ytReply({error:'Use Add link to paste a URL.'}, 400);
  if (!key) return ytReply({error:'YouTube search is unavailable. You can still add a link.'}, 503);
  const now = Date.now(), retry = ytRetryAfter(account, now);
  if (retry) return ytReply({error:'Please wait a moment before searching again.'}, 429, {'Retry-After':String(retry)});
  const cacheKey = q.toLowerCase();
  const cached = ytResults.get(cacheKey);
  if (cached && cached.expires > now) return ytReply({items:cached.items});
  ytResults.delete(cacheKey);

  try {
    const response = await ytFetch('search', {
      part:'snippet', type:'video', videoEmbeddable:'true', videoSyndicated:'true', maxResults:'15', q
    }, key, 6000);
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const {status, errors} = data?.error || {};
      const quota = Array.isArray(errors) && errors.some(e =>
        /^(?:quotaExceeded|dailyLimitExceeded|userRateLimitExceeded|rateLimitExceeded)$/i.test(e?.reason));
      if (response.status === 429 || status === 'RESOURCE_EXHAUSTED' || quota) {
        return ytReply({error:'YouTube search has reached its limit. Try later or add a link.'}, 429);
      }
    }
    if (response.ok && Array.isArray(data?.items)) {
      const items = await ytItems(data.items, key);
      ytRemember(ytResults, cacheKey, {items, expires:now + 180000}, 100);
      return ytReply({items});
    }
  } catch { /* Never return provider error bodies or request details. */ }
  return ytReply({error:'YouTube search is temporarily unavailable. Try again later.'}, 502);
}
