// 行程编辑的服务端测试：用真实构建出来的 Worker，配 Node 自带的 SQLite 代替 D1。运行：node tests/itinerary.test.mjs
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.removeAllListeners('warning');
const { DatabaseSync } = await import('node:sqlite');
const root = fileURLToPath(new URL('../', import.meta.url));
const out = await mkdtemp(join(tmpdir(), 'travel-guide-itinerary-'));
let ok = 0;
const check = (condition, message) => { if (!condition) throw new Error('FAIL ' + message); ok++; console.log('ok', message); };
const example = JSON.parse(await readFile(join(root, 'references/example.json'), 'utf8'));
const trip = { ...example, days: example.days.map(({ photo, ...day }) => day) };
const day2 = trip.days[1].id;
const hex = n => n.toString(16).padStart(32, '0');

// D1 的最小替身：prepare().bind().first()/all()/run()
function database(withItineraryTable = true) {
  const sqlite = new DatabaseSync(':memory:');
  for (const name of ['0000_expense_days.sql', ...(withItineraryTable ? ['0001_itinerary_days.sql'] : [])]) {
    sqlite.exec(execFileSync('cat', [join(root, 'assets/migrations', name)], { encoding: 'utf8' }));
  }
  return {
    sqlite,
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      const bound = args => ({ bind: (...next) => bound(next), first: async () => statement.get(...args) ?? null,
        all: async () => ({ results: statement.all(...args) }), run: async () => statement.run(...args) });
      return bound([]);
    },
  };
}

let builds = 0;
async function worker(data) {
  const name = 'cf' + builds++;
  await writeFile(join(out, name + '.json'), JSON.stringify(data));
  await promisify(execFile)(process.execPath, [join(root, 'scripts/build.mjs'), join(out, name + '.json'), '--cloudflare', join(out, name)]);
  return (await import(join(out, name, 'worker/index.js'))).default;
}

try {
  const DB = database();
  const env = { EXPENSE_SESSION_KEY: 'k'.repeat(40), EXPENSE_PASSPHRASE: 'test-passphrase-123', DB };
  let site = await worker(trip);
  const headers = { 'content-type': 'application/json', origin: 'https://trip.test' };
  const call = async (path, method = 'GET', body, cookie = '') => {
    const response = await site.fetch(new Request('https://trip.test' + path, {
      method, headers: { ...headers, ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
    return { status: response.status, body: await response.json().catch(() => ({})) };
  };
  const unlocked = await site.fetch(new Request('https://trip.test/api/unlock', { method: 'POST', headers, body: JSON.stringify({ passphrase: env.EXPENSE_PASSPHRASE }) }), env);
  const cookie = (unlocked.headers.get('set-cookie') || '').split(';')[0];
  const titles = result => result.body.day.items.map(item => item.title);

  const empty = await call('/api/itinerary');
  check(empty.status === 200 && JSON.stringify(empty.body) === '{"days":{}}', '读取行程不用口令，没改过时为空');
  const newItem = { id: hex(1), time: '10:30', title: '咖啡', note: '' };
  check((await call('/api/itinerary', 'POST', { dayId: day2, item: newItem, after: 'd0' })).status === 401, '没输口令不能新增');

  const added = await call('/api/itinerary', 'POST', { dayId: day2, item: newItem, after: 'd0' }, cookie);
  check(added.status === 201 && JSON.stringify(titles(added)) === JSON.stringify(['取车并前往市区', '咖啡', 'Griffith Observatory'])
    && added.body.day.revision === 1 && added.body.day.items[1].v === 1 && !('note' in added.body.day.items[1]), '新增插在指定的那一条后面，空备注不存');
  const retried = await call('/api/itinerary', 'POST', { dayId: day2, item: newItem, after: 'd0' }, cookie);
  check(retried.status === 200 && retried.body.day.items.length === 3 && retried.body.day.revision === 1, '重复提交同一条只算一条');
  check((await call('/api/itinerary', 'POST', { dayId: day2, item: { ...newItem, title: '别的' }, after: 'd0' }, cookie)).status === 409, '同一个 ID 内容不同时冲突');

  const bad = async item => (await call('/api/itinerary', 'POST', { dayId: day2, item: { id: hex(9), time: '12:00', title: '午饭', ...item }, after: null }, cookie)).status;
  check(await bad({ title: ' ' }) === 400 && await bad({ time: 'x'.repeat(46) }) === 400 && await bad({ title: 'x'.repeat(126) }) === 400
    && await bad({ note: '换行\n不行' }) === 400 && await bad({ place: 'p'.repeat(221) }) === 400 && await bad({ id: 'd9' }) === 400
    && (await call('/api/itinerary', 'POST', { dayId: '1999-01-01', item: newItem, after: null }, cookie)).status === 400, '事项必填，长度和字符有限制，新 ID 必须是 32 位');

  const bare = await call('/api/itinerary', 'POST', { dayId: day2, item: { id: hex(8), time: '', title: '随便逛逛', place: false }, after: null }, cookie);
  const bareItem = bare.body.day.items[0];
  check(bare.status === 201 && bareItem.time === '' && bareItem.place === false && bare.body.day.items.find(item => item.id === 'd0').time === '上午', '时间可以不填，导航可以设成无需导航；资料里的时段词照样保留');
  check((await call('/api/itinerary', 'PUT', { dayId: day2, id: hex(8), v: 1, delete: true }, cookie)).body.day.items.length === 3, '删掉试验的那一条');

  const edited = await call('/api/itinerary', 'PUT', { dayId: day2, id: 'd1', v: 1, item: { time: '下午', title: 'Griffith Observatory', note: '停车场 17 点后难找位', place: 'Griffith Observatory LA' } }, cookie);
  const griffith = edited.body.day.items.find(item => item.id === 'd1');
  check(edited.status === 200 && griffith.v === 2 && griffith.place === 'Griffith Observatory LA' && edited.body.day.items.indexOf(griffith) === 2, '修改后版本号加一，不传位置时位置不变');
  const stale = await call('/api/itinerary', 'PUT', { dayId: day2, id: 'd1', v: 1, item: { time: '下午', title: '旧内容' } }, cookie);
  check(stale.status === 409 && stale.body.day.items.find(item => item.id === 'd1').note === '停车场 17 点后难找位' && /刚被别人改过/.test(stale.body.error), '用旧版本号修改时冲突，并返回最新内容');
  const moved = await call('/api/itinerary', 'PUT', { dayId: day2, id: 'd1', v: 2, item: { time: '08:00', title: 'Griffith Observatory' }, after: null }, cookie);
  check(JSON.stringify(titles(moved)) === JSON.stringify(['Griffith Observatory', '取车并前往市区', '咖啡']) && !('place' in moved.body.day.items[0]), '改时间时可以带新位置；清空的导航地点不再保存');

  const revision = moved.body.day.revision;
  check((await call('/api/itinerary/order', 'PUT', { dayId: day2, revision: revision - 1, order: ['d0', hex(1), 'd1'] }, cookie)).status === 409
    && (await call('/api/itinerary/order', 'PUT', { dayId: day2, revision, order: ['d0', 'd1'] }, cookie)).status === 409, '排序时版本或条目对不上就冲突');
  check((await call('/api/itinerary/order', 'PUT', { dayId: day2, revision, order: ['d0', hex(1), 'd1'], times: { d0: '中午' } }, cookie)).status === 400
    && (await call('/api/itinerary/order', 'PUT', { dayId: day2, revision, order: ['d0', hex(1), 'd1'], times: { nobody: '下午' } }, cookie)).status === 409, '排序时只能把时间改成凌晨、上午、下午、晚间，条目要存在');
  const ordered = await call('/api/itinerary/order', 'PUT', { dayId: day2, revision, order: ['d0', hex(1), 'd1'], times: { d0: '下午' } }, cookie);
  const pickup = ordered.body.day.items[0];
  check(ordered.status === 200 && JSON.stringify(titles(ordered)) === JSON.stringify(['取车并前往市区', '咖啡', 'Griffith Observatory']) && pickup.time === '下午' && pickup.v === 2, '排序一次保存整天，拖进别的时段的条目改成那个时段');

  const removed = await call('/api/itinerary', 'PUT', { dayId: day2, id: hex(1), v: 1, delete: true }, cookie);
  const removedAgain = await call('/api/itinerary', 'PUT', { dayId: day2, id: hex(1), v: 1, delete: true }, cookie);
  check(removed.status === 200 && removed.body.day.items.length === 2 && removedAgain.status === 200 && removedAgain.body.day.revision === removed.body.day.revision, '删除一条，重复删除不报错');

  const fresh = await call('/api/itinerary/order', 'PUT', { dayId: trip.days[2].id, revision: 0, order: ['d1', 'd0'] }, cookie);
  check(fresh.status === 200 && fresh.body.day.revision === 1 && fresh.body.day.items[0].time === '14:00', '没改过的一天也能直接排序');
  const full = trip.days[3].id;
  for (let n = 0; n < 38; n++) await call('/api/itinerary', 'POST', { dayId: full, item: { id: hex(100 + n), time: '晚上', title: '第 ' + n + ' 条' }, after: 'd1' }, cookie);
  check((await call('/api/itinerary', 'POST', { dayId: full, item: { id: hex(200), time: '晚上', title: '第 41 条' }, after: null }, cookie)).status === 409, '每天最多 40 条');

  const listed = await call('/api/itinerary');
  check(listed.status === 200 && Object.keys(listed.body.days).length === 3 && !listed.body.days[day2].conflict, '读取只返回改过的天，同一份资料重建前没有冲突');

  // 重新发布：资料里没改这一天 → 用网页版本；资料改了、网页也改了 → 冲突；资料改成和网页一样 → 没冲突
  const webItems = listed.body.days[day2].items.map(item => [item.time, item.title, item.note || '', item.place || '']);
  site = await worker({ ...trip, days: trip.days.map((day, index) => index === 4 ? { ...day, items: [...day.items, ['晚上', '新加的']] } : day) });
  check(!(await call('/api/itinerary')).body.days[day2].conflict, '资料只改了别的天，网页改过的这一天没有冲突');
  site = await worker({ ...trip, days: trip.days.map(day => day.id === day2 ? { ...day, items: [...day.items, ['晚上', '资料里新加']] } : day) });
  check((await call('/api/itinerary')).body.days[day2].conflict === true, '资料和网页都改了同一天时标记冲突');
  const quietDay = trip.days[5].id;
  site = await worker({ ...trip, days: trip.days.map(day => day.id === day2 ? { ...day, items: webItems } : day.id === quietDay ? { ...day, items: [['上午', '酒店休息', '', false]] } : day) });
  check(!(await call('/api/itinerary')).body.days[day2].conflict, '把网页内容拉回资料后重建，冲突消失（网页和构建的指纹算法一致）');
  const quiet = (await call('/api/itinerary/order', 'PUT', { dayId: quietDay, revision: 0, order: ['d0'] }, cookie)).body.day.items[0];
  check(quiet.time === '上午' && quiet.place === false && !(await call('/api/itinerary')).body.days[quietDay].conflict, '资料里导航地点写 false 表示无需导航，构建和服务端指纹一致');

  // 拉回脚本：网页改过的天写回 trip.json，原文件备份；没改过的天不动
  {
    const { pullItinerary } = await import(join(root, 'scripts/pull-itinerary.mjs'));
    const tripPath = join(out, 'pull-trip.json');
    await writeFile(tripPath, JSON.stringify(trip));
    const viaSite = async url => site.fetch(new Request(String(url)), env);
    const result = await pullItinerary({ url: 'https://trip.test/', tripPath, fetch: viaSite, now: new Date('2027-09-20T08:00:00Z') });
    const pulled = JSON.parse(await readFile(tripPath, 'utf8'));
    const pulledDay = pulled.days.find(day => day.id === day2);
    check(result.changed && result.backup.endsWith('.bak-20270920-080000') && JSON.parse(await readFile(result.backup, 'utf8')).days[1].items.length === 2
      && JSON.stringify(pulledDay.items) === JSON.stringify([['下午', '取车并前往市区', '预留取车和车辆检查时间'], ['08:00', 'Griffith Observatory']])
      && JSON.stringify(pulled.days[5].items) === JSON.stringify([['上午', '酒店休息', '', false]])
      && pulled.url === 'https://trip.test/' && pulled.itineraryPulled[day2] === (await call('/api/itinerary')).body.days[day2].revision
      && result.report.find(line => line.day === day2).status === 'updated' && pulled.days[0].items.length === trip.days[0].items.length, '拉回脚本把网页改过的天写回资料，并先备份');
    const again = await pullItinerary({ url: 'https://trip.test/', tripPath, fetch: viaSite });
    let refused = '';
    try { await pullItinerary({ url: 'http://example.com/', tripPath, fetch: viaSite }); } catch (error) { refused = error.message; }
    check(!again.changed && again.report.every(line => line.status === 'same') && /https/.test(refused), '再拉一次没有改动；链接必须是 https');

    // 先拉回才能发布：在线构建时读网页上的行程，有没拉回的新版本就停下
    const server = createServer(async (request, response) => {
      const answer = await site.fetch(new Request('http://127.0.0.1' + request.url, { method: request.method, headers: request.headers }), env);
      response.writeHead(answer.status, Object.fromEntries(answer.headers));
      response.end(Buffer.from(await answer.arrayBuffer()));
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const live = `http://127.0.0.1:${server.address().port}/`;
    try {
      // 构建要访问本进程里的服务，所以用异步的 execFile，不能用会卡住事件循环的 execFileSync
      const buildAt = async (file, dir) => {
        try {
          await promisify(execFile)(process.execPath, [join(root, 'scripts/build.mjs'), file, '--cloudflare', dir]);
          return '';
        } catch (error) { return String(error.stderr); }
      };
      const gate = async data => {
        await writeFile(join(out, 'gate.json'), JSON.stringify(data));
        return buildAt(join(out, 'gate.json'), join(out, 'gate'));
      };
      check(await gate({ ...pulled, url: live }) === '', '资料里拉回的是网页上最新的版本，可以构建');
      const latest = (await call('/api/itinerary')).body.days[day2];
      const griffithNow = latest.items.find(item => item.id === 'd1');
      await call('/api/itinerary', 'PUT', { dayId: day2, id: 'd1', v: griffithNow.v, item: { ...griffithNow, note: '网页上又改了' } }, cookie);
      const blocked = await gate({ ...pulled, url: live });
      await mkdir(join(out, 'gate-cf'), { recursive: true });
      await writeFile(join(out, 'gate-cf/published.json'), JSON.stringify({ url: live }));
      await writeFile(join(out, 'gate-plain.json'), JSON.stringify(trip));
      const viaPublished = await buildAt(join(out, 'gate-plain.json'), join(out, 'gate-cf'));
      check(blocked.includes(day2) && blocked.includes('资料里还没拉回') && blocked.includes('pull-itinerary.mjs') && viaPublished.includes('资料里还没拉回'),
        '网页上有新修改没拉回时停止构建，提示先运行拉回脚本（链接来自资料的 url 或 published.json）');
      const repulled = await pullItinerary({ url: live, tripPath });
      const fresh = JSON.parse(await readFile(tripPath, 'utf8'));
      check(repulled.changed && fresh.days[1].items[1][2] === '网页上又改了' && await gate({ ...fresh, url: live }) === '', '拉回后可以构建');

      // 拉回之后资料又改了这一天：重新发布时用资料的版本（不算冲突），之后网页上照样能改
      const edited = { ...fresh, url: live, days: fresh.days.map(day => day.id === day2 ? { ...day, items: [...day.items, ['晚上', '资料里拉回后新加']] } : day) };
      site = await worker(edited);
      const rebuilt = (await call('/api/itinerary')).body.days[day2];
      check(rebuilt.items.at(-1).title === '资料里拉回后新加' && !rebuilt.conflict && rebuilt.revision === fresh.itineraryPulled[day2], '拉回后资料改过的天，重新发布用资料的版本，不算冲突');
      const afterRebuild = await call('/api/itinerary', 'PUT', { dayId: day2, id: 'd0', v: 1, item: { time: '上午', title: '取车', note: '' } }, cookie);
      check(afterRebuild.status === 200 && afterRebuild.body.day.revision === rebuilt.revision + 1 && afterRebuild.body.day.items.length === 3
        && (await call('/api/itinerary')).body.days[day2].items[0].title === '取车', '重新发布后网页上照样能改，从资料的版本接着改');
    } finally {
      server.close();
    }
  }
  // 旧站点升级：数据库里还没有行程表，第一次请求时自动建（每个 Worker 实例只对应一个数据库，所以换一份新构建）
  const oldDB = database(false);
  const oldEnv = { ...env, DB: oldDB };
  const upgraded = await (await worker(trip)).fetch(new Request('https://trip.test/api/itinerary', { headers }), oldEnv);
  check(upgraded.status === 200 && oldDB.sqlite.prepare("SELECT name FROM sqlite_master WHERE name = 'itinerary_days'").get(), '旧数据库没有行程表时自动建好');

  // Sites 发布目录：已有旧的迁移清单时，合并进新的建表脚本
  const siteDir = join(out, 'site-old');
  await mkdir(join(siteDir, 'drizzle/meta'), { recursive: true });
  await writeFile(join(siteDir, 'drizzle/meta/_journal.json'), JSON.stringify({ version: '7', dialect: 'sqlite', entries: [{ idx: 0, version: '6', when: 1770000000000, tag: '0000_expense_days', breakpoints: true }] }));
  await writeFile(join(out, 'site.json'), JSON.stringify(trip));
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(out, 'site.json'), '--site', siteDir], { stdio: 'pipe' });
  const journal = JSON.parse(await readFile(join(siteDir, 'drizzle/meta/_journal.json'), 'utf8'));
  const migration = await readFile(join(siteDir, 'drizzle/0001_itinerary_days.sql'), 'utf8');
  const cfMigration = await readFile(join(out, 'cf0/migrations/0001_itinerary_days.sql'), 'utf8');
  check(JSON.stringify(journal.entries.map(entry => entry.tag)) === JSON.stringify(['0000_expense_days', '0001_itinerary_days'])
    && migration.includes('CREATE TABLE IF NOT EXISTS itinerary_days') && cfMigration === migration, '旧的 Sites 目录合并迁移清单，Cloudflare 目录也有新建表脚本');
} finally {
  await rm(out, { recursive: true, force: true });
}
console.log(ok + ' checks passed');
