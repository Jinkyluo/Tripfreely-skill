# 在 Claude 里发布（Claude Code、Claude 桌面版）

给运行在 Claude 产品里的 agent 用。顺序和 SKILL.md「交付方式与运行环境」一致：先查 Claude 自己的发布能力，没有合适的就用创建者自己的 Cloudflare。

## 第一步：只查 Claude 生态自己的发布能力

检查范围只限 Claude 本身：Claude 自带的工具，以及创建者在 Claude 里已连接的官方服务。第三方云平台不在这一步查，放到第二步之后作为备选。

下面几条都满足，才把它列为首选：

1. **创建者免费部署**：不用另外付费，或已包含在创建者现有的 Claude 订阅里。
2. **同行人免注册**：返回稳定的 HTTPS 链接，同行人打开就能看，不用注册或登录 claude.ai。
3. **在线功能完整**：能保存共享账单和网页上改过的行程，并在服务端核对旅行口令。

已经核对过、不满足的：

- **Claude Artifact**：同行人要有 claude.ai 账号，并被逐个邀请或在同一组织内，不满足免注册，不用来发布攻略。旧版用 Artifact 发布过的攻略还能打开，但不再更新；需要迁移时，先确认创建者同意另发链接。

都不满足时，直接走第二步，不要向用户推荐不满足这三条的 Claude 工具。

## 第二步：发布到创建者自己的 Cloudflare

Claude Code 和 Claude 桌面版都能运行命令行，用 Cloudflare 发布。具体命令按 [通用发布流程](publishing-general.md) 的「第二步：发布到创建者自己的 Cloudflare」执行，包括：

- 「Cloudflare · 谁能用」：检查 `node -v`、`npx wrangler --version`、`npx wrangler whoami`。
- 「Cloudflare · 创建者要做的事」：创建者自己注册和 `wrangler login`，agent 不经手密码和令牌。
- 「Cloudflare · 首次发布」：构建、建 D1 数据库、建表、部署、创建者本人设口令、核对、记录、交付。
- 「Cloudflare · 更新」和「Cloudflare · 出错时」。

在 Claude 里要注意：

- **登录要在创建者自己的终端里做。** `npx wrangler login` 会弹出浏览器，请创建者在自己的终端运行并点「允许」。Claude 运行在远程或云端会话、弹不出浏览器时，按通用流程改用创建者自己设置的 `CLOUDFLARE_API_TOKEN`，不要让创建者把令牌发到对话里。
- **设口令时，请创建者自己运行 `npx wrangler secret put EXPENSE_PASSPHRASE`。** 这条命令会提示输入口令，口令只经过创建者自己的终端，agent 不经手。创建者说「已设置」后再继续核验。
- **封面图。** Claude 不能生成图片。用创建者发来的照片；没有时用 `scripts/fetch-cover.mjs` 从维基百科取一张，并在封面上注明作者和授权。
- **没有命令行的 Claude 环境**（例如 claude.ai 网页聊天）：照样整理行程资料、生成本地网页，然后告诉创建者「要发给同行人用，请到 Claude Code 或 Claude 桌面版里发布」。

## 第三步：其他兼容云平台

创建者指定了别的云平台，或 Cloudflare 用不了时，按 [通用发布流程](publishing-general.md) 的「第三步：其他兼容云平台」逐项核对，全部满足才列为备选。

## 已发布过的旅行

- `publish/cloudflare/wrangler.json` → 按通用流程的「Cloudflare · 更新」在原目录更新，链接、数据库和口令都不变。
- `publish/claude.json` → 旧版 Claude Artifact，见上面第一步。
