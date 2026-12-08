# Tripfreely · 旅行攻略 skill

**和 AI 聊着规划自由行，自动做成一份手机上用的旅行攻略。发一个链接给同行人，大家一起看行程、改行程、记账。**

Tripfreely 是一个给 AI agent 用的 skill（技能包，skill 名为 `tripfreely`，v2.3 及以前叫 `travel-guide`）。**推荐在 Codex 或 ChatGPT（工作模式）里使用，Claude Code 也同样支持。** 装好以后，像和旅行伙伴聊天一样说出你的计划，agent 会：

1. 帮你把路线、每天的安排、交通、住宿理顺，并查证开放时间、预约和路况；
2. 把确定下来的行程存成一份资料，以后随时接着改；
3. 生成一个手机版攻略网页，发布成在线链接，交给同行人一起用。

- 当前版本：见 [VERSION.txt](VERSION.txt)
- 改动记录：见 [CHANGELOG.md](CHANGELOG.md)

---

## 在哪里用

同一份 skill，在下面这些环境里都能用，做出来的攻略网页完全一样。区别在于怎么发布，以及能不能生成封面图。

| | Codex / ChatGPT（★ 推荐） | Claude Code / Claude 桌面版（支持） | WorkBuddy（支持） |
|---|---|---|---|
| 发布给同行人 | 用 ChatGPT Sites 直接发布，不用另外注册账号 | 先查 Claude 自带的免费发布能力，没有就用 Cloudflare，首次需登录授权 | 用 WorkBuddy 原生托管发布；开通云服务后可共享账单和在线改行程 |
| 封面图 | 能按目的地生成封面图 | 不能生成。用你发来的照片，或者从维基百科找一张目的地图片 | 按环境能力生成，或用照片、维基百科图片 |
| 以后更新攻略 | 用有原站权限的 Sites 工具更新 | 用有原平台部署权限的工具更新 | 在 WorkBuddy 里沿用原应用更新 |

WorkBuddy 版没有服务端，旅行口令在浏览器里核对，只防误操作：懂技术的人拿到链接能绕过口令读写账单。需要更严格的保护时，可以改用 Cloudflare。

Cursor 等其他 agent 也按实际能力选择平台：先查 agent 自带的免费、同行人免注册的云端发布，其次考虑 Cloudflare 或其他兼容云平台。

---

## 适合什么时候用

| 你的情况 | 可以这样说 |
|---|---|
| 从零开始规划 | 「1 月想和朋友去曼谷玩 5 天，节奏轻松一点，帮我规划一下」 |
| 机票酒店已经订好，要整理成攻略 | 「这是我的机票和酒店订单（附截图），帮我整理成每天的行程」 |
| 继续改已有的攻略 | 「第三天下午改成去 X，晚饭换到 Y 附近」 |
| 出发前复核 | 「帮我把这趟行程再检查一遍，看看有没有赶不上或者没预约的」 |
| 做成手机攻略分享出去 | 「行程差不多了，做成网页发给同行的人」 |

告诉 agent 你已有的方案或想法即可。它会按阶段补问缺少的信息，例如想去哪、和谁去、想要什么节奏。

## 规划是怎么进行的

agent 会用四步进度告诉你走到哪一步了：

1. **了解需求**：已有方案、出行时间、同行人和偏好。
2. **安排行程**：先定骨架（每晚住哪、跨城顺序、交通方式），再细化每天的时间轴、用餐和弹性时间。
3. **确认方案**：处理关键调整和待定事项。你可以选「先保存草稿」，以后再继续；也可以直接「生成手机版网页」。
4. **生成攻略**：制作并检查手机网页，你同意后发布成在线链接。

几个原则：

- **已订的和建议的分开写。** 没订的酒店、门票标为「待确认」，不会编造航班号或订单。
- **每趟旅行一份资料。** 行程存在 `~/Documents/Trips/<旅行 ID>/trip.json`（也可以指定别的位置），同一趟旅行一直沿用它，不会重复新建。
- **说「先记下来」就只记不改。** 等你说「统一更新」时，再一起改，并检查相关的日期、住宿、导航有没有留着旧信息。

## 攻略网页里有什么

网页按手机设计，只有一个主题「笔记风格」：暖色纸张底、票根样式的交通卡、白色住宿卡、蓝色虚线路线。旅行期间打开，会按目的地时区自动选中当天。

**每日行程**
- 顶部是目的地封面和日期切换，往下滑时栏目和日期固定在顶部。
- 时间轴按凌晨、上午、下午、晚间分段。写了具体时间的显示成胶囊，例如「17:30 前到」。
- 航班、高铁、轮船、大巴、轿车（顺风车、包车）都用票根式卡片，显示出发到达时间、站点、时长和「建议 08:30 到机场」，每种方式配一张白色立体小图。
- 住宿卡写清当晚住处，以及入住、退房时间。
- 「当日提示」把当天要注意的事集中在一张卡里，每条配一个图标。要订票或预约的演出、门票，附「官方订票」按钮，点了直接跳到官网。
- 一键导航：海外用 Google、Apple 地图，中国大陆另有高德、百度，港澳台四个都有。每台设备第一次点时选一个，之后默认用它。

**旅行费用**（可选，见下面的「记账」）
- 「＋ 记一笔」用自带的数字键盘输入，金额可以连加。分类有住宿、交通、餐饮、玩乐、购物、其他，每台设备还能自己加 2 个分类（多人记账时只能用在个人开销上）。
- 支持结账货币和当地货币两种，外币账按记账时的汇率折算。
- 「完整账单」像小票一样打印出来，可以导出 PNG 长图或 Excel 表格，都在手机上生成，不联网。

**个人清单**
- 按行程预填「必备事项」和「其他」，例如证件、入境手续、待确认的预订、要带的东西。
- 可以勾选、新增、改名、删除。没勾选的排在前面，勾过的自动移到后面。清单只存在自己的手机上，同行人之间互不影响。

打开攻略后，点封面上的「添加到主屏幕」查看手机操作指引。发布成功时也会随链接附上可转发的图卡。

## 分享给同行人

攻略通过在线链接交给同行人。**看攻略不需要口令；记账和修改行程需要输入「旅行口令」。**

| 发布方式 | 你需要 | 同行人需要 | 在哪里用 |
|---|---|---|---|
| **ChatGPT Sites** | ChatGPT 账号，并有 Sites 权限 | 链接 + 口令，不用注册 | Codex、ChatGPT 里有 Sites 工具时 |
| **WorkBuddy** | WorkBuddy 账号；要共享账单时开通云服务（免费体验版有每月额度） | 链接 + 口令，不用注册；口令只防误操作 | WorkBuddy 里 |
| **自己的 Cloudflare** | 免费 Cloudflare 账号，第一次登录授权一次 | 链接 + 口令，不用注册 | 能运行命令行的 agent：Claude Code、Claude 桌面版、Cursor 等，Codex 也可以 |
| **其他兼容云平台** | 该平台的部署权限 | 链接 + 口令，另按站点分享范围访问 | 当前环境能部署并保留行程编辑、记账和数据存储时 |
| 本地文件 | 无 | 不交给同行人 | 所有环境，只用于电脑预览和备份 |

agent 会先查当前环境的原生直发能力，再核实 Cloudflare 和其他云平台，只列出能用的选项。更新已有攻略时沿用原平台和链接。

- **旅行口令由你自己设。** 第一次发布时，agent 会引导你在平台的密钥设置里亲自输入一个至少 12 个字符的口令。口令不会出现在聊天里，也不会写进任何文件。你再私下把口令发给需要一起改行程或记账的人。
- **每台设备输一次口令就行。** 之后 90 天内，只要用过就会自动续期。
- **链接一直不变。** 以后更新攻略沿用原来的链接和数据，不会新建。
- 当前环境无法在线发布时，agent 照样能做规划和生成本地文件。发给同行人时，使用具备兼容发布能力的环境。

### 在网页上改行程

旅途中的小调整，同行人可以直接在网页上改：点时间轴上的任意一条，底部弹出详情和四个操作。

- **修改**：改事项、时间、备注和导航方式。
- **新增行程**：没写具体时间的，加在点的那一条下面；写了具体时间的，自动按时间排进对应时段。
- **排序**：拖动手柄调整顺序，松手就保存。
- **删除**：要点两次确认。

保存后，其他人刷新链接就能看到。机票、酒店这类大变动，还是回到对话里告诉 agent，它会一起检查受影响的安排。

改资料、重新发布之前，agent 会先把网页上的改动拉回行程资料，再在上面修改，不会把同行人改过的内容覆盖掉。

## 记账（可选）

生成网页前，agent 会先确认你要不要开启记账。开启后，再确认记法、必要的结算币种和多人名单。

| 记账方式 | 适合 | 怎么记 |
|---|---|---|
| 不记账 | 只要行程和清单 | 网页只有「每日行程」和「个人清单」 |
| 只有我自己记 | 一个人出行，或只有自己管账 | 一本账，在手机上打开链接记 |
| 多人一本账 | 夫妻、家人，不需要算谁欠谁 | 每笔选「全员账本」或「个人开销」，最后按人列出各记了多少 |
| 多人 AA | 朋友结伴，最后要结算 | 每笔选「全员均摊」或「个人开销」，自动算出每人应收应付和转账建议 |

- 多人记账要写上每个人的称呼（2–12 人）。每台设备第一次打开账单时，选一次「你是谁」。
- 约定谁付钱谁记账。全员的账存在服务器上，所有人共享；个人开销只存在自己的手机上，别人看不到，也不参与均摊。
- 「完整账单」入口显示存储状态。云端账单可用同一攻略链接和旅行口令在不同设备查看。静态版账单只保存在当前浏览器。点问号查看详细说明。

## 安装

### 一行命令安装

在终端运行这条命令，即可给 Codex 安装 v2.4。安装工具需要 Node.js 22.20 或以上版本。[Vercel Skills CLI](https://github.com/vercel-labs/skills)

```bash
npx skills add Jinkyluo/Tripfreely-skill@v2.4 --skill tripfreely -g -a codex
```

用 Claude Code 时把 `codex` 换成 `claude-code`，用 Cursor 时换成 `cursor`。`-g` 让 Skill 在该 Agent 的各个项目中可用。要装其他已发布版本，把 `@v2.4` 换成对应标签（v2.3 及以前的标签里，skill 名是 `travel-guide`，`--skill` 后面也要跟着换）。安装后开一个新对话，就可以用 `tripfreely` 规划行程。

### Codex 手动安装

需要：电脑上装有 [Node.js](https://nodejs.org/) 20 或以上版本。用 Sites 发布不用另外注册账号；想发布到 Cloudflare 时，才需要一个免费的 Cloudflare 账号。

把这个仓库放进 Codex 的 skills 目录，文件夹名用 `tripfreely`：

```bash
git clone https://github.com/Jinkyluo/Tripfreely-skill.git ~/.codex/skills/tripfreely
```

新版 Codex 的文档把个人 skill 的位置写成 `~/.agents/skills/`。如果装好后找不到这个 skill，换成放在 `~/.agents/skills/tripfreely`，再重启 Codex。

以后更新：

```bash
git -C ~/.codex/skills/tripfreely pull
```

### ChatGPT（推荐）

1. 在这个仓库页面点 **Code → Download ZIP**，下载压缩包（不用解压）。
2. 在 ChatGPT 里打开 **Skills**，选 **Create → Upload from your computer**，上传这个压缩包。
3. 等 ChatGPT 检查完，skill 就能用了。

在 ChatGPT 里不用在自己电脑上装 Node.js。有 Sites 权限时，可以直接发布给同行人。企业或教育版工作区，可能需要管理员先允许上传 skill。

以后更新：重新下载压缩包，再上传一次。

### Claude Code / Claude 桌面版

需要：电脑上装有 [Node.js](https://nodejs.org/) 20 或以上版本。选用 Cloudflare 时，需要先注册一个免费的 Cloudflare 账号。封面图不能生成，可以发一张你自己的照片，或者让 agent 从维基百科找。

```bash
git clone https://github.com/Jinkyluo/Tripfreely-skill.git ~/.claude/skills/tripfreely
```

以后更新：

```bash
git -C ~/.claude/skills/tripfreely pull
```

### 其他 agent

把 `SKILL.md`、`VERSION.txt`、`assets/`、`references/`、`scripts/` 放进一个叫 `tripfreely` 的文件夹，再按该 agent 加载 skill 的方式放到对应位置。运行只需要这几样，其余文件都是开发用的。

装好后，新开一个对话，直接说出你的旅行计划就行。

### 从旧版升级

v2.3 及以前，skill 叫 `travel-guide`，之后改叫 `tripfreely`，功能和数据都不变，已发布的攻略链接照常能用。升级后电脑里会同时有新旧两个，把旧的删掉：

- 用一行命令装的：装好新版后，运行 `npx skills remove travel-guide -g` 删掉旧的。
- 用 `git clone` 装的：先把文件夹改名再更新，例如 `mv ~/.codex/skills/travel-guide ~/.codex/skills/tripfreely`，然后 `git -C ~/.codex/skills/tripfreely pull`。Claude Code 把 `.codex` 换成 `.claude`。
- ChatGPT：上传新版后，在 **Skills** 里删掉旧的 `travel-guide`。

## 数据和隐私

- **行程资料**在 Codex、Claude Code 里存在你电脑上的旅行目录（默认 `~/Documents/Trips/`），不放进 skill 目录。在 ChatGPT 里，agent 会提醒你把 `trip.json` 和网页下载保存，下次发回来就能接着改。
- **在线攻略**部署在你选定的发布平台，访问范围和数据由你在该平台管理。
- **旅行口令**由你亲自在平台的密钥设置里输入，不经过聊天，也不写进文件。
- **个人清单和个人开销**只存在各自的设备上，不上传。
- **封面图**优先用你提供的照片；其次在 Codex、ChatGPT 里按目的地生成；都不行时用维基百科图片，并在封面上注明作者和授权。

## 现在的状态

v2.0 是内测版。以下几项还没有完整验证，欢迎反馈：

- 真实的 Cloudflare 和 ChatGPT Sites 部署，包括第一次发布和发布前把网页改动拉回的检查；
- iPhone 真机上的拖动排序和键盘弹出时的表现；
- 电脑宽屏下的显示效果。

---

# 开发说明

下面给开发者和参与开发的 agent 看。skill 运行时读的是 `SKILL.md`，这份 README 不影响 skill 的行为。参与开发前先读 [AGENTS.md](AGENTS.md)：Codex 直接读它，Claude Code 通过 [CLAUDE.md](CLAUDE.md) 读到同一份。

## 目录

```
SKILL.md                    skill 入口：agent 的执行规则（运行时加载）
VERSION.txt                 版本号与发版状态
README.md / CHANGELOG.md    介绍、开发说明与改动记录（不影响运行）
.gitignore                  git 的忽略规则
AGENTS.md / CLAUDE.md       给参与开发的 agent 的协作规则
references/                 SKILL.md 按需读取的详细流程
  planning-workflow.md        规划对话流程
  trip-format.md              trip.json 格式；example.json 是示例行程（加州到纽约，13 天）
  themes.md / note-theme.md   网页主题（只有笔记风格一个）
  publishing-sites.md         发布到 ChatGPT Sites
  publishing-claude.md        在 Claude 里发布：只查 Claude 自带能力，再用 Cloudflare
  publishing-workbuddy.md     发布到 WorkBuddy：原生托管 + 云数据库，单独一条路
  publishing-general.md       其他 agent：先查自带云端发布，再用 Cloudflare；含 Cloudflare 完整步骤
scripts/build.mjs           构建脚本：trip.json → 网页 / 发布目录
scripts/pull-itinerary.mjs  把在线网页上改过的行程拉回 trip.json（重新发布前运行）
scripts/fetch-cover.mjs     从维基百科取封面图
assets/
  template.html layout.css themes/plush-note.css fonts/   网页模板、样式、主题、字体
  client.js                 网页前端逻辑（行程、清单、记账）
  site-worker.mjs           在线版后端：Cloudflare Worker + D1，Sites 版和 Cloudflare 版共用
  migrations/               D1 表结构：账单（0000）、网页上改过的行程（0001）
  gallery.*                 组件预览页
tests/                      测试（见下文）
tools/release.mjs           发版脚本（只给开发用，不进用户版）
```

## 输出

| 参数 | 产物 | 账单存在哪 | 同行人需要 |
|---|---|---|---|
| `--cloudflare dir` | Worker + D1 迁移 + `wrangler.json` | 创建者 Cloudflare 账号里的 D1 | 链接 + 口令，免注册 |
| `--site dir` | Sites 发布目录（`.openai/hosting.json`） | ChatGPT Sites 的 D1 | 链接 + 口令，免注册 |
| `--local guide.html` | 自包含 HTML，只用于电脑预览和备份 | 打开它的浏览器的 localStorage | 不交给同行人 |

另有 `--gallery file.html`，生成组件预览页，用来检查主题。Claude Artifact 版（`--claude`）在 v2.0 去掉了。

所有模式共用同一个 `client.js`，用 `data.mode` 区分：`local`、`online`（Sites 和 Cloudflare）、`gallery`。在线版的账单请求都经过 `client.js` 里的 `api()`，由 `site-worker.mjs` 处理：revision 冲突返回 409，重复提交同一笔是幂等的。

## 开发流程

1. 直接改这个目录。要在本机试用开发版，就把 agent 的 skills 目录里的 `tripfreely` 链接到这里，例如 `~/.codex/skills/tripfreely` 或 `~/.claude/skills/tripfreely`，新开的会话会立即用上改动。这台电脑目前链接的是 `~/.claude/skills/travel-guide`。
2. 跑测试（`tests/itinerary.test.mjs` 用到 Node 自带的 `node:sqlite`，需要 Node 22.5 以上）：

   ```bash
   node tests/build.test.mjs
   ```

   ```bash
   node tests/fetch-cover.test.mjs
   ```

   ```bash
   node tests/itinerary.test.mjs
   ```

3. 改了网页或账单逻辑，就生成一份本地版，用浏览器打开看一遍：

   ```bash
   node scripts/build.mjs references/example.json --local /tmp/guide.html
   ```

4. 在 [CHANGELOG.md](CHANGELOG.md) 的「未发版」下记一条，写明是谁（哪个 agent 或人）改的、改了什么、测了什么。
5. 用 git 提交（规则见 [AGENTS.md](AGENTS.md) 的「git」一节）。逐行的改动看 `git log` / `git diff`，CHANGELOG 是给人看的摘要。

## 发版

### 规则

- **命名**：上一级目录 `Documents/Skills/travel-guide-skill/` 里放这几样东西——
  - 用户版：`Tripfreely-vX.Y.zip`，版本号随发版变化，由发版脚本自动命名（v2.3 之前叫 `travel-guide-release-vX.Y.zip`）；
  - 开发版：`travel-guide-dev/` 文件夹，名字固定不变，不带版本号（它的路径被 `~/.claude/skills/tripfreely` 链接和各 agent 引用）；
  - 用户手动留的备份，例如 `travel-guide-backup-v1.1.zip`、`tripy-old-backup.bundle`，发版脚本不会动它们。
  - 文件夹和 zip 的名字都只用英文、数字和连字符，不用中文、空格和括号，避免 agent 在命令行里转义出错。开发版当前基于哪个版本看 `VERSION.txt`，之后的改动看 CHANGELOG「未发版」。
  - zip 里面的文件夹始终叫 `tripfreely/`（v2.3 及以前叫 `travel-guide/`），和 SKILL.md 的 `name` 一致，安装时不用改名。开发版文件夹和网页存在手机里的数据名称仍带 `travel-guide`：用户看不到，也不改，改了会让已存的账单和清单读不到。
- **用户版只给最新版本。** 发版后脚本会删掉旧版本的用户版 zip，只留最新一个。旧版本靠 git 标签找回，比如：`git archive --format=zip --prefix=travel-guide/ -o Tripfreely-v1.0.zip v1.0 SKILL.md VERSION.txt assets references scripts`。
- **用户版只含运行必需的文件**，按白名单打包：`SKILL.md`、`VERSION.txt`、`assets/`、`references/`、`scripts/`。README、CHANGELOG、AGENTS/CLAUDE、`tests/`、`tools/`、`.gitignore`、`.git` 一律不进用户版。白名单写在 `tools/release.mjs` 的 `SHIP` 里。
- **新增文件放对位置**：skill 运行时要用的放进上面那几个目录；只给开发用的放到 `tests/` 或 `tools/`，或者放在根目录。放错位置的话，用户版里会缺文件，或者混进开发文件。
- **版本号**用 `vX.Y`。修 bug、改文案升 `X.Y.Z` 的最后一位；新增功能升 `Y`；行为或数据格式不兼容的大改升 `X`。
- **什么时候发版**：只有用户要求时才发。agent 平时只提交，不发版。
- **只从 `main` 发版。** 需要试用的大改放在 `draft` 分支上，用户确认后再合并进 `main`。规则见 AGENTS.md 第 12 条。
- `VERSION.txt` 写的是最近一次发版的版本号；发版之后、下次发版之前的改动记在 CHANGELOG「未发版」下。

### 步骤

先预检，这一步什么都不改：

```bash
node tools/release.mjs v1.0 --agent "<你是谁>" --dry-run
```

通过后正式发版：

```bash
node tools/release.mjs v1.0 --agent "<你是谁>"
```

脚本会依次做这些事，任何一步失败都会停下：
1. 检查工作区干净、标签不重复。
2. 跑三组测试。
3. 预打包，在解压出来的副本上检查文件白名单，并用包里的示例行程试构建一次。
4. 把 CHANGELOG「未发版」下的条目归到新版本号下，并改写 `VERSION.txt`。
5. 提交 `发版 vX.Y`，打标签。
6. 用 `git archive` 按白名单从标签打出 `../Tripfreely-vX.Y.zip`，解压检查通过后，删除上一级目录里旧版本的用户版 zip。

## 已知未验证

- Cloudflare 版只在 `wrangler dev --local` 里测过，还没在真实账号上部署过。没验证的有：`d1 create --update-config` 能否写回 `wrangler.json`、首次部署要选 `workers.dev` 子域名。
- ChatGPT Sites 版没有在真实的 Sites 上部署过 v2.0，包括合并后的建库脚本清单。
- iPhone 真机、电脑宽屏下的行程编辑。
