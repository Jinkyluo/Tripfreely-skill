# 改动记录

格式：新的在上。每条写清**谁改的**（人或 agent，例如 Claude Code、Codex）、**改了什么**、**测了什么**、**还没验证什么**。未发版的改动记在「未发版」下，发版时移到对应版本号下。

## 未发版

### 2026-11-26 · Claude Code（Claude Opus 5.5）

- 发版命名规则：用户版 zip 命名为 `travel-guide-release-vX.Y.zip`，发版后自动删除旧版本 zip；开发版文件夹固定为 `travel-guide-dev`。名字全用英文，避免命令行转义问题。
- `tools/release.mjs`：先打到临时文件，检查通过后才改名并清理旧版，检查失败时旧版不受影响。
- 开发版路径变为 `Documents/Skills/travel-guide-skill/travel-guide-dev/`，`~/.claude/skills/travel-guide` 链接已同步更新。

## v1.0（2026-11-26）

### 2026-11-26 · Claude Code（Claude Opus 5.5）

**新增 Claude Artifact 发布**
- 新增 `assets/claude-ledger.js`：把 `client.js` 的 `/api/expenses` 请求映射到 Artifact db，每天一份文档 `expenses/<日期>`，结构为 `{revision, rows}`，与 D1 表结构一致。写入时先用 `acquire` 短租约，让多人依次读改写；同一页面内的写入也会排队。
- `assets/client.js`：`api()` 在 `claude` 模式下转给适配层；`claude` 模式同样每 12 秒刷新一次。对其他模式没有影响。
- `scripts/build.mjs`：新增 `--claude <file>`。
- 新增 `references/publishing-claude.md`，写明同行人门槛：要有 claude.ai 账号并被逐个邀请，只推荐给同一 Claude 组织的人用。
- 测试：模拟 db 上 10 项通过，包括 10 人并发新增、幂等、旧版本冲突、只读提示；浏览器里点过新增、编辑、同步、只读提示和无 db 提示。
- 未验证：真实的 claude.ai 发布、分享权限的实际表现。

**新增 Cloudflare 通用发布**
- `scripts/build.mjs`：新增 `--cloudflare <dir>`，复用 `site-worker.mjs`，生成 `worker/`、`migrations/` 和 `wrangler.json`。重建时保留已有的 `name` 和 `d1_databases`。
- 新增 `references/publishing-cloudflare.md`：创建者只需 `wrangler login` 一次，其余由 agent 完成；同行人凭链接和口令记账，免注册。
- 测试：在 `wrangler dev --local` 中通过建表、页面 200、未解锁 401、错误口令 401、正确口令解锁、新增和读取账单，浏览器口令框流程也正常。
- 未验证：真实账号上的 `d1 create --update-config`、`workers.dev` 子域名注册和正式部署。

**交付方式与运行环境自适配**
- `SKILL.md`：新增「交付方式与运行环境」。agent 先静默探测能力，只列出能做的方式让用户选，每项写明同行人需要什么，并给出推荐规则；已发布的旅行沿用原方式。
- `references/planning-workflow.md`、`references/trip-format.md`：发布相关的描述改为按方式选择。
- `references/publishing.md`（ChatGPT Sites 流程）未改动。

**开发基础设施**
- 新增 `README.md`、`CHANGELOG.md`、`AGENTS.md`、`CLAUDE.md`、`tests/`。
- 建立本地 git 仓库（无远程），提交身份统一为 `Ron`，各 agent 在提交说明末尾用 `Agent:` 行标明自己。第一个提交是原版，第二个提交是今天的全部改动。
- 新增发版规则与 `tools/release.mjs`：用户版只保留最新一个 zip，按白名单只打包 `SKILL.md`、`VERSION.txt`、`assets/`、`references/`、`scripts/`；发版前自动跑测试，并在解压副本上试构建。
- 源码改放在 `Documents/Skills/travel-guide-skill/travel-guide/`，`~/.claude/skills/travel-guide` 改为指向这里的链接。

## 原版（来源 zip，文件时间 2026-11-25 至 2026-11-26 16:30）

最初导入的版本，即 git 提交 `8a7a028`（标签 `original`）。原包 zip 已在 v1.0 发版时移到废纸篓。包含规划流程、四个主题、本地版和 ChatGPT Sites 发布。没有更早的改动记录。
