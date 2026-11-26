# travel-guide 开发说明

这是 travel-guide skill 的源码目录，给开发者和参与开发的 agent 看。skill 运行时读的是 `SKILL.md`；这份 README 不影响 skill 的行为。

- 当前版本：见 [VERSION.txt](VERSION.txt)
- 改动记录：见 [CHANGELOG.md](CHANGELOG.md)
- agent 协作规则：见 [AGENTS.md](AGENTS.md)（Claude Code 通过 [CLAUDE.md](CLAUDE.md) 读到同一份）

## 它做什么

帮用户规划自由行，把行程整理成 `trip.json`，再生成手机版攻略网页。网页里有每日行程、物品清单和多人记账。攻略可以只出本地文件，也可以发布成在线链接，让同行人一起记账。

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
  themes.md / note-theme.md   网页主题
  publishing.md               发布到 ChatGPT Sites
  publishing-cloudflare.md    发布到创建者自己的 Cloudflare（通用）
  publishing-claude.md        发布到 Claude Artifact
scripts/build.mjs           构建脚本：trip.json → 网页 / 发布目录
assets/
  template.html layout.css themes/ fonts/   网页模板、样式、主题、字体
  client.js                 网页前端逻辑（行程、清单、记账）
  site-worker.mjs           在线版后端：Cloudflare Worker + D1，Sites 版和 Cloudflare 版共用
  claude-ledger.js          Claude Artifact 版的账单适配层（改用 Artifact db）
  migrations/               D1 账单表结构
  gallery.*                 组件预览页
tests/                      测试（见下文）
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

3. 改了网页或账单逻辑，就生成一份本地版，用浏览器打开看一遍：

   ```bash
   node scripts/build.mjs references/example.json --local /tmp/guide.html
   ```

4. 在 [CHANGELOG.md](CHANGELOG.md) 的「未发版」下记一条，写明是谁（哪个 agent 或人）改的、改了什么、测了什么。
5. 用 git 提交（规则见 [AGENTS.md](AGENTS.md) 的「git」一节）。逐行的改动看 `git log` / `git diff`，CHANGELOG 是给人看的摘要。

## 发版

1. 把 CHANGELOG 里「未发版」的条目移到新版本号下，写上日期。
2. 把 `VERSION.txt` 改成 `vX.Y（YYYY-MM-DD HH:MM 发版）`。
3. 在上一级目录重新打包，排除 `.DS_Store` 和 `.git`：

   ```bash
   cd .. && rm -f travel-guide-skill.zip && zip -rqX travel-guide-skill.zip travel-guide -x '*.DS_Store' 'travel-guide/.git/*'
   ```

4. 解压对比一次，确认 zip 与目录一致（`.git` 除外）。
5. 提交，并打标签：`git tag vX.Y`。

## 已知未验证

- Cloudflare 版只在 `wrangler dev --local` 里测过，还没在真实账号上部署过。没验证的有：`d1 create --update-config` 能否写回 `wrangler.json`、首次部署要选 `workers.dev` 子域名。
- Claude Artifact 版只在模拟 db 上测过，还没真实发布过。没验证的有：未登录访客能否看到页面、免费账号能否被邀请记账。
