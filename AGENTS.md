# 参与开发的 agent 必读

这个目录会由多个 agent 轮流开发，比如 Claude Code、Codex、Cursor。开始改动前先读 [README.md](README.md) 和 [CHANGELOG.md](CHANGELOG.md) 的「未发版」部分，了解别人刚改过什么、还有什么没验证。

## 规则

1. **先看记录再动手。** 动 CHANGELOG 里最近改过的文件前，先读那条记录，别把别人的改动当成错误改回去。
2. **不擅自改别的平台的流程。** `references/publishing-sites.md`（ChatGPT Sites）和 `references/publishing-workbuddy.md`（WorkBuddy）只在用户明确要求时修改。Cloudflare 版和 Sites 版共用 `assets/site-worker.mjs` 和 `assets/migrations/`，改动这两处会同时影响两个平台，必须先说明影响。WorkBuddy 版不用 Worker，而是往页面里注入补丁，补丁依赖 `client.js` 里的 `api`、`isUnlocked`、`setUnlocked`、`builtItems` 等名字；改这些名字或 `/api/...` 的请求和返回格式时，要同步检查 WorkBuddy 文档。
3. **本地文件和在线版保持一致。** 改了 `client.js` 的账单行为，就要检查 `local`、`online` 两种模式都还对。Cloudflare 版和 Sites 版用同一个 `online` 模式和同一个 `site-worker.mjs`，改了账单接口语义，两个平台会一起变。
4. **保持 SKILL.md 平台中立。** SKILL.md 会被不同平台的 agent 读到。判断平台靠「有没有某个工具或能力」，不要写成只有某个平台才懂的说法。每种交付方式都要写清同行人需要什么。
5. **改完必须跑测试：**

   ```bash
   node tests/build.test.mjs
   ```

   ```bash
   node tests/fetch-cover.test.mjs
   ```

   ```bash
   node tests/itinerary.test.mjs
   ```

   新功能要补对应的测试。
6. **改完必须记 CHANGELOG。** 在「未发版」下按日期加一条，写上你是哪个 agent、改了什么、测了什么、还没验证什么。没有验证过的不要写成「已完成」。
7. **不动版本号，不打包。** 只有用户明确要求发版时，才运行 `node tools/release.mjs vX.Y --agent "<你是谁>"`。不要手动改 `VERSION.txt`，也不要手动打 zip。发版规则见 README 的「发版」。
8. **不把密钥写进文件。** 旅行口令、会话密钥、API 令牌都不写进这个目录。测试用的口令只放在临时目录。
9. **一次只让一个 agent 改。** 两个 agent 同时改同一个工作目录会互相覆盖。开始前运行 `git status`：有别人没提交的改动，先停下来问用户。
10. **新文件放对位置。** 运行时要用的放进 `assets/`、`references/`、`scripts/`，只有这些目录和 `SKILL.md`、`VERSION.txt` 会进用户版；开发用的放进 `tests/` 或 `tools/`。
11. **不改文件夹和 zip 的名字。** 开发版文件夹固定叫 `travel-guide-dev`，用户版 zip 由发版脚本命名为 `travel-guide-release-vX.Y.zip`，规则见 README「发版」。
12. **大改先在草稿分支上做。** 需要试用后才决定留不留的大改，在 `draft` 分支上做，方案写在该分支的 `tools/draft-plan.md`。`main` 只放用户确认过的版本，平时只修 bug。
    - 开始前运行 `git branch --show-current`，看清当前在哪个分支，按用户说的分支工作。
    - `draft` 的改动要用户明确同意，才能合并进 `main`。`main` 上修了 bug，切到 `draft` 后运行 `git merge main` 带过去。
    - 只能在 `main` 上发版，发版脚本会检查。
    - `~/.claude/skills/travel-guide` 链接到这个目录：当前检出哪个分支，新开的会话就用哪个版本。要试用草稿就切到 `draft`，要回滚就切回 `main`。切换前，工作区要先提交干净。

## git

这个目录是 git 仓库，远程 `origin` 是 GitHub 公开仓库 `Jinkyluo/Tripfreely-skill`（SSH 地址 `git@github.com:Jinkyluo/Tripfreely-skill.git`），线上保存 `main`、`draft` 和所有标签。**仓库是公开的，提交进来的一切任何人都能看到。**提交身份已经写在仓库配置里，统一为 `Ron`。所有 agent 都代表同一个用户，不要修改 `user.name` 和 `user.email`。

- **开始前**：`git status` 和 `git log --oneline -10`，看清当前状态和最近的改动。
- **完成一件事就提交一次**：测试通过、CHANGELOG 记好之后提交。提交说明用中文写清改了什么；最后一行写 `Agent: <你是谁>`，例如 `Agent: Codex`、`Agent: Cursor`。所在平台要求加 `Co-Authored-By` 之类的署名行时，照样加上。
- **只提交自己的改动**：用 `git add <具体文件>`，不要把别人没提交的东西一起提交。
- **切换和合并分支**：可以用 `git switch` 和 `git merge`，合并时保留合并提交。
- **不改写历史**：不用 `git commit --amend` 改别人的提交，不 `rebase`、`reset --hard`，不 `push --force`。要撤销就用 `git revert`。
- **推送**：只在用户要求时推送，用 `git push origin main draft --tags`。推送前跑过测试，并检查要推的提交里没有密钥、口令、邮箱、本机路径和真实行程资料。
- **不提交密钥**：`.gitignore` 已经排除了 `.wrangler/`、`.dev.vars*` 等；提交前看一眼 `git diff --cached`。
