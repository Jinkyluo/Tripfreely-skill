# 发布到 Claude Artifact

在 Claude（Claude Code、Claude 桌面版、claude.ai）中发布攻略时用这份流程。攻略网页发布成一个 Claude Artifact，共享账单存在这个 Artifact 自带的数据库里，同行人在同一个链接里看攻略、一起记账。用户明确要求「做好直接发布」时，在行程资料足够并生成攻略后接续执行；不要再次询问已经明确的发布授权。若用户只要本地攻略或还在讨论方案，不主动发布。

## 先确认适不适合

**同行人门槛比 Cloudflare 版、Sites 版高：每个人都要有 claude.ai 账号、登录，并由创建者逐个邀请。** 没有「链接加口令、免注册」这种方式。

- 适合：同行人都在同一个 Claude 团队或企业组织里，例如公司团建、出差。
- 不适合：和朋友、家人出行，同行人没有 Claude 账号。这时按 SKILL.md「交付方式与运行环境」推荐 Cloudflare，或者交付本地文件。

列这个选项给用户时，必须把上面这句门槛原样讲清楚，不能只说「一键发布」。

| | Claude Artifact |
|---|---|
| 构建参数 | `--claude publish/claude-guide.html` |
| 账单存储 | Artifact 数据库，集合 `expenses`，每天一份文档 `expenses/<日期>` |
| 谁能记账 | claude.ai 分享设置里有写权限的人 |
| 账单口令 | 不使用，也不要生成 |

## 首次发布

1. **准备公开资料**。从行程草稿生成 `public-trip.json`，只放可以给同行人看的路线、航班和地点，剔除订位编号、私人地址等不宜分享的信息。
2. **构建页面**。在这趟旅行的目录里运行：

   ```bash
   node "<skill>/scripts/build.mjs" public-trip.json --claude publish/claude-guide.html --cover cover.jpg
   ```

   主题、封面、图标参数与本地版相同。产物是一个自包含 HTML，账单读写会走 Artifact 数据库。
3. **发布**。用 Artifact 工具发布 `publish/claude-guide.html`：
   - `capabilities: {"db": {}}`：共享账单靠它，必须声明。
   - `icon: "map"`，`description` 写一句目的地和日期。
   - 发布前按 Artifact 工具要求加载 `artifact-design` 技能；页面已有完整版式，不需要重新设计，只需确认符合页面约定。
4. **记录链接**。把返回的 Artifact 链接写进旅行目录的 `publish/claude.json`：

   ```json
   { "tripId": "<trip.id>", "url": "https://claude.ai/...", "publishedAt": "YYYY-MM-DD" }
   ```

   以后更新都用这个链接，不要新建 Artifact，否则账单会丢在旧链接里。
5. **核对**。用 ArtifactData 对 `expenses` 集合做一次 `list`。首次发布应为空，这是正常的；不要写入示例账单。打开链接确认攻略能显示、「旅行费用」能打开。
6. **交付**。把链接交给创建者，按下一节的表格说明同行人需要什么、怎么邀请。不要声称已经公开或已分享给同行人：分享只能由创建者在 claude.ai 完成。

## 分享与记账权限

Artifact 默认只有创建者能看。同行人能做什么取决于创建者在 claude.ai 的「分享」里怎么设置：

| 同行人情况 | 看攻略 | 看账单 | 记账 |
|---|---|---|---|
| 没有 claude.ai 账号或没登录 | 不确定，平台文档没写明 | 不能 | 不能 |
| 已登录，权限是 Viewer 或 Commenter | 能 | 能 | 不能 |
| 团队版或企业版同组织成员，设为 Contributor 或 Editor | 能 | 能 | 能 |
| 个人版：创建者用邮箱邀请为 Editor | 能 | 能 | 能 |

- 免费 claude.ai 账号能否被邀请并记账，平台文档没有写明，不要向用户承诺。
- 只读的人点「＋ 记一笔」时，页面会提示请创建者调整权限，不会报错崩溃。
- 未登录的人打开时，页面会提示「共享账单需要登录 claude.ai 后在攻略页面中打开」，攻略部分照常显示。

## 更新

- 内容更新：改 `trip.json` → 重新生成 `public-trip.json` → 用同样的 `--claude` 命令重建 → 用 Artifact 工具带 `url`（取自 `publish/claude.json`）发布到同一个 Artifact。不在当前会话发布过的，先用 `action: "read"` 读一次再发布。
- 更新时不传 `capabilities`，沿用已声明的 `db`；账单数据跨版本保留。
- 账单按日期 ID 存储。删掉或改掉某天的日期 ID，那天已有的账单就不会再显示（数据仍在库里）。要改有费用记录的日期前，先用 ArtifactData 读出 `expenses/<旧日期>`，告诉用户这笔账会受影响，经同意后再改。
- 发布失败时保留本地 HTML 和 `publish/claude.json`，报告失败环节，下次继续用同一个链接重试。

## 同时要离线版

Artifact 版需要联网并登录 claude.ai 才能记账。需要离线看的同行人，另外用 `--local guide.html` 生成本地文件发给他们；本地版的账单只保存在各自的浏览器里，不会和在线账单同步。
