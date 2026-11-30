# travel-guide 开发说明

这是 travel-guide skill 的源码目录，给开发者和参与开发的 agent 看。skill 运行时读的是 `SKILL.md`；这份 README 不影响 skill 的行为。

- 当前版本：见 [VERSION.txt](VERSION.txt)
- 改动记录：见 [CHANGELOG.md](CHANGELOG.md)
- agent 协作规则：见 [AGENTS.md](AGENTS.md)（Claude Code 通过 [CLAUDE.md](CLAUDE.md) 读到同一份）

## 它做什么

帮用户规划自由行，把行程整理成 `trip.json`，再生成手机版攻略网页。网页里有每日行程、多人记账和个人清单。攻略可以只出本地文件，也可以发布成在线链接，让同行人一起记账。

## 目录

```
SKILL.md                    skill 入口：agent 的执行规则（运行时加载）
VERSION.txt                 版本号与发版状态
README.md / CHANGELOG.md    开发说明与改动记录（不影响运行）
.gitignore                  本地 git 仓库的忽略规则
AGENTS.md / CLAUDE.md       给参与开发的 agent 的协作规则
references/                 SKILL.md 按需读取的详细流程
  planning-workflow.md        规划对话流程
  trip-format.md              trip.json 格式；example.json 是示例行程
  themes.md / note-theme.md   网页主题（只有笔记风格一个）
  publishing.md               发布到 ChatGPT Sites
  publishing-cloudflare.md    发布到创建者自己的 Cloudflare（通用）
  publishing-claude.md        发布到 Claude Artifact
scripts/build.mjs           构建脚本：trip.json → 网页 / 发布目录
assets/
  template.html layout.css themes/plush-note.css fonts/   网页模板、样式、主题、字体
  client.js                 网页前端逻辑（行程、清单、记账）
  site-worker.mjs           在线版后端：Cloudflare Worker + D1，Sites 版和 Cloudflare 版共用
  claude-ledger.js          Claude Artifact 版的账单适配层（改用 Artifact db）
  migrations/               D1 账单表结构
  gallery.*                 组件预览页
tests/                      测试（见下文）
tools/release.mjs           发版脚本（只给开发用，不进用户版）
```

## 四种输出

| 参数 | 产物 | 账单存在哪 | 同行人需要 |
|---|---|---|---|
| `--local guide.html` | 自包含 HTML | 各自浏览器的 localStorage | 收到文件即可 |
| `--cloudflare dir` | Worker + D1 迁移 + `wrangler.json` | 创建者 Cloudflare 账号里的 D1 | 链接 + 口令，免注册 |
| `--site dir` | Sites 发布目录（`.openai/hosting.json`） | ChatGPT Sites 的 D1 | 链接 + 口令，免注册 |
| `--claude guide.html` | Artifact 页面 | Artifact db，`expenses/<日期>` | claude.ai 账号，并被逐个邀请 |

另有 `--gallery file.html`，生成组件预览页，用来检查主题。

所有模式共用同一个 `client.js`，用 `data.mode` 区分：`local`、`online`（Sites 和 Cloudflare）、`claude`、`gallery`。在线版的账单请求都经过 `client.js` 里的 `api()`。`claude` 模式下，`api()` 把请求转给 `claude-ledger.js`，接口语义与 `site-worker.mjs` 一致：revision 冲突返回 409，重复提交同一笔是幂等的。

## 开发流程

1. 直接改这个目录。`~/.claude/skills/travel-guide` 是指向这里的链接，新开的 Claude 会话会立即用上改动。其他 agent 按各自的方式指向这个目录。
2. 跑测试：

   ```bash
   node tests/build.test.mjs
   ```

   ```bash
   node tests/claude-ledger.test.mjs
   ```

   ```bash
   node tests/fetch-cover.test.mjs
   ```

3. 改了网页或账单逻辑，就生成一份本地版，用浏览器打开看一遍：

   ```bash
   node scripts/build.mjs references/example.json --local /tmp/guide.html
   ```

4. 在 [CHANGELOG.md](CHANGELOG.md) 的「未发版」下记一条，写明是谁（哪个 agent 或人）改的、改了什么、测了什么。
5. 用 git 提交（规则见 [AGENTS.md](AGENTS.md) 的「git」一节）。逐行的改动看 `git log` / `git diff`，CHANGELOG 是给人看的摘要。

## 发版

### 规则

- **命名**：上一级目录 `Documents/Skills/travel-guide-skill/` 里只有两样东西——
  - 用户版：`travel-guide-release-vX.Y.zip`，版本号随发版变化，由发版脚本自动命名；
  - 开发版：`travel-guide-dev/` 文件夹，名字固定不变，不带版本号（它的路径被 `~/.claude/skills/travel-guide` 链接和各 agent 引用）。
  - 文件夹和 zip 的名字都只用英文、数字和连字符，不用中文、空格和括号，避免 agent 在命令行里转义出错。开发版当前基于哪个版本看 `VERSION.txt`，之后的改动看 CHANGELOG「未发版」。
  - zip 里面的文件夹始终叫 `travel-guide/`，和 SKILL.md 的 `name` 一致，安装时不用改名。
- **用户版只给最新版本。** 发版后脚本会删掉旧版本的用户版 zip，只留最新一个。旧版本靠 git 标签找回，比如：`git archive --format=zip --prefix=travel-guide/ -o travel-guide-release-v1.0.zip v1.0 SKILL.md VERSION.txt assets references scripts`。
- **用户版只含运行必需的文件**，按白名单打包：`SKILL.md`、`VERSION.txt`、`assets/`、`references/`、`scripts/`。README、CHANGELOG、AGENTS/CLAUDE、`tests/`、`tools/`、`.gitignore`、`.git` 一律不进用户版。白名单写在 `tools/release.mjs` 的 `SHIP` 里。
- **新增文件放对位置**：skill 运行时要用的放进上面那几个目录；只给开发用的放到 `tests/` 或 `tools/`，或者放在根目录。放错位置的话，用户版里会缺文件，或者混进开发文件。
- **版本号**用 `vX.Y`。修 bug、改文案升 `X.Y.Z` 的最后一位；新增功能升 `Y`；行为或数据格式不兼容的大改升 `X`。
- **什么时候发版**：只有用户要求时才发。agent 平时只提交，不发版。
- **只从 `main` 发版。** 需要试用的大改放在 `draft` 分支上，用户确认后再合并进 `main`。规则见 AGENTS.md 第 12 条。
- `VERSION.txt` 写的是最近一次发版的版本号；发版之后、下次发版之前的改动记在 CHANGELOG「未发版」下。

### 步骤

先预检，这一步什么都不改：

```bash
node tools/release.mjs v1.0 --agent "Claude Code" --dry-run
```

通过后正式发版：

```bash
node tools/release.mjs v1.0 --agent "Claude Code"
```

脚本会依次做这些事，任何一步失败都会停下：
1. 检查工作区干净、标签不重复。
2. 跑两组测试。
3. 预打包，在解压出来的副本上检查文件白名单，并用包里的示例行程试构建一次。
4. 把 CHANGELOG「未发版」下的条目归到新版本号下，并改写 `VERSION.txt`。
5. 提交 `发版 vX.Y`，打标签。
6. 用 `git archive` 按白名单从标签打出 `../travel-guide-release-vX.Y.zip`，解压检查通过后，删除上一级目录里旧版本的用户版 zip。

## 已知未验证

- Cloudflare 版只在 `wrangler dev --local` 里测过，还没在真实账号上部署过。没验证的有：`d1 create --update-config` 能否写回 `wrangler.json`、首次部署要选 `workers.dev` 子域名。
- Claude Artifact 版只在模拟 db 上测过，还没真实发布过。没验证的有：未登录访客能否看到页面、免费账号能否被邀请记账。
