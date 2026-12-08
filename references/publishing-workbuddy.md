# 发布到 WorkBuddy（原生托管 + 云服务）

当前环境有 `workbuddy_sites_deploy` 工具时读这份。WorkBuddy 是单独的一条路：不用 Skill 自带的 Worker 和 D1，而是 WorkBuddy 原生托管加云数据库，旅行口令的保护方式也和其他平台不同（见下面「口令的限制」）。其他环境仍按 SKILL.md 的顺序选择平台。

本文供在 WorkBuddy 环境里交付攻略的 agent 使用。覆盖两条路径：只发可浏览的静态版，以及开通云服务后带共享账单和在线改行程的完整版。两者共用同一个在线链接，先发静态版再升级成完整版时链接不变。

每位创建者用自己账号里的应用发布。口令由创建者本人设置，创建者私下把链接和口令发给同行人。

## 口令的限制（发布前必须告诉创建者）

WorkBuddy 完整版没有服务端代码，旅行口令在浏览器里核对，只是界面上的一道门槛：

- 网页里带着连接云数据库的公开配置。懂技术的人拿到链接，可以绕过口令直接读写账单和网页上的行程。
- 口令的加盐哈希可以被读取。口令太短或太常见时，可能被离线猜出来。

所以口令能防同行人误改，不能防有心人。首次发布完整版前，用一句话告诉创建者：「WorkBuddy 版的口令只防误操作，拿到链接的人在技术上能读写账单；需要更严格的保护，可以改用 Cloudflare 发布。」创建者确认后再继续。交付时也不要说账单「受口令保护」。

## 一、能力边界

先分清当前环境能做什么，避免发一个功能跑不起来的版本。

| 能力 | 工具 | 提供什么 | 不提供什么 |
|---|---|---|---|
| 原生托管 | `workbuddy_sites_deploy` | HTTPS 分享链接、静态文件托管、可绑定到已有应用（`appId`） | 数据库、服务端接口、服务端口令校验 |
| 云服务 | `workbuddy_cloud_service` | 为应用开通云数据库，返回 `publicConfig` | 自动部署网页、自动建表写数据 |
| 数据库操作 | `mcp__genie-baas__workbuddy_cloudservice_db_*` | 建表、改权限、读写行 | 前端代码改造 |

只有静态托管时：行程、导航、住宿、当日提示正常；账单和个人清单只存在各自浏览器，不共享；不能在线改行程。要多人共享账单和在线改行程，必须开云服务并接入云数据库。
完整版 = 原生托管发布页面 + 云数据库存数据 + 前端用官方 Cloud SDK 读写 + 口令校验。

## 二、探测环境

发布前先确认工具是否可用，并记下结论。

1. 查发布工具：`workbuddy_sites_deploy` 是否在可用工具里；它决定能否拿到分享链接。
2. 查云服务：`workbuddy_cloud_service` 和 `mcp__genie-baas__workbuddy_cloudservice_db_*` 是否可用。
3. 创建者需要更严格的口令保护，或明确要用 Cloudflare 时，另查 `node -v` 和 `npx wrangler whoami`，按 [通用发布流程](publishing-general.md) 的 Cloudflare 部分发布（Node 需 20+，未登录要创建者自己登录）。
4. 按用户选择走第三节或第四节。用户只要能看的浏览版走第三节；要共享账本或在线改行程走第四节。用户已授权「直接发布」时不必再问授权，但仍要确认发布形态。

## 三、首次发布：静态浏览版

适合先拿到链接让同行人看行程，记账各管各的。

1. 用 `scripts/build.mjs` 生成自包含 HTML：`node "<skill>/scripts/build.mjs" trip.json --local guide.html --cover cover.jpg`。检查三个栏目、导航、住宿、封面在手机和桌面下正常。
2. 准备发布目录 `<旅行目录>/publish/workbuddy/site/`：放入 `index.html`（`guide.html` 的副本）和 Skill 自带的 `assets/home-screen-guide.png`，完整版再加 SDK 文件（第四节第 4 步）。入口文件名必须是 `index.html`。**这个目录只放这几个文件**：重新发布不会删除线上的旧文件（见「坑点与规则」），`trip.json`、`published.json`、草稿和测试文件放进来过一次，就会一直能被访问。
3. 调 `workbuddy_sites_deploy`：

   ```
   directory: <发布目录绝对路径>
   language: "static"
   entryHtml: "index.html"
   userAskedToPublish: true
   appName: "<攻略标题>"
   domainPrefix: "<英文短名，如 kyoto-spring-guide>"
   ```

   记下返回的链接和 `sharecode`（10 位左右的字母数字）。**交给同行人的链接必须带 `?sharecode=<sharecode>`**：不带会返回 403，带上后不用登录、不用 WorkBuddy 账号就能打开。

4. 核验：`curl -s -o /dev/null -w "%{http_code}" "<带 sharecode 的链接>"` 应为 200，并 grep 出标题和三个栏目名。**主屏幕图卡直链要带分享码**：`https://<域名>/home-screen-guide.png?sharecode=<sharecode>`，不带会返回 403。
5. 把带 sharecode 的链接写进 `trip.json` 的 `url`，并在 `<旅行目录>/publish/workbuddy/published.json` 记下 `{"platform": "workbuddy", "url": "...", "sharecode": "...", "appId": "...", "publishedAt": "YYYY-MM-DD"}`（这个文件放在 `site/` 外面，不随网页发布）。按 [SKILL.md 的发布后说明](../SKILL.md#给用户的发布前后说明)交付，明确告知账单仅存在各自浏览器、同行人各自记账。
6. 以后升级成完整版时，重新发布同一个链接（见第四节第 5 步），不要另发新链接。

## 四、开通云服务并接入完整版

### 1. 开通（inspect → activate）

1. 调 `workbuddy_cloud_service`，`action: "inspect"`，看会话里有哪些应用。只有本攻略一个应用时直接复用；多个时按工具要求让用户选。
2. 调 `action: "activate"`，`applicationMode: "reuse"`，传 `applicationId` 和一句 `intent`（如「同行人共享账单」）。**这一步会弹出受信任的 WorkBuddy 确认框，由用户亲自确认**，agent 不要替用户点，也不要因为用户说「你来定」就跳过。返回 `activated`、`billingStatus: normal`、`provisionStatus: assigned` 即成功。确认框每个应用只弹一次，之后复用同一个应用不会再弹。
3. 保存返回的 `publicConfig`：`endpoint`、`publishableKey`、`oauthRelayBaseUrl`、`applicationId`。这些值要写进前端，从 `publicConfig` 取，不要猜、不要从 `window.location` 或环境变量拼。

### 2. 建表与权限

用 `mcp__genie-baas__workbuddy_cloudservice_db_exec_sql` 执行，`applicationId` 用上一步的值。两张表分别存共享文档和口令配置。

```sql
CREATE TABLE trip_docs (
  trip_id TEXT NOT NULL,
  doc_key TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (trip_id, doc_key)
);

CREATE TABLE trip_config (
  trip_id TEXT PRIMARY KEY,
  pass_salt TEXT NOT NULL,
  pass_hash TEXT NOT NULL
);
```

`trip_docs` 用 `revision` 做乐观锁，两人同时改时由前端比对版本号，冲突则提示刷新重试。两张表都要开行级安全并限定本行程：

```sql
ALTER TABLE trip_docs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.trip_docs TO authenticated, anon;
CREATE POLICY trip_docs_read   ON trip_docs FOR SELECT TO authenticated, anon USING (trip_id = '<trip.id>');
CREATE POLICY trip_docs_insert ON trip_docs FOR INSERT TO authenticated, anon WITH CHECK (trip_id = '<trip.id>');
CREATE POLICY trip_docs_update ON trip_docs FOR UPDATE TO authenticated, anon
  USING (trip_id = '<trip.id>') WITH CHECK (trip_id = '<trip.id>');

ALTER TABLE trip_config ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.trip_config TO authenticated, anon;
CREATE POLICY trip_config_read ON trip_config FOR SELECT TO authenticated, anon USING (trip_id = '<trip.id>');
```

写入两行初始文档（账单和行程各一行）：

```sql
INSERT INTO trip_docs (trip_id, doc_key, revision, data) VALUES
  ('<trip.id>', 'expenses', 0, '{}'::jsonb),
  ('<trip.id>', 'itinerary', 0, '{}'::jsonb);
```

把 `<trip.id>` 换成 `trip.json` 里的 `id`。建完用 `db_list_tables`、`db_list_rls` 和一条 `SELECT` 确认表和策略都在、数据能读。

### 3. 写入旅行口令

口令由创建者本人设置，至少 12 个字符。**不要随机代设，不要让创建者把明文发到聊天，也不要写进代码或文件**。请创建者在自己电脑的终端运行下面这条命令，按提示输入口令（输入的内容不会进命令历史），再把输出的那一行 `{"salt":…,"hash":…}` 发回来：

```bash
node -e "const c=require('crypto');const r=require('readline').createInterface({input:process.stdin,output:process.stderr});r.question('旅行口令（至少 12 个字符）：',p=>{r.close();if([...p].length<12){console.error('口令太短，请重新运行');process.exit(1)}const salt=c.randomBytes(16).toString('hex');console.log(JSON.stringify({salt,hash:c.createHash('sha256').update(p+salt).digest('hex')}))})"
```

拿到 salt 和 hash 后写入配置表（前端只拿哈希比对，服务端不存明文）：

```sql
INSERT INTO trip_config (trip_id, pass_salt, pass_hash)
VALUES ('<trip.id>', '<salt>', '<hash>');
```

口令只存在这一行哈希里。换口令时更新这一行的 `pass_salt` 和 `pass_hash` 即可，账单数据保留。

### 4. 注入 SDK 与云端桥接（三处补丁）

`build.mjs` 生成的是纯前端页面，默认用 `fetch('/api/...')` 调服务端。**用新版本 build.mjs 重新生成会冲掉这三处补丁，必须重新注入**，或保留一份已注入的成品，更新时只换数据。

**补丁 1：引入 SDK 并建客户端。** SDK 用固定版本 `0.1.4`，下载到发布目录、和页面同域加载（约 71 KB）。这样不依赖 jsdelivr（国内经常连不上），上游更新也不会弄坏已发布的攻略。同域加载已在 WorkBuddy 实测可用：

```bash
curl -fsSL "https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@0.1.4/lib/index.global.js" -o "<旅行目录>/publish/workbuddy/site/workbuddy-cloud-sdk.js"
```

在页面脚本前的 HTML 里加两行（`publicConfig` 的三个值来自第四节第 1 步）：

```html
<script src="workbuddy-cloud-sdk.js"></script>
<script id="cloud-config" type="application/json">{"endpoint":"<endpoint>","oauthRelayBaseUrl":"<oauthRelayBaseUrl>","publishableKey":"<publishableKey>"}</script>
```

在主脚本开头（`const data = ...` 之后）初始化，并告诉页面这是在线版：

```js
const cloudConfig = JSON.parse(byId('cloud-config').textContent);
const cloud = WorkBuddyCloud.createWorkBuddyCloud({
  endpoint: cloudConfig.endpoint,
  oauthRelayBaseUrl: cloudConfig.oauthRelayBaseUrl,
  publishableKey: cloudConfig.publishableKey,
});
data.mode = 'online';
```

`data.mode = 'online'` 会让完整账单显示「云端账单」；`local` 显示「仅此浏览器」。两者不能只改文案不改数据层。

**补丁 2：口令状态改为 90 天。** 找到 `isUnlocked` / `setUnlocked`，改成带时间戳的版本。打开账单会续期，过期要重新输入；旧设备已有的解锁标记下次用时补上时间戳，平滑过渡。

```js
const unlockAtKey = unlockedKey + ':at';
const unlockTtl = 90 * 24 * 60 * 60 * 1000;
function isUnlocked() {
  if (readStore(unlockedKey) !== '1') return false;
  const at = Number(readStore(unlockAtKey));
  if (!at) { writeStore(unlockAtKey, String(Date.now())); return true; }
  if (Date.now() - at > unlockTtl) { setUnlocked(false); return false; }
  return true;
}
function setUnlocked(value) {
  if (value) {
    localStorage.setItem(unlockedKey, '1');
    localStorage.setItem(unlockAtKey, String(Date.now()));
  } else {
    localStorage.removeItem(unlockedKey);
    localStorage.removeItem(unlockAtKey);
  }
}
```

**补丁 3：把 `api()` 换成云端桥接。** 用 `cloud.database.from(...)` 替换原来的 `fetch('/api/...')`，保持 `api(path, method, payload)` 的签名不变，页面其它代码不用动。四个函数覆盖：读文档、写文档（带 revision 乐观锁）、校验口令、路由各接口。

```js
const cloudTrip = data.trip.id;
function cloudError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
async function cloudDoc(key) {
  const { data: rows, error } = await cloud.database.from('trip_docs')
    .select('revision,data').eq('trip_id', cloudTrip).eq('doc_key', key).maybeSingle();
  if (error) throw cloudError(503, '云端连接失败，请稍后再试');
  return rows ? { revision: rows.revision, value: rows.data || {} } : { revision: 0, value: {} };
}
async function cloudSave(key, revision, value) {
  const { data: rows, error } = await cloud.database.from('trip_docs')
    .update({ revision: revision + 1, data: value })
    .eq('trip_id', cloudTrip).eq('doc_key', key).eq('revision', revision)
    .select();
  if (error) throw cloudError(503, '云端保存失败，请稍后再试');
  if (!rows || !rows.length) {
    const current = await cloudDoc(key);
    const conflict = cloudError(409, '云端内容刚被同行人更新，已刷新，请再试一次');
    conflict.day = current.value;
    throw conflict;
  }
  return { revision: rows[0].revision, value: rows[0].data };
}
async function cloudUnlock(passphrase) {
  const { data: config, error } = await cloud.database.from('trip_config')
    .select('pass_salt,pass_hash').eq('trip_id', cloudTrip).maybeSingle();
  if (error || !config) throw cloudError(503, '无法读取云端口令设置，请稍后再试');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(passphrase + config.pass_salt));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== config.pass_hash) throw cloudError(401, '旅行口令不正确');
  return {};
}
async function api(path, method = 'GET', payload) {
  try {
    if (path === '/api/unlock') return await cloudUnlock(payload?.passphrase || '');
    // 和其他平台一样：网页上改过的行程不用口令就能看，写入和看账要先解锁。
    if (path === '/api/itinerary' && method === 'GET') return { days: (await cloudDoc('itinerary')).value };
    if (!isUnlocked()) throw cloudError(401, '请输入旅行口令');
    if (path === '/api/expenses') {
      if (method === 'GET') return { ledger: (await cloudDoc('expenses')).value };
      const doc = await cloudDoc('expenses');
      const all = doc.value || {};
      const dayId = payload.dayId;
      const previous = all[dayId] || { revision: 0, rows: [] };
      let day;
      if (method === 'POST') {
        day = { revision: previous.revision + 1, rows: [...previous.rows, payload.row] };
      } else if (method === 'PUT') {
        if (payload.revision !== previous.revision) throw cloudError(409, '账单刚被同行人改过，已刷新，请再试一次');
        day = { revision: previous.revision + 1, rows: payload.rows };
      } else throw cloudError(405, '不支持的操作');
      const saved = await cloudSave('expenses', doc.revision, { ...all, [dayId]: day });
      return { day: saved.value[dayId] };
    }
    if (path.startsWith('/api/itinerary')) {
      const doc = await cloudDoc('itinerary');
      const all = doc.value || {};
      const dayId = payload.dayId;
      const built = days.find(item => item.id === dayId);
      const previous = all[dayId] || { revision: 0, items: builtItems(built) };
      let items = [...previous.items];
      if (path === '/api/itinerary/order' && method === 'PUT') {
        if (payload.revision !== previous.revision) throw cloudError(409, '行程刚被同行人改过，已刷新，请再试一次');
        const order = new Map(payload.order.map((id, index) => [id, index]));
        items = items.map((item, index) => ({ ...item, ...(payload.times?.[item.id] ? { time: payload.times[item.id] } : {}), _order: order.has(item.id) ? order.get(item.id) : index + 1000 }))
          .sort((a, b) => a._order - b._order).map(({ _order, ...item }) => item);
      } else if (path === '/api/itinerary' && method === 'POST') {
        const item = { ...payload.item, v: 1 };
        const at = payload.after ? items.findIndex(entry => entry.id === payload.after) : -1;
        items.splice(at < 0 ? items.length : at + 1, 0, item);
      } else if (path === '/api/itinerary' && method === 'PUT') {
        const index = items.findIndex(item => item.id === payload.id);
        if (index < 0) throw cloudError(404, '这条行程已经不存在');
        if (payload.delete) items.splice(index, 1);
        else {
          const old = items[index];
          const updated = { ...old, ...payload.item, v: (old.v || 1) + 1 };
          items.splice(index, 1, updated);
          if (payload.after) {
            const moved = items.splice(items.findIndex(item => item.id === updated.id), 1)[0];
            const at = items.findIndex(item => item.id === payload.after);
            items.splice(at < 0 ? items.length : at + 1, 0, moved);
          }
        }
      } else throw cloudError(405, '不支持的操作');
      const day = { revision: previous.revision + 1, items };
      const saved = await cloudSave('itinerary', doc.revision, { ...all, [dayId]: day });
      return { day: saved.value[dayId] };
    }
    throw cloudError(404, '未知操作');
  } catch (error) {
    if (error.status) throw error;
    throw cloudError(503, '网络异常，请联网后再试');
  }
}
```

`builtItems` 是页面里已有的「按 `trip.json` 生成初始行程」函数，补丁里直接复用，保证云端还没写过时显示的仍是行程资料里的内容。多人账本的个人开销、个人清单按原设计继续放各自浏览器，不进 `trip_docs`。

补丁依赖页面脚本里的 `byId`、`readStore`、`writeStore`、`days`、`builtItems`、`unlockedKey`、`isUnlocked`、`setUnlocked` 和 `api`。找不到其中某一个时，说明 Skill 的前端改过，先对照新代码调整补丁，不要硬套。

改完用 `node --check` 校验主脚本语法，grep 确认 SDK 标签、`cloud-config`、三处函数都在。

### 5. 重新发布同一链接

把注入后的页面覆盖到发布目录的 `index.html`，再调一次 `workbuddy_sites_deploy`，**带上 `appId`** 指向云服务那个应用，其余参数不变：

```
appId: "<publicConfig.applicationId>"
```

带上 `appId` 才会发布到同一个应用、沿用原链接和云服务配置。返回链接应与静态版一致。

### 6. 真实环境验证（必做）

用真实浏览器连线上域名验证，不能只查本地文件。可用无头 Chrome + DevTools Protocol 写一次性脚本，覆盖：

1. 打开链接，标题、三个栏目、封面上的「添加到主屏幕」按钮正常。
2. 完整账单显示「云端账单」，问号展开能标出当前状态。
3. 错误口令被拒，正确口令解锁成功，且 90 天时间戳写进浏览器存储。要在页面上点开口令框输入；直接在控制台调 `api('/api/unlock')` 不会写入解锁状态，测不出来。
4. 没解锁的浏览器里，网页上改过的行程照样显示；记账和改行程仍提示输入口令。
5. 记一笔，立刻用 `db_exec_sql` 查 `trip_docs` 的 `expenses` 行，确认记录已落库。
6. 清空本地存储、换一个浏览器上下文模拟同行人新设备，重新输口令，仍读到同一笔账。
7. 在线新增/修改一条行程，查 `itinerary` 行确认写入，另一上下文刷新能看到。
8. 检查控制台无报错。

验证完把测试数据清掉，让创建者拿到空账本：

```sql
UPDATE trip_docs SET data = '{}'::jsonb, revision = 0
WHERE trip_id = '<trip.id>' AND doc_key IN ('expenses', 'itinerary');
```

## 五、更新已有攻略

1. **先拉回网页上的修改**。`scripts/pull-itinerary.mjs` 读的是服务端的 `/api/itinerary`，WorkBuddy 静态托管没有这个接口，不能用。改用 `db_exec_sql` 查 `SELECT data FROM trip_docs WHERE trip_id = '<trip.id>' AND doc_key = 'itinerary'`：返回的对象里出现的每一天，都是同行人在网页上改过的。先备份 `trip.json`，把这些天的 `items` 对照写回资料，有出入的和创建者核对。
   - 网页上改过的那一天，页面会一直显示云端版本，`trip.json` 里再怎么改都不会出现。写回并核对完后，把这几天从云端清掉，让页面改用新的行程资料：`UPDATE trip_docs SET data = data - '<日期 ID>', revision = revision + 1 WHERE trip_id = '<trip.id>' AND doc_key = 'itinerary';`。只清已经写回资料的天。
2. **改资料**。航班、酒店等新安排写进 `trip.json`，检查关联日期和导航关键词。
3. **重新生成页面**。`build.mjs` 会冲掉三处补丁：要么保留已注入的成品、只替换数据，要么按第四节第 4 步重新注入三处补丁。用 `node --check` 校验。
4. **重新发布**。覆盖 `publish/workbuddy/site/index.html`，带 `appId` 再调一次 `workbuddy_sites_deploy`。链接不变，云数据库的数据不动。
5. **核验并交付**。按第四节第 6 步抽查云端读写，再按 [SKILL.md 的发布后说明](../SKILL.md#给用户的发布前后说明)交付，提醒已发布过的链接沿用原口令。
6. **下线攻略**只在创建者明确要求时做：调 `workbuddy_sites_deploy` 的 `unpublish`，带原 `appId`，之后链接返回 404。云端数据怎么彻底删除，WorkBuddy 目前没有明确的自助入口，删除前告诉创建者数据删了不能恢复。
7. **换口令**时请创建者本人设置新值，重算 salt/hash 并 `UPDATE trip_config`，不要用旧口令覆盖，也不要把新明文写进任何文件。旧会话失效，已有账单保留。

## 六、坑点与规则

- **静态版的账各存各的**：没有服务端就没有共享，别承诺「两人共享」。要共享就必须走云服务。
- **图卡直链要带 `sharecode`**：不带返回 403；交付时给 `?sharecode=<sharecode>` 的地址，或用 Skill 自带图卡。
- **Skill 自带的 migrations 不适用**：`assets/migrations/*.sql` 是 Cloudflare D1（SQLite）用的，WorkBuddy 云服务是 Postgres，按本文第四节第 2 步建表，不要混用。
- **口令只存哈希**：前端拿 `pass_hash` 和 `pass_salt` 比对，明文只在创建者手里。不要为了「方便」把明文写进 `trip.json` 或代码。
- **90 天续期**：解锁状态每台设备、每个浏览器独立，打开账单自动续期；过期重新输入，改口令后所有人重新输入。
- **重新发布不删旧文件**：带 `appId` 重发是覆盖上传，本地删掉的文件在线上仍能访问（实测返回 200 和旧内容）。发布目录只放 `index.html`、主屏幕图卡和 SDK 文件。误传了不该公开的文件时，马上告诉创建者，可以先用同名空文件覆盖并重发，再用 `curl` 确认内容已清空（这个办法还没实测）；仍不放心就 `unpublish` 下线。
- **费用**：免费体验版每月有 5,000 资源点，几人两周的用量没有实测数据。资源点用尽后网页照样能打开，只是云端账单和网页改行程暂停读写；数据按版本保留 30 天，不开通不产生费用。原生托管本身是否收费、有没有到期时间，文档没写。
- **SDK 用固定版本**：按补丁 1 下载 `0.1.4` 放进发布目录，不要直接引用 jsdelivr 的 `@dev`。要升级 SDK 时先在测试应用验证。
- **记录发布信息**：平台、`applicationId`、`endpoint`、链接和 sharecode 记在 `publish/workbuddy/published.json`，下次更新时能找到原应用。口令哈希不写进这个文件。

## 七、交付要点

完整版交付时，除链接和图卡外要说清：看行程不用口令，记账和改行程要输口令，但口令只防误操作（见「口令的限制」），链接（带 sharecode）不要公开转发；同一链接 + 口令在任意设备看到同一本账和同一份行程；个人清单和个人开销仍是各自浏览器私有；旅途中网页上的改动适合临时调整，机票酒店的变动回到对话里更新。建议旅行结束前在「完整账单」里导出长图或 Excel 留存个人开销。
