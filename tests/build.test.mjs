// 构建回归测试：四种输出（本地、组件预览、Sites、Cloudflare）都能生成，Worker 语法正确，Cloudflare 重建保留数据库 ID。运行：node tests/build.test.mjs
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const build = (...args) => execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(root, 'references/example.json'), ...args], { stdio: 'pipe' });
const buildError = (...args) => { try { build(...args); return ''; } catch (error) { return String(error.stderr || error.message); } };
const out = await mkdtemp(join(tmpdir(), 'travel-guide-test-'));
let ok = 0;
const check = (condition, message) => { if (!condition) throw new Error('FAIL ' + message); ok++; console.log('ok', message); };
try {
  build('--local', join(out, 'local.html'), '--gallery', join(out, 'gallery.html'),
    '--site', join(out, 'site'), '--cloudflare', join(out, 'cf'));
  const mode = async file => (await readFile(join(out, file), 'utf8')).match(/"mode":"([a-z]+)"/)?.[1];
  check(await mode('local.html') === 'local', '本地版 mode=local');
  check(await mode('gallery.html') === 'gallery', '组件预览 mode=gallery');
  check(!existsSync(join(root, 'assets/claude-ledger.js')) && !(await readFile(join(root, 'assets/client.js'), 'utf8')).includes("'claude'")
    && /未知参数|Unknown option/.test(buildError('--claude', join(out, 'claude.html'))), '已去掉 Claude Artifact 交付方式');
  // Publishing docs: one per platform (Sites, Claude, WorkBuddy) plus a general one, and every link to them resolves.
  {
    const docs = ['publishing-sites.md', 'publishing-claude.md', 'publishing-workbuddy.md', 'publishing-general.md'];
    check(docs.every(doc => existsSync(join(root, 'references', doc)))
      && !existsSync(join(root, 'references/publishing.md')) && !existsSync(join(root, 'references/publishing-cloudflare.md')), '发布文档按平台拆成四份');
    const skill = await readFile(join(root, 'SKILL.md'), 'utf8');
    check(docs.every(doc => skill.includes('(references/' + doc + ')')), 'SKILL.md 链接到四份发布文档');
    const linked = [];
    for (const file of ['SKILL.md', 'README.md', 'AGENTS.md', ...(await readdir(join(root, 'references'))).filter(name => name.endsWith('.md')).map(name => 'references/' + name)]) {
      const text = await readFile(join(root, file), 'utf8');
      for (const [, target] of text.matchAll(/\]\(((?:\.\.\/|references\/)?publishing[^)#]*\.md)/g)) linked.push([file, join(root, file.includes('/') ? 'references' : '', target)]);
    }
    const broken = linked.filter(([, target]) => !existsSync(target));
    check(linked.length >= 8 && !broken.length, '发布文档之间的链接都有效' + (broken.length ? '：' + broken.map(([file]) => file).join('、') : ''));
    // The WorkBuddy patches replace these in the built page; renaming them breaks that flow.
    const client = await readFile(join(root, 'assets/client.js'), 'utf8');
    const needed = ['const byId', 'const readStore', 'const writeStore', 'const days', 'function builtItems', 'const unlockedKey', 'const isUnlocked', 'function setUnlocked', 'async function api(path'];
    check(needed.every(name => client.includes(name)), 'WorkBuddy 补丁依赖的前端名字都在');
    const workbuddy = await readFile(join(root, 'references/publishing-workbuddy.md'), 'utf8');
    check(workbuddy.includes('## 口令的限制') && !/const p='<创建者给的口令>'/.test(workbuddy), 'WorkBuddy 文档写明口令限制，口令不经聊天');
  }
  for (const dir of ['site', 'cf']) {
    execFileSync(process.execPath, ['--check', join(out, dir, 'worker/index.js')]);
    check(true, dir + ' Worker 语法正确');
  }
  check(JSON.parse(await readFile(join(out, 'site/.openai/hosting.json'), 'utf8')).d1 === 'DB', 'Sites 版声明 DB 绑定');
  const configPath = join(out, 'cf/wrangler.json');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  check(config.main === 'worker/index.js' && /^travel-/.test(config.name), 'Cloudflare 配置生成');
  config.d1_databases = [{ binding: 'DB', database_name: config.name, database_id: 'keep-me' }];
  await writeFile(configPath, JSON.stringify(config));
  build('--cloudflare', join(out, 'cf'));
  check((await readFile(configPath, 'utf8')).includes('keep-me'), 'Cloudflare 重建保留 database_id');
  // The icon and visual guide must be available without a trip passphrase.
  {
    const horizon = await readFile(join(root, 'assets/stamp-icons/horizon.png'));
    const homeScreenGuide = await readFile(join(root, 'assets/home-screen-guide.png'));
    const fallbackLocal = await readFile(join(out, 'local.html'), 'utf8');
    check(fallbackLocal.includes('id="homeScreenOpen" type="button" aria-haspopup="dialog"')
      && fallbackLocal.includes('src="data:image/png;base64,' + homeScreenGuide.toString('base64')), '静态版内嵌主屏幕指引图卡');
    check(fallbackLocal.includes('rel="apple-touch-icon" href="data:image/png;base64,' + horizon.toString('base64')), '缺少行程图标时，本地版内嵌通用地平线邮戳');
    const tripDir = await mkdtemp(join(out, 'stamp-'));
    const raw = JSON.parse(await readFile(join(root, 'references/example.json'), 'utf8'));
    for (const day of raw.days) delete day.photo;
    const tripFile = join(tripDir, 'trip.json');
    const automaticIcon = await readFile(join(root, 'assets/stamp-icons/hong-kong.png'));
    const overridePath = join(root, 'assets/stamp-icons/tokyo.png');
    const overrideIcon = await readFile(overridePath);
    await writeFile(tripFile, JSON.stringify(raw));
    await writeFile(join(tripDir, 'icon.png'), automaticIcon);
    const site = join(tripDir, 'site');
    const cloudflare = join(tripDir, 'cloudflare');
    execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), tripFile, '--site', site], { stdio: 'pipe' });
    execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), tripFile, '--cloudflare', cloudflare, '--icon', overridePath], { stdio: 'pipe' });
    for (const [directory, expected, label] of [[site, automaticIcon, 'Sites 自动使用 icon.png'], [cloudflare, overrideIcon, 'Cloudflare 优先使用 --icon']]) {
      const { default: worker } = await import(join(directory, 'worker/index.js'));
      const rootPage = await worker.fetch(new Request('https://trip.test/'), {});
      const html = await rootPage.text();
      const url = new URL(html.match(/rel="apple-touch-icon" href="([^"]+)"/)?.[1], 'https://trip.test/');
      const response = await worker.fetch(new Request(url), {});
      const head = await worker.fetch(new Request(url, { method: 'HEAD' }), {});
      check(url.pathname === '/apple-touch-icon.png' && response.status === 200 && response.headers.get('content-type') === 'image/png'
        && Buffer.from(await response.arrayBuffer()).equals(expected) && head.status === 200 && await head.text() === '', label + '，公开提供图标 PNG');
      const guideUrl = new URL(html.match(/id="homeScreenGuide"[\s\S]*?<img src="([^"]+)"/)?.[1], url);
      const guide = await worker.fetch(new Request(guideUrl), {});
      const guideHead = await worker.fetch(new Request(guideUrl, { method: 'HEAD' }), {});
      check(guideUrl.pathname === '/home-screen-guide.png' && guide.status === 200 && guide.headers.get('content-type') === 'image/png'
        && Buffer.from(await guide.arrayBuffer()).equals(homeScreenGuide) && guideHead.status === 200
        && await guideHead.text() === '', label + '，公开提供添加到主屏幕图卡');
    }
  }
  // 旅行口令：90 天有效，使用时滑动续期（一天最多续一次），改口令后旧登录失效
  {
    const worker = (await import(join(out, 'cf/worker/index.js') + '?t=' + Date.now())).default;
    const env = { EXPENSE_SESSION_KEY: 'k'.repeat(40), EXPENSE_PASSPHRASE: 'test-passphrase-123', DB: { prepare: () => ({ all: async () => ({ results: [] }) }) } };
    const call = (path, init = {}) => worker.fetch(new Request('https://trip.test' + path, init), env);
    const unlocked = await call('/api/unlock', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://trip.test' }, body: JSON.stringify({ passphrase: env.EXPENSE_PASSPHRASE }) });
    const cookie = unlocked.headers.get('set-cookie') || '';
    check(unlocked.status === 200 && /Max-Age=7776000/.test(cookie), '口令登录有效期 90 天');
    const token = cookie.split(';')[0];
    const fresh = await call('/api/expenses', { headers: { cookie: token } });
    check(fresh.status === 200 && !fresh.headers.get('set-cookie'), '刚登录的会话不重复续期');
    const realNow = Date.now;
    Date.now = () => realNow() + 10 * 24 * 3600 * 1000;
    try {
      const later = await call('/api/expenses', { headers: { cookie: token } });
      const renewed = later.headers.get('set-cookie') || '';
      const expiry = Number(atob(renewed.split('=')[1].split('.')[0].replaceAll('-', '+').replaceAll('_', '/')).split(':')[1]);
      check(later.status === 200 && Math.abs(expiry - (Math.floor(Date.now() / 1000) + 90 * 86400)) < 5, '使用账单时会话顺延到 90 天后');
    } finally { Date.now = realNow; }
    const rotated = await worker.fetch(new Request('https://trip.test/api/expenses', { headers: { cookie: token } }), { ...env, EXPENSE_PASSPHRASE: 'another-passphrase-456' });
    check(rotated.status === 401, '改口令后旧登录失效');
  }
  // 线性图标：旧 emoji 都对应到已有图标，文档列出的图标名和示例资料用到的图标名都存在
  const client = await readFile(join(root, 'assets/client.js'), 'utf8');
  const block = name => client.match(new RegExp('const ' + name + ' = \\{([\\s\\S]*?)\\n  \\};'))[1];
  const icons = new Set([...block('travelIcons').matchAll(/^\s*([a-z]+):/gm)].map(m => m[1]));
  const fromEmoji = [...block('iconForEmoji').matchAll(/'([^']+)':\s*'([^']+)'/g)];
  check(icons.size >= 40 && fromEmoji.every(([, , to]) => icons.has(to)), 'emoji 都对应到已有图标');
  const format = await readFile(join(root, 'references/trip-format.md'), 'utf8');
  const listed = [...format.match(/可用图标名：([^。]+)/)[1].matchAll(/`([a-z]+)`/g)].map(m => m[1]);
  check(listed.length === icons.size && listed.every(n => icons.has(n)), 'trip-format 列出全部图标名');
  const example = JSON.parse(await readFile(join(root, 'references/example.json'), 'utf8'));
  check(example.days.flatMap(d => d.notes || []).every(n => icons.has(n[2])), '示例资料的提示都用图标名');
  const local = await readFile(join(out, 'local.html'), 'utf8');
  check(!/data-tone|--note-icon-bg:\s*#F9F2E2/.test(local), '图标块不再按语义换色');
  check(/<div class="day-nav" id="dayNav"><nav class="mode-tabs"[\s\S]*?<div class="strip" id="strip"><\/div><\/div>/.test(local) && /\.day-nav\{position:sticky;top:var\(--safe-top\)/.test(local), '栏目和日期按钮放在吸顶容器里');
  // 只保留笔记风格：旧资料里写了已删除的主题，构建时自动改用笔记风格
  const themes = (await readdir(join(root, 'assets/themes'))).filter(f => f.endsWith('.css'));
  check(themes.join() === 'plush-note.css', '只保留 plush-note 一个主题');
  const noPhotos = { ...example, days: example.days.map(({ photo, ...day }) => day) };
  const buildTrip = async (name, trip) => {
    await writeFile(join(out, name + '.json'), JSON.stringify(trip));
    execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(out, name + '.json'), '--local', join(out, name + '.html')], { stdio: 'pipe' });
    return readFile(join(out, name + '.html'), 'utf8');
  };
  {
    const source = client.slice(client.indexOf('  function initialDayIndex('), client.indexOf('  let activeIndex ='));
    const select = new Function(source + 'return initialDayIndex;')();
    const days = ['2026-11-28', '2026-11-29', '2026-11-30'].map(id => ({ id }));
    const at = (time, zone = 'Asia/Hong_Kong') => select(days, zone, new Date(time));
    check(at('2026-11-27T15:30:00Z') === 0 && at('2026-11-28T16:30:00Z') === 1
      && at('2026-11-28T16:30:00Z', 'UTC') === 0 && at('2026-12-01T16:30:00Z') === 2
      && select([days[0], days[2]], 'Asia/Hong_Kong', new Date('2026-11-28T16:30:00Z')) === 0
      && select(days, undefined, new Date(2026, 10, 29, 12)) === 1, '按目的地日期选当天，兼顾行程前后、间隔和旧数据');
    let invalid = '';
    try { await buildTrip('bad-zone', { ...noPhotos, timeZone: 'Invalid/Place' }); } catch (error) { invalid = String(error.stderr); }
    check(/timeZone 请填写有效的时区/.test(invalid)
      && (await buildTrip('hong-kong-zone', { ...noPhotos, timeZone: 'Asia/Hong_Kong' })).includes('"timeZone":"Asia/Hong_Kong"'), '构建校验并传递目的地时区');
  }
  check(/\*\{box-sizing:border-box;-webkit-tap-highlight-color:transparent\}/.test(local) && /\.shell,\.expense-view,\.packing-view\{min-height:calc\(100svh - var\(--day-nav-h, 0px\) - var\(--safe-top\)\)\}/.test(local)
    && /:root \.shell,:root \.expense-view,:root \.packing-view\{/.test(local) && client.includes('function switchKeepingNav(') && !client.includes('revealBelowNav'), '点按不闪底色，三页切换落在同一位置');
  check(local.includes("essentials: '必备事项', suggested: '其他'") && local.includes('aria-pressed="false">个人清单</button>') && local.includes('＋ 新增事项') && !/物品/.test(client) && !local.includes('packing-count'), '个人清单分组叫「必备事项」「其他」，不显示已完成计数');
  check(!local.includes('expense-actions') && !local.includes('expenseEditSaveBtn') && /<div class="expense-day-card"><div class="expense-card-head">[\s\S]*?<button class="expense-add" id="expenseAddBtn" type="button">＋ 记一笔<\/button>/.test(local)
    && !client.includes('function saveDraft(') && !client.includes('function moveRow(') && client.includes('function openEditor(') && client.includes('function deleteRow('), '日账单没有编辑模式：点一笔编辑，左滑删除');
  check(/<fieldset class="expense-category-seg"><legend class="sr-only">分类<\/legend><div class="category-grid" id="expenseNewCategory" role="radiogroup"[^>]*>(<label><input type="radio" name="expenseNewCategory" value="[^"]+"( checked)?><span class="cat-tile"><span class="cat-icon" data-category-icon="[^"]+" aria-hidden="true"><\/span>[^<]+<\/span><\/label>){6}<\/div>/.test(local)
    && !/name="expenseNewCategory" value="[^"]+" checked/.test(local) && local.includes('role="radiogroup" aria-label="分类" aria-required="true"') && !/<select id="expenseNewCategory"/.test(local) && client.includes('elements.expenseNewCategory.value') && client.includes("其他: 'more'")
    && client.includes("toast('请先选择分类');") && (client.match(/askCategory\(\);/g) || []).length === 2 && client.includes("forEach(input => { input.checked = false; })"), '记一笔的分类是六个带图标的单选（含玩乐），没有默认值，不选不能保存，再记一笔也要重新选');
  {
    const list = source => JSON.stringify(source.match(/\[('住宿'[^\]]*)\]/)[1].match(/'[^']+'/g));
    const worker = await readFile(join(root, 'assets/site-worker.mjs'), 'utf8');
    check(list(client) === JSON.stringify(["'住宿'", "'交通'", "'餐饮'", "'玩乐'", "'购物'", "'其他'"]) && list(worker) === list(client) , '网页和 Worker 的分类一致，有玩乐');
  }
  // 自定义分类：只存本机、最多 2 个（共 8 个）。一个人的账（本地或在线）所有账都能用，多人账本只给个人开销用；账单按分类时不漏掉
  {
    const src = client.slice(client.indexOf('  const customKey'), client.indexOf('  // Two currencies'));
    const custom = (stored, mode = 'local') => new Function('readStore', 'categories', 'data', src + '; return customCategories;')(
      () => JSON.stringify(stored), ['住宿', '交通', '餐饮', '玩乐', '购物', '其他'], { mode, trip: { id: 't' } })();
    const named = list => JSON.stringify(list.map(item => item.name + ':' + item.icon));
    check(named(custom(['机票车票', '行前准备', '第三个'])) === JSON.stringify(['机票车票:flight', '行前准备:pin'])
      && named(custom(['餐饮', '太长的名字了', ' 空格', '签证', '签证', 3])) === JSON.stringify(['签证:passport'])
      && named(custom([{ name: '签证', icon: 'coffee' }, { name: '租车', icon: 'nope' }])) === JSON.stringify(['签证:coffee', '租车:car'])
      && custom(['机票'], 'online').length === 1, '自定义分类最多 2 个、最多 4 个字、不和预设重名、带图标（没选过的按名称推荐），所有版本都有');
    const billSrc = client.slice(client.indexOf('  function billCategories(rows) {'), client.indexOf('  // The totals at the top.'));
    const bill = new Function('categories', 'customCategories', billSrc + '; return billCategories;')(['住宿', '其他'], () => [{ name: '机票', icon: 'flight' }])([{ category: '旧分类' }, { category: '住宿' }]);
    check(JSON.stringify(bill) === JSON.stringify(['住宿', '其他', '机票', '旧分类']), '按分类看账单时，预设、自定义和已删除的分类都列出来');
    check(local.includes('<div class="expense-modal-backdrop custom-category-backdrop is-hidden" id="customCategoryDialog">') && /<input class="custom-category-input" id="customCategoryText"(?![^>]*maxlength)[^>]*>/.test(local)
      && /\.category-grid\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/.test(local) && client.includes('<button class="cat-add" type="button">') && local.includes('<div class="custom-icon-grid" id="customCategoryIcons" role="radiogroup" aria-label="图标"></div>') && !client.includes('cat-letter') && local.includes('<span class="custom-category-tag" id="customCategoryTag" hidden>只能用于个人开销</span>') && client.includes("byId('customCategoryTag').hidden = !multi;")
      && (client.match(/if \(!categories\.includes\(category\) && !customAllowed\(\)\) \{/g) || []).length === 2
      && client.includes("if (!multi) return true;\n    return Boolean(me && byId('expenseAddForm').elements.expenseOwner.value === 'me');")
      && client.includes("const icon = customIconFor(category);") && client.includes("if (!categories.includes(row.category)) payload.icon = customIconFor(row.category, row.icon);"),
      '分类一行 4 个，末尾是虚线「添加」；一个人的账都能用自定义分类，多人账本只给个人开销用；自定义分类的账带上图标');
    // 多人一本账和 AA 用同一套账本：都有全员/个人，个人账只存本机；一本账的第二部分是各人记账合计
    check(client.includes("if (!multi || !me) return shared;") && client.includes("const parts = multi\n") && client.includes("if (!multi) return [{ label: '全程总金额', cents: sum(rows) }];")
      && client.includes("return { title: '各人记账合计 · 不分摊', lines: loggerLines(shared), transfers: [] };") && client.includes("ownerField.hidden = !(multi && me);")
      && client.includes("if (multi && !splitOn) byId('expenseShareEach').previousSibling.nodeValue = '全员账本';")
      && client.includes("const toPersonal = Boolean(multi && me && form.elements.expenseOwner.value === 'me');")
      && !/splitOn && me/.test(client.replace("const shared = splitOn && me && byId('expenseAddForm').elements.expenseOwner.value === 'shared';", '')),
      '多人一本账也能记个人开销（叫「全员账本 / 个人开销」），第二部分是各人记账合计；只有「每人多少」的提示仍限 AA');
  }
  // 行程编辑（网页端）：排序规则、在线版才能改、口令框两用
  {
    const sortSrc = client.slice(client.indexOf('  const partNames'), client.indexOf('  const gripIcon'));
    const { timeKey, timePart, dayPartsOf, autoPlace, placeHint } = new Function(sortSrc + '; return { timeKey, timePart, dayPartsOf, autoPlace, placeHint };')();
    const day = (...rows) => rows.map(([time, title], index) => ({ id: 'd' + index, time, title }));
    const after = (items, time) => autoPlace(items, time)?.after;
    check(timeKey('15:30') === 930 && timeKey('14:00–16:00') === 840 && timeKey('11:00 前') === 660 && timeKey('下午') === null && timeKey('25:00') === null
      && [['05:30', 0], ['06:00', 1], ['11:59', 1], ['12:00', 2], ['17:59', 2], ['18:00', 3], ['凌晨', 0], ['早上', 1], ['中午', 2], ['傍晚', 3], ['深夜', 3], ['抵达后', null], ['', null]].every(([time, part]) => timePart(time) === part)
      && JSON.stringify(dayPartsOf(day(['', 'x'], ['上午', 'a'], ['', 'b'], ['下午', 'c'], ['抵达后', 'd'], ['19:00', 'e']))) === JSON.stringify([null, 1, 1, 2, 2, 3]),
      '时段：0–6 点凌晨、6–12 点上午、12–18 点下午、18 点以后晚间；只写时段词的归到那一段；其它的跟着上一条');
    const d25 = day(['上午', '取车'], ['17:30 前到', 'Griffith']);
    const d28 = day(['11:00 前', '退房'], ['上午', 'Big Sur'], ['下午', 'Aquarium']);
    check(after(d25, '10:30') === 'd0' && after(d25, '13:00') === 'd0' && after(d25, '19:00') === 'd1' && after(d25, '下午') === 'd1' && after(d25, '05:00') === null
      && autoPlace(d25, '抵达后') === undefined && autoPlace(d25, '') === undefined
      && after(d28, '10:00') === null && after(d28, '11:30') === 'd0' && after(d28, '14:00') === 'd2'
      && autoPlace(day(['', 'a'], ['', 'b']), '10:30') === undefined && after(day(['', 'a'], ['14:00', 'b']), '15:30') === 'd1' && after(day(['', 'a'], ['14:00', 'b']), '08:00') === 'd0'
      && placeHint(autoPlace(d25, '13:00')) === '排在下午，「取车」之后、「Griffith」之前' && placeHint(autoPlace(d25, '05:00')) === '排在凌晨，「取车」之前，是当天第一条',
      '新增或改时间时放进对应时段：时段里按时间排，只写时段词的放在那一段最后，空的时段接在前面的时段后面；没写时间的加到最后');
    const placeSrc = client.slice(client.indexOf('  function newPlace'), client.indexOf('  // What 导航 will search:'));
    const newPlace = new Function('autoPlace', 'timeKey', 'timePart', 'dayPartsOf', placeSrc + '; return newPlace;')(autoPlace, timeKey, timePart, dayPartsOf);
    const d26 = day(['上午', '自由活动'], ['', '海边散步'], ['下午', 'Malibu']);
    check(newPlace(d26, '', d26[0]).after === 'd0' && newPlace(d26, '', d26[0]).below && newPlace(d26, '买咖啡', d26[1]).after === 'd1'
      && newPlace(d26, '上午', d26[0]).after === 'd0' && newPlace(d26, '下午', d26[0]).after === 'd2' && !newPlace(d26, '下午', d26[0]).below
      && newPlace(d26, '15:00', d26[0]).after === 'd2' && newPlace(d26, '08:00', d26[1]).after === 'd1' && newPlace(d26, '', null) === undefined,
      '从某一条「新增行程」：没写具体时间就加在它下面；写了具体时间、或时段和它不同，就按时间放');
    check(local.includes('<div class="itinerary-actions" id="itineraryActions" hidden><button class="expense-add itinerary-add" id="itineraryAdd" type="button">＋ 新增行程</button></div><div class="itinerary-actions" id="itineraryOrderBar" hidden><button class="itin-primary itinerary-sort-done" id="itineraryOrderDone" type="button">完成</button></div>')
      && local.includes('<h2 id="dateTitle"></h2></div>') && !/itineraryEdit"|itineraryRefs|itineraryEditEntry|itineraryEditDone|id="itineraryDelete"/.test(local)
      && /<div class="itin-acts" role="group" aria-label="这条行程"><button type="button" id="itinActEdit">[\s\S]*?<span>修改<\/span><\/button><button type="button" id="itinActAdd">[\s\S]*?<span>新增行程<\/span><\/button><button type="button" id="itinActSort">[\s\S]*?<span>排序<\/span><\/button><button class="is-danger" type="button" id="itinActDelete">[\s\S]*?<span id="itinActDeleteText">删除<\/span><\/button><\/div>/.test(local)
      && /<span class="add-row-label">事项<\/span><input id="itinWhat"[\s\S]*?<span class="add-row-label">时间<\/span><input id="itinWhen" type="text" autocomplete="off"[^>]*placeholder="选填，例如 17:00 到达"/.test(local)
      && !local.includes('id="itinSpot"') && local.includes('<span>保存后，所有打开链接的人都能看到</span></p></div>') && !local.includes('itin-foot')
      && local.includes('<input type="radio" name="itinNav" value="search" checked><span>按事项名搜索</span>') && local.includes('<input type="radio" name="itinNav" value="none"><span>无需导航</span>')
      && client.includes("item.place = itinNav() === 'none' ? false : navSearchTarget();") && client.includes("if (item.place === false) return '';")
      && client.includes("const timeChip = item => item.time && !partOnly(item.time) ? `<span class=\"time-chip\">")
      && client.includes('const head = part => `<div class="part-head" data-part="${part}">${partNames[part]}</div>`;')
      && client.includes("const tappable = itineraryEditable && !sorting;") && client.includes("if (item) showItineraryDetail(item);")
      && client.includes("byId('itineraryActions').hidden = !(itineraryEditable && !sorting && !items.length);")
      && client.includes("withPassphrase(() => openItinerary(null, null, item));") && client.includes(": place?.below ? `已加在「${place.prev.title}」下面` : moved && place ? reason + placeHint(place) : '已保存';")
      && client.includes("const itineraryEditable = data.mode === 'online';")
      && client.includes("if (purpose === 'itinerary') byId('expenseLockWho').hidden = true;") && client.includes("const chosen = multi && forLedger ?")
      && client.includes("window.addEventListener('pointerup', end);") && client.includes("order: ordering.ids, ...(Object.keys(times).length ? { times } : {}) };")
      && client.includes("dropped(row, home);") && client.includes("toast(`这一条是 ${item.time}，已放回原位`, { label: '改时间', run: () => retime(item.id) });")
      && client.includes("if (next !== 'trip' && itinerarySorting) {"),
      '在线版点一条弹出详情和「修改 · 新增行程 · 排序 · 删除」，只有空的那天显示「＋ 新增行程」；排序时每条带手柄、松手就保存，写了时间的拖错会放回原位并可改时间；时段小标题；导航二选一；本地版不能点；离开行程页自动结束排序');
    const nameSrc = client.slice(client.indexOf('  function placeName'), client.indexOf('\n  }\n', client.indexOf('  function placeName')) + 4);
    const placeName = new Function(nameSrc + '; return placeName;')();
    const names = { 'A 餐厅吃午饭': 'A 餐厅', '麦当劳吃午饭': '麦当劳', '去外滩看夜景': '外滩', "Lunch at Joe's Diner": "Joe's Diner", 'Solvang 小镇': 'Solvang 小镇',
      '鼎泰丰午餐': '鼎泰丰', '扬州炒饭': '扬州炒饭', '星巴克喝咖啡': '星巴克', '午饭': '午饭', '参观故宫博物院（提前预约）': '故宫博物院' };
    check(Object.entries(names).every(([title, place]) => placeName(title) === place) && !local.includes('itinNavPreview') && client.includes("return navigationTarget(day, title) || placeName(title);"),
      '按事项名搜索时只搜地名：去掉前面的「去、参观」和后面的「吃午饭、看夜景」，剩不下地名就用整个事项名；卡片里不显示搜索词');
    check(local.includes(':root .navpin::after{content:"导航 ↗";font-size:12px}') && local.includes('<span>导航 <b aria-hidden="true">↗</b></span>'), '所有导航按钮都是「导航 ↗」');
    check(/\.timeline\.is-ordering\{padding-left:0\}/.test(local) && /\.timeline\.is-ordering \.event::before,\.timeline\.is-ordering \.event::after\{display:none\}/.test(local)
      && /\.timeline-col\{align-self:start;min-width:0;padding:20px 18px 18px;[^}]*background:var\(--paper\)/.test(local) && /\.timeline\.is-ordering \.event\{[^}]*background:var\(--bg\)/.test(local) && local.includes('@media(max-width:780px){.travel-cards{gap:16px}.head{margin-bottom:16px}.day-photo{margin-bottom:16px}.timeline-col{margin-bottom:16px}}') && local.includes('.event:has(+ .part-head)::after{display:none}') && local.includes('.expense-modal-delete span:empty{display:none}') && local.includes('.add-sheet.is-editing .expense-modal-delete:not(.is-confirming){width:36px;padding:0}') && local.includes('.itin-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}') && /\.itin-acts button\{[^}]*border:var\(--card-border\);[^}]*background:var\(--paper\)/.test(local) && local.includes('.itin-view{margin-bottom:12px;padding:14px;border:var(--card-border);border-radius:16px}') && local.includes('.itin-sheet.is-detail .itin-detail{padding-bottom:20px}') && local.includes('.timeline.is-ordering .part-head{margin:14px 0 8px 2px}'),
      '行程放在一张白色卡片里，手机上各卡片间距都是 16px，排序时每条是独立的浅灰卡片；时段小标题把时间轴分开，竖线不穿过小标题');
  }
  check(local.includes('--card-shadow: none;') && local.includes('filter:drop-shadow(0 0 .6px rgba(46,41,38,.2))}')
    && /--modal-shadow: 0 18px 40px/.test(local) && /--receipt-shadow: 0 1px 2px/.test(local), '页面卡片没有阴影，交通票只留细轮廓，浮层和小票保留阴影');
  check(client.includes('[...listed.filter(item => !state.checked.includes(item.id)), ...listed.filter(item => state.checked.includes(item.id))]')
    && client.includes('slideRows(before);') && client.includes("matchMedia('(prefers-reduced-motion: reduce)')"), '个人清单未勾选的排在前面（编辑时顺序相同），勾选后平滑移动');
  check(/\.packing-item\{display:flex;align-items:center;justify-content:space-between;gap:8px\}/.test(local) && /\.packing-add\{padding-top:12px\}/.test(local)
    && /\.packing-empty\{min-height:48px;display:flex;align-items:center\}/.test(local) && /min-width:0;min-height:48px;padding:6px 0;cursor:pointer\}/.test(local), '个人清单不画分隔线，每行高 48px');
  // 完整账单：出票口、悬浮返回和导出，总金额卡不再有箭头
  check(!local.includes('trip-total-arrow') && !local.includes('expenseTripTotal') && local.includes('<button class="trip-total-title" id="expenseBillOpenBtn" type="button">完整账单</button>') && local.includes('<span class="trip-total-go" aria-hidden="true"></span>') && local.includes('<div class="bill-print"><div class="bill-slot"')
    && /<div class="bill-fab">[\s\S]*?data-export="png"[\s\S]*?data-export="xlsx"[\s\S]*?id="billBackBtn"[\s\S]*?id="billExportBtn"/.test(local), '账单出票口、右下悬浮返回与导出');
  const totalCard = local.match(/<div class="trip-total-card">[\s\S]*?<div class="trip-total-details" id="ledgerStorageDetails" hidden><\/div>\s*<\/div>/)?.[0] ?? '';
  check(/id="expenseBillOpenBtn"[^>]*>完整账单<\/button>[\s\S]*?id="ledgerStorageHelp"[^>]*aria-controls="ledgerStorageDetails" aria-expanded="false"/.test(totalCard)
    && /key: 'cloud', name: '云端账单'[\s\S]*?note: `离线时：[\s\S]*?key: 'local', name: '仅此浏览器'/.test(client) && !client.includes('同步暂不可用')
    && client.includes("state === 'offline' ? label + ' · 离线' : label") && client.includes("state === 'offline' ? '当前 · 离线' : '当前'")
    && client.includes("renderStorage({ online: 'cloud', local: 'local' }[data.mode] || '')") && client.includes("renderStorage(message ? 'offline' : 'cloud')")
    && client.includes('个人开销只存在当前浏览器'), '完整账单入口有存储状态，问号展开云端和本机两种的对比，离线算云端账单的一种情况');
  check(/\.trip-total-help span\{display:grid;place-items:center;width:14px;height:14px;[^}]*font-size:10px/.test(local) && /\.trip-total-help\{[^}]*width:32px;height:32px;margin:-8px 0 -8px -6px;[^}]*color:var\(--muted\)/.test(local)
    && !local.includes('.trip-total-help[aria-expanded="true"]'), '存储说明的问号 14px，和文字同色、贴近文字，点按区域不撑高这一行');
  const gallery = await readFile(join(out, 'gallery.html'), 'utf8');
  check(gallery.includes("copy('.bill-print',true)") && gallery.includes('重新出票') && gallery.includes("copy('.bill-fab')") && gallery.includes('billPng().then'), '组件库展示出票口、悬浮按钮和 PNG 长图');
  // Excel 导出：在 Node 里跑浏览器端的 xlsx 生成代码，检查 zip 结构、CRC、转义和合计行
  const xlsxSource = client.slice(client.indexOf('  const crcTable'), client.indexOf('  async function exportBill'));
  const sampleRows = [
    { name: '午饭 <&"', category: '餐饮', cents: 12850, day: { date: '1/1 周五', label: 'D1', city: '暹罗' } },
    { name: '机票', category: '交通', cents: 135600, day: { date: '1/1 周五', label: 'D1', city: '暹罗' } }];
  const billXlsx = new Function('data', 'groupedRows', 'sum', xlsxSource + '; return billXlsx;')(
    { trip: { currency: 'CNY' } }, () => sampleRows, rows => rows.reduce((t, r) => t + r.cents, 0));
  const zipBytes = Buffer.from(await billXlsx().arrayBuffer());
  const entries = {};
  for (let at = 0; zipBytes.readUInt32LE(at) === 0x04034b50;) {
    const size = zipBytes.readUInt32LE(at + 18), nameLength = zipBytes.readUInt16LE(at + 26);
    const name = zipBytes.toString('utf8', at + 30, at + 30 + nameLength);
    const body = zipBytes.subarray(at + 30 + nameLength, at + 30 + nameLength + size);
    entries[name] = { crc: zipBytes.readUInt32LE(at + 14), text: body.toString('utf8'), body };
    at += 30 + nameLength + size;
  }
  const { crc32 } = await import('node:zlib');
  check(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml'].every(n => entries[n])
    && (!crc32 || Object.values(entries).every(e => crc32(e.body) === e.crc)), 'Excel 导出是完整的 xlsx 包');
  const sheet = entries['xl/worksheets/sheet1.xml'].text;
  check(sheet.includes('<t>午饭 &lt;&amp;&quot;</t>') && sheet.includes('<v>128.5</v>') && /<row r="4">.*?<t>合计<\/t>.*?<v>1484.5<\/v>/.test(sheet), 'Excel 每笔一行、转义并带合计');
  {
    const fx = new Function('data', 'groupedRows', 'sum', xlsxSource + '; return billXlsx;')(
      { trip: { currency: 'CNY' } }, () => [{ ...sampleRows[0], currency: 'THB', original: 64250, rate: 0.2 }, sampleRows[1]], rows => rows.reduce((t, r) => t + r.cents, 0));
    const bytes = Buffer.from(await fx().arrayBuffer()).toString('utf8');
    check(bytes.includes('<t>原币种</t>') && bytes.includes('<t>原金额</t>') && bytes.includes('<t>THB</t>') && bytes.includes('<v>642.5</v>'), 'Excel 外币账目带原币种和原金额');
  }
  // 多人账单：成员名单校验、结算算法（均摊、零头、最少转账、未指定记账人）
  {
    let bad = '';
    try { await buildTrip('one-member', { ...noPhotos, members: ['Ron'] }); } catch (error) { bad = String(error.stderr); }
    check(/members 至少填两个人/.test(bad) && (await buildTrip('members', { ...noPhotos, members: ['Alice', 'Ron', 'Jack'] })).includes('"members":["Alice","Ron","Jack"]'), '成员名单校验并写入网页');
    const body = client.slice(client.indexOf('  function settlement(rows) {'), client.indexOf('  function renderTotals() {'));
    const settle = (names, rows) => new Function('members', 'sum', body + '; return settlement;')(names, list => list.reduce((t, r) => t + r.cents, 0))(rows);
    const r1 = settle(['A', 'B', 'C', 'D'], [{ cents: 36000, by: 'B' }, { cents: 20000, by: 'C' }, { cents: 8000, personal: true }]);
    check(r1.total === 56000 && r1.people.every(p => p.share === 14000) && r1.people.find(p => p.name === 'B').net === 22000
      && JSON.stringify(r1.transfers) === JSON.stringify([{ from: 'A', to: 'B', cents: 14000 }, { from: 'D', to: 'B', cents: 8000 }, { from: 'D', to: 'C', cents: 6000 }]), '全员均摊与转账建议，个人账目不参与');
    const r2 = settle(['A', 'B', 'C'], [{ cents: 10000, by: 'A' }, { cents: 500, by: 'X' }]);
    check(r2.people.map(p => p.share).join() === '3500,3500,3500' && r2.unassigned === 1
      && settle(['A', 'B', 'C'], [{ cents: 100, by: 'A' }]).people.map(p => p.share).join() === '34,33,33', '按分取整零头补给前面的人，提示未指定记账人');
    check(/id="expenseLockWho"/.test(local) && /id="expenseWho"/.test(local) && /name="expenseOwner" value="shared"/.test(local) && local.includes('<div id="billSettle"></div>')
      && client.includes("const multi = members.length >= 2 && data.mode !== 'local';"), '你是谁、全员或个人、全员结算都在页面上，本地版不开启');
  }
  check(/<div class="expense-modal-backdrop sheet is-hidden" id="expenseModalBackdrop">/.test(local) && /<div class="expense-modal-backdrop sheet is-hidden" id="mapPicker">/.test(local)
    && /\.expense-modal-backdrop\.sheet\{place-items:end stretch/.test(local) && client.includes('function liftSheets('), '记一笔和选地图在手机上从底部弹出，键盘弹出时上移');
  check(/<button class="expense-modal-back" id="expenseBackBtn"[\s\S]*?<h3 id="expenseModalTitle">记一笔<\/h3><p id="expenseModalDate"><\/p><button class="expense-modal-delete" id="expenseDeleteBtn"[\s\S]*?<button class="expense-modal-close" id="expenseCancelBtn" type="button" aria-label="关闭"><svg class="line-icon"[^>]*><path d="M6 6l12 12M18 6 6 18"\/><\/svg><\/button><\/div>/.test(local)
    && /\.add-sheet\.is-editing \.expense-modal-head h3,\.add-sheet\.is-editing \.expense-modal-close,\.add-sheet\.is-editing \.key-more\{display:none\}/.test(local)
    && /<button class="key key-done" type="submit" value="done">完成<\/button>[\s\S]*?<button class="key key-more" id="expenseAddMoreBtn" type="submit" value="more">再记一笔<\/button><\/div><\/form>/.test(local)
    && client.includes("event.submitter?.value === 'more'"), '记一笔右上角关闭，键盘里有完成和再记一笔，回车是完成');
  {
    const liftSource = client.slice(client.indexOf('  function liftSheets()'), client.indexOf("  window.addEventListener('resize', liftSheets)"));
    const viewport = { height: 410, offsetTop: 106 };
    const style = new Map();
    const classes = new Map();
    const liftSheets = new Function('window', 'document', 'requestAnimationFrame', 'keepExpenseFieldVisible', liftSource + '\nreturn liftSheets;')(
      { innerHeight: 852, visualViewport: viewport }, { documentElement: { style: { setProperty: style.set.bind(style) }, classList: { toggle: classes.set.bind(classes) } } }, () => {}, () => {});
    liftSheets();
    const normal = style.get('--sheet-viewport-top') === '106px' && style.get('--sheet-viewport-height') === '410px' && !classes.get('expense-sheet-compact');
    viewport.height = 265;
    liftSheets();
    check(normal && classes.get('expense-sheet-compact')
      && /:is\(#expenseModalBackdrop,#itineraryBackdrop\) \.expense-form-fields\{[^}]*overflow-y:auto/.test(local)
      && /<div class="expense-modal-head">[\s\S]*?<div class="expense-form-fields">[\s\S]*?id="expenseOwnerField"[\s\S]*?<\/div><\/div><\/div><div class="add-amount"[\s\S]*?<\/div><\/div><div class="expense-modal-actions keypad"/.test(local),
    '记一笔和行程卡片以键盘上方的可见区域为准，表单独立滚动');
  }
  {
    // 记一笔用页面自带的数字键盘：金额支持加号累加，打开时不聚焦文字输入框
    check(/<div class="expense-modal-actions keypad" role="group" aria-label="金额键盘">/.test(local) && /<input type="hidden" id="expenseNewCost">/.test(local)
      && /<input id="expenseItem"[^>]*placeholder="例如：午饭、打车、门票"[^>]*autocomplete="off"/.test(local) && local.includes('<span>全员均摊<b id="expenseShareEach"></b></span>')
      && client.includes(`input[name="expenseNewCategory"]:checked'));`), '金额用自带键盘，项目和归属在同一张小卡片里');
    const body = client.slice(client.indexOf('  function amountTotal(expr) {'), client.indexOf('  // Currency the amount is typed in'));
    const total = new Function('parseAmount', body + '; return amountTotal;')(text => /^\d+(?:\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : null);
    check(total('45+83') === 12800 && total('30.5+') === 3050 && total('12.') === 1200 && total('') === 0 && total('9999999+1') === null, '键盘金额：加号累加、末尾小数点和加号可忽略、超出上限无效');
  }
  // 币种：结账货币加当地货币，外币账目按记账时的汇率折算
  {
    const thb = await buildTrip('thb', { ...noPhotos, currency: 'CNY', localCurrency: 'THB', exchangeRate: 0.2, rateDate: '2026-11-27' });
    check(thb.includes('"currency":"CNY"') && thb.includes('"localCurrency":"THB","exchangeRate":0.2,"rateDate":"2026-11-27"'), '当地货币和汇率写入网页');
    let bad = '';
    try { await buildTrip('no-rate', { ...noPhotos, localCurrency: 'THB' }); } catch (error) { bad = String(error.stderr); }
    check(/请填写 exchangeRate/.test(bad) && local.includes('"localCurrency":"CNY","exchangeRate":1'), '缺汇率时报错，同币种不需要汇率');
    check(/<button class="add-currency" id="expenseCurrency" type="button"><\/button>/.test(local) && local.includes('<p class="bill-rate" id="billRate" hidden></p>')
      && client.includes("return { cents: settled(cents), currency: entryCurrency, original: cents, rate: entryRate() };")
      && client.includes("return editing?.currency === entryCurrency && editing.rate ? editing.rate : tripRate;"), '记一笔可切换币种，外币按记账时的汇率折算');
    const site = await readFile(join(out, 'cf/worker/index.js'), 'utf8');
    check(site.includes("Object.assign(clean, { currency: row.currency, original: row.original, rate: row.rate })"), '共享账单保留原币种、原金额和汇率');
  }
  // 账单模块：可以关闭，关闭后只有每日行程和个人清单
  {
    const off = await buildTrip('no-ledger', { ...noPhotos, ledger: false, members: ['Ron', 'Alice'] });
    check(off.includes('"ledger":false') && off.includes('"members":[]') && local.includes('"ledger":true')
      && client.includes("document.getElementById('expenseModeTab')?.remove();") && /\.mode-tabs\.no-ledger\[data-active="packing"\]\{--mode-index:1\}/.test(off), '关闭账单时去掉旅行费用栏目，忽略多人名单');
    let bad = '';
    try { await buildTrip('bad-ledger', { ...noPhotos, ledger: 'no' }); } catch (error) { bad = String(error.stderr); }
    const skill = await readFile(join(root, 'SKILL.md'), 'utf8');
    const ledgerStep = skill.split('### 账单问卷')[1]?.split('### 写进行程资料')[0] || '';
    const modeQuestion = ledgerStep.split('**你想怎么记账？**')[1]?.split('**账单最后用什么货币结算？**')[0] || '';
    check(/ledger 只能是 true 或 false/.test(bad) && ledgerStep.includes('**要在攻略里记账吗？**')
      && ledgerStep.includes('B. 不用，只要行程和清单') && modeQuestion.includes('A. 只有我自己记')
      && modeQuestion.includes('B. 同行人一起记一本账，不做 AA') && modeQuestion.includes('C. 同行人一起记，自动 AA 结算')
      && ledgerStep.includes('**参与记账的成员怎么称呼？**') && skill.includes('`"split": false`'), '账单开关和三种记法分开提问，账单字段只接受布尔值');
    // Each question lists its choices; the currency one once lost its list and agents stopped offering options.
    const currencyQuestion = ledgerStep.split('**账单最后用什么货币结算？**')[1]?.split('**参与记账的成员怎么称呼？**')[0] || '';
    check(['A. 人民币', 'B. 当地货币', 'C. 美元', 'D. 其他'].every(option => currencyQuestion.includes('   - ' + option)), '结算货币题列出四个选项');
    const membersQuestion = ledgerStep.split('**参与记账的成员怎么称呼？**')[1] || '';
    check(membersQuestion.includes('「你是谁」') && membersQuestion.includes('区分各自的私人账单'), '成员称呼题说明用来区分各自的私人账单');
  }
  {
    const oneBook = await buildTrip('one-book', { ...noPhotos, members: ['Ron', 'Alice'], split: false });
    let bad = '';
    try { await buildTrip('bad-split', { ...noPhotos, split: 'no' }); } catch (error) { bad = String(error.stderr); }
    check(oneBook.includes('"members":["Ron","Alice"],"split":false') && /split 只能是 true 或 false/.test(bad)
      && client.includes("const splitOn = multi && data.trip.split !== false;") && client.includes('function loggerLines(rows)')
      && client.includes("if (!multi || !me) return shared;"), '多人一本账不分摊：标记账人、不算 AA，也能记个人开销');
    // 服务端：一个人记的站点接受自定义分类（带图标），多人站点的全员账只收预设分类
    const workerFor = async (name, trip) => {
      await writeFile(join(out, name + '.json'), JSON.stringify(trip));
      execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(out, name + '.json'), '--cloudflare', join(out, name)], { stdio: 'pipe' });
      return (await import(join(out, name, 'worker/index.js') + '?t=' + Date.now())).default;
    };
    const db = { prepare: sql => ({ bind: (...args) => ({ first: async () => sql.includes('INSERT INTO expense_days') ? { revision: 1, rows_json: '[' + args[1] + ']' } : null }) }) };
    const env = { EXPENSE_SESSION_KEY: 'k'.repeat(40), EXPENSE_PASSPHRASE: 'test-passphrase-123', DB: db };
    const post = async (worker, row) => {
      const headers = { 'content-type': 'application/json', origin: 'https://trip.test' };
      const unlocked = await worker.fetch(new Request('https://trip.test/api/unlock', { method: 'POST', headers, body: JSON.stringify({ passphrase: env.EXPENSE_PASSPHRASE }) }), env);
      const cookie = (unlocked.headers.get('set-cookie') || '').split(';')[0];
      const response = await worker.fetch(new Request('https://trip.test/api/expenses', { method: 'POST', headers: { ...headers, cookie },
        body: JSON.stringify({ dayId: example.days[0].id, row: { id: 'a'.repeat(32), name: '去机场', cents: 5000, ...row } }) }), env);
      return { status: response.status, body: await response.json() };
    };
    const solo = await workerFor('solo-cf', noPhotos), group = await workerFor('group-cf', { ...noPhotos, members: ['Ron', 'Alice'], split: false });
    const kept = await post(solo, { category: '机票', icon: 'flight' });
    check(kept.status === 201 && kept.body.day.rows[0].category === '机票' && kept.body.day.rows[0].icon === 'flight'
      && (await post(solo, { category: '机票', icon: 'rocket' })).status === 400 && (await post(solo, { category: '太长的名字了', icon: 'flight' })).status === 400
      && (await post(solo, { category: '餐饮', icon: 'flight' })).body.day.rows[0].icon === undefined
      && (await post(group, { category: '机票', icon: 'flight' })).status === 400 && (await post(group, { category: '餐饮' })).status === 201,
      '一个人记的站点收自定义分类和图标，多人站点的全员账只收预设分类');
    const workerIcons = (await readFile(join(root, 'assets/site-worker.mjs'), 'utf8')).match(/const customIcons = new Set\((\[[^\]]+\])/)[1];
    const clientIcons = client.match(/const customIcons = (\[[^\]]+\]);/)[1];
    check(JSON.stringify(JSON.parse(workerIcons.replaceAll("'", '"'))) === JSON.stringify(JSON.parse(clientIcons.replaceAll("'", '"'))), '网页和服务端的自定义图标一致');
  }
  // 完整账单：标题用行程标题，页脚只写日期；明细在前（AA 时分全员账单和个人账单），结算在后、默认收起
  {
    check(local.includes(`<div class="bill-top"><h2>${example.title}</h2><p>完整账单</p></div><div class="bill-totals" id="billTotals"></div>`)
      && /<div class="bill-footer">[^<]+<\/div>/.test(local) && /<div id="billContent"><\/div><div id="billSettle"><\/div>/.test(local)
      && client.includes('let settleOpen = false;') && client.includes('aria-expanded="${settleOpen}"') && client.includes("'.bill-settle-toggle'"), '账单标题用行程标题、页脚只写日期、结算排在明细后面且默认收起');
    const totalsSource = client.slice(client.indexOf('  function billTotals(rows) {'), client.indexOf('  // Part two, folded'));
    const totals = (multi, me, rows) => new Function('multi', 'me', 'sum', totalsSource + '; return billTotals;')(multi, me, list => list.reduce((t, r) => t + r.cents, 0))(rows);
    const rows = [{ cents: 11800 }, { cents: 30000, personal: true }];
    check(JSON.stringify(totals(true, 'Ron', rows)) === JSON.stringify([{ label: '全员账单', cents: 11800 }, { label: '个人账单', cents: 30000 }])
      && JSON.stringify(totals(false, '', [{ cents: 11800 }])) === JSON.stringify([{ label: '全程总金额', cents: 11800 }])
      && client.includes("{ title: '全员账单', rows: rows.filter(row => !row.personal) }, { title: '个人账单', rows: rows.filter(row => row.personal) }"), '多人账本（AA 和一本账）分开显示全员和个人合计，明细分两部分');
    const formatSource = client.slice(client.indexOf('  function currencyFormat(code) {'), client.indexOf('  // Multi-person ledger (online versions only)'));
    const fmt = code => new Function(formatSource + '; return currencyFormat;')()(code).format(118);
    check(fmt('USD') === '$118' && fmt('CNY') === '¥118' && fmt('HKD') === 'HK$118' && fmt('JPY') === 'JP¥118' && fmt('THB') === '฿118' && fmt('EUR') === '€118', '只有美元写 $、人民币写 ¥，其他货币写全称号');
  }
  // 导航地图：按地区提供可选地图，首次点导航时选择，底部可更换
  {
    check(local.includes('"maps":{"region":"overseas","apps":["google","apple"],"city":""}') && /id="mapPicker"/.test(local) && /id="mapPrefChange"/.test(local), '海外行程默认提供 Google 和 Apple，页面有选择弹窗和更换入口');
    const domestic = await buildTrip('domestic', { ...noPhotos, maps: { region: 'domestic', city: '上海' } });
    check(domestic.includes('"maps":{"region":"domestic","apps":["amap","baidu","apple","google"],"city":"上海"}'), '国内行程提供高德、百度、Apple、Google');
    let bad = '';
    try { await buildTrip('bad-map', { ...noPhotos, maps: { region: 'moon' } }); } catch (error) { bad = String(error.stderr); }
    check(/maps\.region 只能是/.test(bad), '未知地区构建时报错');
    const body = client.slice(client.indexOf('  function navigationUrl('), client.indexOf('  function navAttributes('));
    const url = (app, city = '') => new Function('data', 'mapApp', 'mapApps', body + '; return navigationUrl;')({ trip: { maps: { city } } }, '', ['google'])({ travelMode: 'walking' }, '上海 武康大楼', app);
    check(url('google').startsWith('https://www.google.com/maps/dir/?api=1&destination=') && url('apple').includes('daddr=') && url('apple').endsWith('dirflg=w')
      && url('amap', '上海').startsWith('https://uri.amap.com/search?keyword=') && url('amap', '上海').includes('city=')
      && url('baidu', '上海').includes('region=%E4%B8%8A%E6%B5%B7') && url('baidu').includes('region=%E5%85%A8%E5%9B%BD'), '四个地图的导航链接都带上关键词');
  }
  // 交通卡：四种方式的填充图标，到场提醒写成「建议 … 到机场/车站/码头」，未知方式构建时报错
  const modes = block('transportModes');
  check(['flight', 'train', 'ship', 'bus', 'car'].every(m => new RegExp('^\\s*' + m + ': \\{ place: ', 'm').test(modes)) && modes.includes("car: { place: '上车点' }")
    && client.includes('建议 ${html(arrivalTime)} 到${transportModes[transport].place}') && !client.includes('提前到场'), '交通卡五种方式和到场建议文案');
  check(local.includes('<span class="flight-line"') && !local.includes('flight-arc"') && /--flight-stub-bg:/.test(local) && /:root \.flight-meta\{[^}]*background:var\(--flight-stub-bg\)/.test(local), '路线为两端圆点的直线，提示放在浅蓝票根里');
  const train = { ...noPhotos, days: noPhotos.days.map((d, i) => i ? d : { ...d, flight: { ...example.days.find(x => x.flight).flight, mode: 'train' } }) };
  check((await buildTrip('train', train)).includes('"mode":"train"'), '高铁行程可以构建');
  let badMode = '';
  try { await buildTrip('bad-mode', { ...train, days: train.days.map((d, i) => i ? d : { ...d, flight: { ...d.flight, mode: 'rocket' } }) }); }
  catch (error) { badMode = String(error.stderr || error.message); }
  check(/mode 只能是/.test(badMode), '未知交通方式构建时报错');
  {
    // Each transport picture is a small file in assets/transport-icons, carried inline so every host shows it.
    const files = await Promise.all(['flight', 'train', 'ship', 'bus', 'car'].map(m => readFile(join(root, 'assets/transport-icons', m + '.webp'))));
    const built = await buildTrip('car', { ...train, days: train.days.map((d, i) => i ? d : { ...d, flight: { ...d.flight, mode: 'car' } }) });
    check(files.every(bytes => bytes.length > 0 && bytes.length < 8 * 1024 && bytes.subarray(8, 12).toString() === 'WEBP')
      && files.every(bytes => built.includes('url("data:image/webp;base64,' + bytes.toString('base64') + '")'))
      && !built.includes('url("transport-icons/') && built.includes('"mode":"car"')
      && client.includes('<span class="transport-icon" data-mode="${name}" aria-hidden="true"></span>'), '交通卡五张小图内嵌进页面，轿车行程可以构建');
  }
  // A day note can carry the official booking page; only full https links are accepted.
  check(local.includes('"https://www.thesphere.com/"') && client.includes("<li${booking ? ' class=\"has-booking\"' : ''}>") && client.includes('class="note-booking" href="${html(booking)}" target="_blank" rel="noopener noreferrer"')
    && client.includes('官方订票') && client.includes('<div>${html(detail)}</div>'), '当日提示可带官方订票链接，新窗口打开；提示里不放导航');
  check(/\.note-booking\{[^}]*color:var\(--nav-ink[^}]*\}/.test(local) && !/note-booking>span\{[^}]*background/.test(local), '官方订票是纯文字链接，不用胶囊');
  let badLink = '';
  try { await buildTrip('bad-link', { ...train, days: train.days.map((d, i) => i ? d : { ...d, notes: [['门票', '官网订票', 'ticket', 'http://example.com/']] }) }); }
  catch (error) { badLink = String(error.stderr || error.message); }
  check(/订票链接 必须是 https/.test(badLink), '订票链接不是 https 时构建报错');
  check(client.includes(`aria-label="删除 \${html(item.name)}">\${lineIcon('trash')}</button>`) && /\.packing-delete \.line-icon\{[^}]*background:#FBE9E5/.test(local), '个人清单删除按钮和账单一样用垃圾桶图标');
  // 封面署名显示在封面角落
  await writeFile(join(out, 'credit.json'), JSON.stringify({ ...noPhotos, coverCredit: '照片：测试 · CC BY 2.0' }));
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(out, 'credit.json'), '--local', join(out, 'credit.html'), '--cover', join(root, 'assets/photos/malibu.jpg')], { stdio: 'pipe' });
  const credited = await readFile(join(out, 'credit.html'), 'utf8');
  check(credited.includes('--cover:url("data:image/jpeg;base64,') && credited.includes('<div class="cover-credit">照片：测试 · CC BY 2.0</div>'), '封面和封面署名');
  check(credited.includes('<meta name="theme-color" content="#2E2926">') && credited.includes(':root{--status-tint:#2E2926}')
    && (await buildTrip('no-cover', noPhotos)).includes('<meta name="theme-color" content="#797B70">') && client.includes('function tintStatusBarFromCover('), '状态栏跟封面同色，不用页面底色');
  check(local.includes('<meta name="apple-mobile-web-app-capable" content="yes">') && local.includes('<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
    && /\.day-nav\{position:sticky;top:var\(--safe-top\)/.test(local) && /padding:calc\(44px \+ var\(--safe-top\)\)/.test(local) && client.includes('function navTopInset('), '添加到主屏幕后全屏，封面铺到状态栏后面');
  const { theme, ...noTheme } = noPhotos;
  check(await buildTrip('old-theme', { ...noPhotos, theme: 'classic' }) === await buildTrip('no-theme', noTheme), '旧主题名自动改用笔记风格');
  {
    // Users see the skill as tripfreely; the zip folder must carry the same name so it installs without renaming.
    const skillHead = await readFile(join(root, 'SKILL.md'), 'utf8');
    const release = await readFile(join(root, 'tools/release.mjs'), 'utf8');
    check(/^---\nname: tripfreely\n/.test(skillHead) && release.includes("const PREFIX = 'tripfreely/';")
      && release.includes('const zipName = version => `Tripfreely-${version}.zip`;'), 'skill 名、zip 里的文件夹和 zip 文件名都用 Tripfreely');
  }
  console.log(ok + ' checks passed');
} finally {
  await rm(out, { recursive: true, force: true });
}
