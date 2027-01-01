// Only the authenticated response of Craftydd's skill service can award progress.
// Keep the sync transport, account checks, XP storage and travel vouchers there.
const origin = 'https://repocompany.uk';
const skills = [
  'forester', 'prospector', 'wandering', 'combat', 'angler', 'farmer',
  'builder', 'cook', 'huntsman', 'blacksmith', 'artisan', 'keeper'
];
const recent = new Map();

function snapshot(data) {
  const {owner, name, xp, version} = data ?? {};
  if (version !== 1 || typeof owner !== 'string' ||
      !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(owner) ||
      typeof name !== 'string' || !/^[a-z\d_-]{3,16}$/i.test(name) ||
      !xp || typeof xp !== 'object' || Array.isArray(xp)) return;
  const values = skills.map(id => xp[id]);
  if (!values.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 50_000_000) ||
      !values.some(n => n > 0)) return;

  // These are the game's cumulative XP thresholds at levels 2, 5, 10, 25 and 50.
  const count = (ids, minimum) => ids.filter(id => xp[id] >= minimum).length;
  const facts = Object.fromEntries(skills.map(id => [id + '_xp', Math.min(xp[id], 1310)]));
  facts.kitchen_skills = count(['angler', 'farmer', 'cook'], 310);
  facts.forge_skills = count(['prospector', 'blacksmith', 'builder'], 310);
  facts.wild_skills = count(['combat', 'huntsman', 'wandering'], 310);
  facts.homestead_skills = count(['forester', 'artisan', 'keeper'], 310);
  facts.all_skills = count(skills, 60);
  facts.veteran_skills = Math.min(3, count(skills, 16040));
  facts.total_xp = Math.min(100000, values.reduce((a, b) => a + b));
  facts.highest_xp = Math.min(127205, Math.max(...values));
  return {username: name.toLowerCase(), display: name, owner: owner.toLowerCase(), facts: JSON.stringify(facts)};
}

// One D1 transaction, scoped to this game's rule IDs. The existing unique
// unlock ledger and trigger award RepoScore once across devices and retries.
async function credit(db, {username, display, owner, facts}, now) {
  await db.batch([
    db.prepare(`INSERT INTO dashboard_players(username,user_id,display_name) VALUES(?,?,?)
      ON CONFLICT(username) DO UPDATE SET user_id=excluded.user_id WHERE dashboard_players.user_id IS NULL`)
      .bind(username, owner, display),
    db.prepare(`INSERT OR IGNORE INTO dashboard_achievement_players(username,game,started_at)
      SELECT username,'craftydd',? FROM dashboard_players WHERE username=? AND user_id=?`)
      .bind(now, username, owner),
    db.prepare(`INSERT INTO dashboard_achievement_progress(username,achievement_id,value,updated_at)
      SELECT ?1,r.id,MIN(r.target,json_extract(?2,'$.'||r.metric)),?3
      FROM dashboard_achievement_rules AS r
      WHERE r.id BETWEEN 'craftydd_001' AND 'craftydd_032' AND r.game='craftydd'
        AND json_extract(?2,'$.'||r.metric)>0
        AND EXISTS(SELECT 1 FROM dashboard_players WHERE username=?1 AND user_id=?4)
      ON CONFLICT(username,achievement_id) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
      WHERE excluded.value>value`).bind(username, facts, now, owner),
    db.prepare(`INSERT OR IGNORE INTO dashboard_achievement_unlocks(username,achievement_id,score,unlocked_at)
      SELECT ?1,r.id,r.score,?2 FROM dashboard_achievement_rules AS r
      JOIN dashboard_achievement_progress AS p ON p.achievement_id=r.id AND p.username=?1
      WHERE r.id BETWEEN 'craftydd_001' AND 'craftydd_032' AND r.game='craftydd' AND p.value>=r.target
        AND EXISTS(SELECT 1 FROM dashboard_players WHERE username=?1 AND user_id=?3)`)
      .bind(username, now, owner)
  ]);
}

async function observe(response, db) {
  const state = snapshot(await response.json());
  if (!state) return;
  const key = state.owner + '/' + state.username, now = Date.now();
  const previous = recent.get(key);
  if (previous?.facts === state.facts && now < previous.until) return;
  // Avoid D1 on idle syncs and overlapping retries. The cache is optional,
  // bounded and local to this isolate. A failed write retries on the next sync.
  const entry = {facts: state.facts, until: now + 300_000};
  recent.delete(key);
  if (recent.size >= 512) recent.delete(recent.keys().next().value);
  recent.set(key, entry);
  try {
    await credit(db, state, now);
  } catch (error) {
    if (recent.get(key) === entry) recent.delete(key);
    throw error;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.origin !== origin || url.pathname !== '/craftydd-skills/sync') {
      return new Response('Not found', {status: 404});
    }
    const eligible = request.method === 'POST' && request.headers.get('Origin') === origin &&
      request.headers.has('Authorization') && request.headers.get('X-Craftydd-Travel') !== '1';
    const response = await env.CRAFTYDD.fetch(request);
    if (eligible && response.status === 200 && response.headers.get('Content-Type')?.startsWith('application/json')) {
      // Never block saving a world or syncing skills on achievement writes.
      ctx.waitUntil(observe(response.clone(), env.DASHBOARD_DB).catch(() => {
        console.warn('Craftydd achievement sync deferred');
      }));
    }
    return response;
  }
};
