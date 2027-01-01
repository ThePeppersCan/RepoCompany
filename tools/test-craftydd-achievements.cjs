'use strict';
// Node 24, isolated SQLite and a simulated authenticated skill service.
const assert = require('node:assert/strict');
const {DatabaseSync} = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const config = JSON.parse(read('workers/craftydd-achievements/wrangler.json'));
const skills = ['forester','prospector','wandering','combat','angler','farmer','builder','cook','huntsman','blacksmith','artisan','keeper'];
const rules = [60,1310].flatMap(target => skills.map(id => [id+'_xp',target])).concat([
  ['kitchen_skills',3], ['forge_skills',3], ['wild_skills',3], ['homestead_skills',3],
  ['all_skills',12], ['veteran_skills',3], ['total_xp',100000], ['highest_xp',127205]
]);
const origin = 'https://repocompany.uk', endpoint = origin+'/craftydd-skills/sync';
const id = n => 'craftydd_'+String(n).padStart(3,'0');
const owner = '12345678-1234-1234-1234-123456789abc';
const xp = (base, extra={}) => ({...Object.fromEntries(skills.map(k=>[k,base])), ...extra});
const packet = values => ({owner, name:'Pine_Fox', xp:values, version:1});

async function main() {
  const {default:worker} = await import('../workers/craftydd-achievements/worker.mjs');
  assert.deepEqual(config.routes,[{pattern:endpoint,zone_name:'repocompany.uk'}]);
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.services,[{binding:'CRAFTYDD',service:'craftydd-playtest'}]);
  assert.equal(config.d1_databases[0].binding,'DASHBOARD_DB');
  const catalogue = JSON.parse(read('assets/achievements/catalogue.json')).games.find(g=>g.id==='craftydd');
  if (catalogue) {
    assert.equal(catalogue.achievements.length,rules.length);
    for (const [i,a] of catalogue.achievements.entries()) {
      assert.equal(a.id,id(i+1));
      assert.deepEqual([a.progress.metric,a.progress.target],rules[i]);
      assert(Number.isInteger(a.repoScore) && a.repoScore>0);
    }
  } else assert(process.argv.includes('--fixtures'), 'Missing Craftydd catalogue');

  const sql = new DatabaseSync(':memory:');
  sql.exec(read('dashboard-social-schema.sql'));
  sql.exec(read('dashboard-achievements-schema.sql'));
  const add = sql.prepare('INSERT INTO dashboard_achievement_rules(id,game,metric,target,score) VALUES(?,?,?,?,?)');
  rules.forEach(([metric,target],i)=>add.run(id(i+1),'craftydd',metric,target,catalogue?.achievements[i].repoScore??10));
  add.run('comp-run_001','comp-run','forester_xp',1,999);
  const scalar = statement => Object.values(sql.prepare(statement).get())[0];
  const count = () => scalar('SELECT COUNT(*) FROM dashboard_achievement_unlocks');
  const value = n => sql.prepare('SELECT value FROM dashboard_achievement_progress WHERE achievement_id=?').get(id(n))?.value??0;
  const score = () => scalar("SELECT repo_score FROM dashboard_players WHERE username='pine_fox'");
  let batches = 0, fail = false, calls = 0;
  const db = {
    prepare:query=>({bind:(...args)=>()=>sql.prepare(query).run(...(query.includes('?1')
      ? [Object.fromEntries(args.map((v,i)=>['?'+(i+1),v]))] : args))}),
    async batch(steps) {
      batches++;
      sql.exec('BEGIN');
      try {
        for (const [i,step] of steps.entries()) {
          if (i===3 && fail) throw Error('Unreachable ledger');
          step();
        }
        sql.exec('COMMIT');
      } catch(error) { sql.exec('ROLLBACK'); throw error; }
    }
  };
  async function sync(data,{status=200,headers={},payload,method='POST',raw=false}={}) {
    const request = new Request(endpoint, {method,headers:{Origin:origin,Authorization:'Bearer fixture','Content-Type':'application/json',...headers},
      ...(method==='POST'?{body:JSON.stringify(payload??{owner})}:{})});
    const intended = raw?data:JSON.stringify(data);
    const response = new Response(intended,{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
    const pending = [];
    const result = await worker.fetch(request, {DASHBOARD_DB:db,CRAFTYDD:{fetch:async req=>{
      calls++;
      assert.equal(req,request); assert.equal(req.bodyUsed,false);
      return response;
    }}}, {waitUntil:p=>pending.push(p)});
    assert.equal(result,response);
    assert.equal(await result.text(),intended);
    await Promise.all(pending);
  }
  for (const url of [endpoint+'/',endpoint+'-test',endpoint.replace('https:','http:'),endpoint.replace('repocompany.uk','example.invalid')]) {
    assert.equal((await worker.fetch(new Request(url),{})).status,404);
  }
  const all = packet(xp(50_000_000));
  for (const status of [400,401,403,409,429,503]) await sync(all,{status});
  await sync(all,{method:'GET'});
  await sync(all,{headers:{Origin:'https://example.invalid'}});
  await sync(all,{headers:{'X-Craftydd-Travel':'1'}});
  await sync({owner,grant:'fixture',name:'Pine_Fox'});
  await sync('{',{raw:true});
  for (const change of [{name:'bad username'},{owner:'bogus'},{version:2},{xp:null},{xp:{}},
    ...[1.5,-1,'10',50_000_001].map(n=>({xp:xp(10,{combat:n})}))]) {
    await sync({...all,...change});
  }
  await sync(packet(xp(0)),{payload:{...all,facts:{highest_xp:999999},score:999}});
  assert.equal(batches,0);
  assert.equal(calls,21);
  await sync(packet(xp(0,{forester:59})),{payload:all});
  assert.equal(value(1),59);assert.equal(count(),0);assert.equal(score(),0);
  await sync(packet(xp(0,{forester:60})));
  assert.equal(count(),1);assert.equal(value(13),60);
  assert.equal(score(),catalogue?.achievements[0].repoScore??10);
  await sync(packet(xp(0,{forester:60})));
  assert.equal(batches,2);
  await sync({...all,owner:'eeeeeeee-cccc-aaaa-bbbb-000000000000'});
  assert.equal(count(),1);
  assert.equal(scalar('SELECT user_id FROM dashboard_players'),owner);
  await sync(packet(xp(60)));
  assert.equal(count(),13);assert.equal(value(29),12);
  await sync(packet(xp(309,{angler:310,cook:310})));
  assert.equal(value(25),2);assert.equal(value(26),0);
  await sync(packet(xp(310)));
  for(const n of [25,26,27,28]) assert.equal(value(n),3);
  await sync(packet(xp(1309)));
  assert.equal(count(),17);
  await sync(packet(xp(1310)));
  assert.equal(count(),29);
  await sync(packet(xp(1310,{combat:16040,artisan:16040,keeper:16039})));
  assert.equal(value(30),2);
  await sync(packet(xp(1310,{combat:16040,artisan:16040,keeper:16040})));
  assert.equal(count(),30);
  await sync(packet(xp(1310,{forester:99000})));
  assert.equal(count(),31);assert.equal(value(31),100000);
  await sync(packet(xp(1310,{forester:127204})));
  assert.equal(value(32),127204);assert.equal(count(),31);
  fail=true;
  await sync(all);
  assert.equal(value(32),127204);assert.equal(count(),31);
  fail=false;
  await Promise.all([sync(all),sync(all)]);
  assert.equal(value(32),127205);assert.equal(count(),32);
  const before=batches;
  await sync(packet(xp(45_000_000)));
  assert.equal(batches,before);
  await sync(packet(xp(1)));
  await sync(all);
  assert.equal(count(),32);assert.equal(value(32),127205);
  assert.equal(score(),scalar("SELECT SUM(score) FROM dashboard_achievement_rules WHERE game='craftydd'"));
  assert.equal(scalar('SELECT COUNT(*) FROM dashboard_achievement_players'),1);
  assert.equal(scalar("SELECT display_name FROM dashboard_players WHERE username='pine_fox'"),'Pine_Fox');
  sql.close();
  console.log('PASS Craftydd sync, all 32 thresholds, duplicate retries, stale snapshots, isolated ownership and exact RepoScore');
}
main().catch(e=>{console.error(e);process.exitCode=1});
