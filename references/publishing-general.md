# 通用发布流程（其他 agent）

给没有专属发布流程的 agent 用：当前环境没有 ChatGPT Sites 工具、没有 WorkBuddy 发布工具，也不是 Claude 时，读这份。顺序和 SKILL.md「交付方式与运行环境」一致：先查 agent 自带的云端发布，再用创建者自己的 Cloudflare，最后才考虑其他兼容云平台。

## 第一步：先查 agent 自带的云端发布

检查当前 agent 自带的工具、插件和已连接服务，看有没有能把攻略直接发布到云端的能力。下面几条都满足，才把它列为首选：

1. **创建者免费部署**：不用另外付费，或已包含在创建者现有的订阅里。
2. **同行人免注册**：返回稳定的 HTTPS 链接，同行人打开就能看，不用注册或登录任何账号。
3. **在线功能完整**：能运行服务端接口、持久化存储和运行时秘密。最好能直接运行 Skill 自带的 Worker（`--site` 或 `--cloudflare` 的构建产物）；需要改造时，先在测试站核验行程编辑、账单读写和旅行口令都正常，再用于真实旅行。

满足时按该平台的说明发布，旅行口令仍由创建者本人在平台的秘密设置里输入。只能静态托管时，按 SKILL.md 的规则只作预览，或在用户接受「账单只存在各自浏览器」时使用。找不到合适的自带能力，就走下面的 Cloudflare。

## 第二步：发布到创建者自己的 Cloudflare

把攻略部署到创建者自己的免费 Cloudflare 账号。代码和 ChatGPT Sites 版是同一个 Worker 和 D1 账单，用 Cloudflare 官方命令行 `wrangler` 部署，所以不绑定任何 agent 平台：今天用 Claude Code 发布，明天换 Codex、Cursor 也能接着更新同一个链接和账单。

**同行人体验和 Sites 版一样：拿到链接就能看攻略，输入口令就能记账，不用注册任何账号。**

### Cloudflare · 谁能用

先静默检查，全部满足才把它列为选项：

1. 当前 agent 能执行命令行并能联网（Claude Code、Codex CLI、Cursor、Windsurf 等通常可以；网页版 ChatGPT 对话、claude.ai 普通聊天通常不行）。
2. `node -v` 为 20 或更新。
3. 能用 `npx wrangler --version` 运行 wrangler（首次会从 npm 下载官方包）。

满足后再看 `npx wrangler whoami`：

- 已登录 → 直接可用。
- 未登录 → 列为选项时注明「需要你先登录一次 Cloudflare」。

### Cloudflare · 创建者要做的事（只做一次）

agent 不替用户注册账号、不输入密码、不经手 API 令牌。需要时按下面的话术请创建者自己完成：

1. 没有账号就到 cloudflare.com 免费注册。
2. 在自己的终端运行下面这条命令，在弹出的浏览器里点「允许」：

   ```bash
   npx wrangler login
   ```

   agent 运行在远程或云端、弹不出浏览器时：请创建者在 Cloudflare 控制台创建一个带 Workers 和 D1 编辑权限的 API 令牌，自己设成环境变量 `CLOUDFLARE_API_TOKEN`。不要让创建者把令牌发到对话里。
3. 账号第一次用 Workers 时，Cloudflare 会要求选一个 `workers.dev` 子域名。如果部署时报这个错误，请创建者到控制台 Workers & Pages 页面选好子域名，再继续。

创建者说已经完成后，用 `npx wrangler whoami` 确认，再继续。

### Cloudflare · 首次发布

以下命令都由 agent 执行。`<skill>` 换成 Skill 目录，在旅行目录里运行。

1. **准备公开资料**：生成 `public-trip.json`，剔除订位编号、私人地址等不宜公开的信息。攻略链接是公开的，知道链接的人都能看攻略；记账和修改行程才受口令保护。在网页上改行程时也一样，保存后所有打开链接的人都能看到。
2. **构建**：

   ```bash
   node "<skill>/scripts/build.mjs" public-trip.json --cloudflare publish/cloudflare --cover cover.jpg
   ```

   生成 `worker/index.js`、`migrations/`、`wrangler.json`。重新构建会保留 `wrangler.json` 里已有的站点名和数据库 ID。
3. **创建账单数据库**（只在首次）：在 `publish/cloudflare` 目录运行。数据库名用 `wrangler.json` 里的 `name`：

   ```bash
   npx wrangler d1 create <name> --binding DB --update-config
   ```

   运行后确认 `wrangler.json` 里出现了 `d1_databases`，其中 `binding` 为 `DB`，并且有 `database_id`。没出现就从命令输出里抄 `database_id`，自己补上：

   ```json
   "d1_databases": [{ "binding": "DB", "database_name": "<name>", "database_id": "<输出里的 ID>" }]
   ```

4. **建表**：

   ```bash
   npx wrangler d1 migrations apply DB --remote
   ```

5. **部署**：

   ```bash
   npx wrangler deploy
   ```

   输出里的 `https://<name>.<子域名>.workers.dev` 就是攻略链接。这时账单还没启用，打开会提示「共享账单暂未启用」，属于正常。
6. **设置口令和会话密钥**。创建者在发布目录运行下面第一条命令，并在 Wrangler 提示时亲自输入自己选的至少 12 个字符的口令。等待创建者确认已设置后继续核验。会话密钥单独随机生成，至少 32 个字符，通过管道写入。

   ```bash
   npx wrangler secret put EXPENSE_PASSPHRASE
   openssl rand -hex 32 | npx wrangler secret put EXPENSE_SESSION_KEY
   ```

7. **核对**：
   - 打开链接，攻略能显示。
   - 「旅行费用」会弹出口令框；口令错误时被拒，正确时能打开账单。
   - 只核对读取，不写测试账单。
8. **记录**：在 `publish/cloudflare/published.json` 写 `{"url": "...", "publishedAt": "YYYY-MM-DD"}`。口令不写进任何文件。
9. **交付**。按 [发布后交付规则](../SKILL.md#给用户的发布前后说明)给出攻略链接，明确提醒添加到主屏幕并附图卡。请创建者私下把口令发给同行人。

### Cloudflare · 更新

- 内容更新：
  1. **先拉回网页上的改动**（每次都要，构建会检查）：运行 `node "<skill>/scripts/pull-itinerary.mjs" <攻略链接> trip.json`，把同行人在网页上改过的那几天写回 `trip.json`（原文件自动备份），并记下 `url` 和 `itineraryPulled`。告诉用户网页上改了什么。脚本标了「冲突」的天，说明发布后资料和网页都改过，已改用网页版本，要和用户核对资料里那次修改是否还需要。拉回的是公开版内容，如果那几天原来有只写在 `trip.json` 里的私人信息，核对后补回去。网页上新加的行程，帮它补上导航关键词和备注。
  2. 改 `trip.json` → 重新生成 `public-trip.json`（保留 `url` 和 `itineraryPulled`）→ 用同样的 `--cloudflare publish/cloudflare` 重建。构建会先读网页上的行程：拉回之后网页上又有人改过，就停下并提示重新拉回。
  3. 在该目录运行 `npx wrangler d1 migrations apply DB --remote`（新版本可能带新表，已经建过的会跳过），再运行 `npx wrangler deploy`。
  链接、数据库和口令都不变，账单和网页上改过的行程都保留。更新成功后随链接再附主屏幕图卡。
- 换口令：请创建者重新运行第 6 步的 `EXPENSE_PASSPHRASE` 命令，并在提示时亲自输入新口令。已登录的同行人需要重新输入新口令，已有账单保留。
- 账单按日期 ID 存储。删掉或改掉某天的日期 ID 后，那天已有的账单不再显示。改有费用记录的日期前先告诉创建者。
- 换了 agent 也能更新：新 agent 只要能跑命令行、创建者的电脑上 wrangler 已登录，读这份流程，在原来的 `publish/cloudflare` 目录里运行即可。

### Cloudflare · 出错时

- `Not logged in` / `Authentication error`：请创建者重新运行 `npx wrangler login`。
- 要求注册 `workers.dev` 子域名：见上面「Cloudflare · 创建者要做的事」第 3 条。
- 部署失败：保留本地 HTML 和 `publish/cloudflare` 目录，交付本地版，说明卡在哪一步；下次在同一目录继续，不要新建数据库。
- 删除线上攻略：只在创建者明确要求时进行，并先确认「账单会一起永久删除」。确认后在该目录运行 `npx wrangler delete`，再运行 `npx wrangler d1 delete <name>`。

## 第三步：其他兼容云平台

用户指定了别的云平台，或 Cloudflare 用不了而当前环境能部署到其他平台时，逐项核对，全部满足才列为备选：

- **HTTPS 链接**：稳定、可长期访问，同行人打开不用登录（用户选了更小的分享范围时按平台权限说明）。
- **服务端接口**：能运行 Skill 自带的 Worker，或者适配后完整实现 `/api/itinerary`、`/api/itinerary/order`、`/api/expenses`、`/api/unlock` 的语义。
- **数据库**：账单和网页上改过的行程能持久保存，重新部署不丢。
- **运行时秘密**：`EXPENSE_PASSPHRASE` 和 `EXPENSE_SESSION_KEY` 只存在平台的秘密设置里，口令由创建者本人输入，在服务端核对。
- **费用和账号**：说清创建者要什么账号、是否收费，同行人要什么访问权限。

先在测试站核验以上各项，再用于真实旅行。在旅行的发布资料里记下平台、项目标识和链接，以后在原站更新。
