# 改动记录

格式：新的在上。每条写清**谁改的**（人或 agent，例如 Claude Code、Codex）、**改了什么**、**测了什么**、**还没验证什么**。未发版的改动记在「未发版」下，发版时移到对应版本号下。

## 未发版

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 【draft 第 1 步】精简交付方式：去掉 Claude Artifact，本地文件只作预览

- 按 `tools/draft-plan.md` 第 1 步做，只在 `draft` 分支上，打了标签 `draft-1`。
- **去掉 Claude Artifact：**
  - 删除 `assets/claude-ledger.js`、`references/publishing-claude.md`、`tests/claude-ledger.test.mjs`、`tests/mock-artifact-db.js`。
  - `scripts/build.mjs` 去掉 `--claude`，现在传这个参数会直接报错。`assets/client.js` 去掉 `claude` 模式的两处分支。
  - 已经发布的 Artifact 攻略照样能打开，但不能再更新。SKILL.md「已发布过的旅行」写明，要更新就用 Cloudflare 或 Sites 另发新链接。
- **本地文件只作电脑预览和备份：**
  - SKILL.md 的规划进度、执行清单、问卷、交付方式和推荐规则都改成以在线链接交付。问卷 3A 也改为在线发布，并写明「1 个人不写名单，2 个人以上必须写名单」。
  - 两种在线方式都不可用时，照样生成攻略资料和本地文件，并告诉用户到能运行命令行的 agent 里发布，不提供其他替代方式。
  - `references/planning-workflow.md`、`references/trip-format.md` 同步修改。
- **「账单口令」统一改叫「旅行口令」：**
  - 改了口令弹窗的标题和标签（`assets/template.html`）、服务端的两条提示（`assets/site-worker.mjs`，Cloudflare 和 Sites 共用，只改了文字）、组件预览，以及构建提示。
  - 文档里也一起改了，包括 `references/publishing.md`（Sites，只改了两处叫法）。
  - 运行时秘密的名字 `EXPENSE_PASSPHRASE` 没改。
- **开发规则：** `AGENTS.md` 第 3 条改为「本地文件和在线版保持一致」，第 5 条和 `tools/release.mjs` 的测试清单去掉 claude-ledger。README 的目录、输出表和已知未验证也同步改了。
- **测试：**
  - `tests/build.test.mjs` 去掉 Claude 版构建的检查，新增 1 项：Artifact 相关文件已删除，网页里没有 claude 模式，`--claude` 会报错。共 64 项。`fetch-cover` 10 项。
  - 手动构建本地、Sites、Cloudflare 三种输出：弹窗是「输入旅行口令」，服务端提示已经改好。
- **未验证：** 没有在真实的 Cloudflare 或 Sites 上部署；iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 【draft】写下草稿版方案

- 新增 `tools/draft-plan.md`，记下用户已确认的决定：精简交付方式、4 种账单类型、统一多人账本、个人自定义分类、手机端行程编辑，以及开发顺序和验收场景。只在 `draft` 分支上有。
- 未验证：方案里的功能都还没开始做。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 新增草稿分支规则，只能从 main 发版

- 用户要求这一轮大改（精简交付方式、统一多人账本、行程编辑）先做成草稿版，体验不好能马上回滚。
- `AGENTS.md`：新增第 12 条。大改在 `draft` 分支上做，`main` 只放确认过的版本；合并要用户同意；切换分支就能在试用和回滚之间来回。git 一节允许 `git switch` 和 `git merge`。
- `tools/release.mjs`：不在 `main` 分支时拒绝发版。`README.md` 的发版规则补了一句。
- 测试：三组测试通过；在 `draft` 分支上运行 `--dry-run`，被拒绝。
- 未验证：无。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 个人清单去掉事项之间的分隔线

- 用户认为卡片去掉阴影后，清单里的横线显得多余，决定去掉；账单行的分隔线不改。
- `assets/layout.css`：`.packing-item`、`.packing-empty`、`.packing-add` 去掉 `border-top`。事项、标题下方和「新增事项」上方都不再有线，靠左侧一列圆形勾选框区分各行。每行最小高度从 44px 改为 48px，空清单提示同步改为 48px。编辑模式的输入框和删除按钮布局不变。
- 账单（`.expense-row`）左边是项目、右边是金额，保留分隔线方便对齐，没有改。
- `references/note-theme.md` 补了这条规则。`tests/build.test.mjs` 新增 1 项，共 64 项。
- 测试：三组共 89 项通过。在浏览器 393×852 下打开本地版测试页：清单各行 `border-top` 都是 0，行高 48px；看过平时和编辑中的截图，没有错位。测试文件和临时服务已删除。
- 未验证：iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 页面卡片统一去掉阴影

- 用户觉得有的卡片有阴影、有的没有，太乱，决定都去掉。原因是白卡片共用 `--card-shadow`，只有照片卡在主题里单独关掉了阴影。11-26 曾按用户意见给当日提示卡统一加阴影；这次是用户改为统一不要。
- `assets/themes/plush-note.css`（笔记风格）：
  - `--card-shadow` 改为 `none`。航班票、住宿卡、当日提示、日账单卡、完整账单入口、个人清单卡、照片卡都只有 8% 暖墨细描边。
  - 交通票没有边框，`filter` 只留 0.6px 的细轮廓，去掉下面那层投影。
  - `--receipt-shadow` 改写成原来的阴影值，不再引用 `--card-shadow`。
  - 面板、弹窗（`--modal-shadow`）、菜单、悬浮按钮的阴影不变。完整账单小票用的是单独的 `drop-shadow`，也不变。
- `references/note-theme.md`：两处写「双层柔影」的改为没有阴影；顺带修正一句过时的说明（「全程总金额」卡已改成完整账单入口）。
- 测试：`tests/build.test.mjs` 新增 1 项，共 63 项：卡片没有阴影，交通票只留细轮廓，浮层和小票的阴影还在。另两组共 25 项通过。浏览器 393×852 量过各卡片的阴影：航班票、住宿、当日提示、照片、日账单、完整账单入口、个人清单都是 none；「记一笔」面板和导出按钮仍有阴影。看过第一天的截图，交通票轮廓清楚。测试文件和临时服务已删除。
- 未验证：iPhone 真机；暗色环境下白卡片和底色的对比。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 「添加分类」的「只能用于个人开销」改为红色标签

- 用户认为这条要强提醒，希望用红色描边的标签。`assets/template.html`：标题右边加 `#customCategoryTag` 胶囊（浅红底、红色描边和文字，颜色同删除按钮 `--error-ink`），说明文字去掉这一句，只留「只保存在这台设备上。长按自定义分类可以改名或删除」。
- 标签只在 AA 时显示（`assets/client.js`：`hidden = !splitOn`）。本地版没有全员账目，自定义分类所有账都能用，不显示。
- `assets/layout.css`、`assets/gallery.js`（示例里显示标签）、`references/note-theme.md`、`tests/build.test.mjs`（结构检查）已同步。
- 测试：三组共 87 项通过。浏览器 393×852 看过 AA 测试页的卡片，标签在标题右边一行放得下；本地版测试页的标签是隐藏的。测试文件和临时服务已删除。
- 未验证：iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 自定义分类改用图标，不再显示名称首字

- 用户觉得自定义分类的方块里显示文字不好看，希望预留一些常用图标。
- `assets/client.js`：
  - 新增 `customIcons`，共 12 个现有的线性图标：flight、train、ferry、car、fuel、passport、mobile、luggage、coffee、cash、card、dress。
  - `iconHints` 按名称关键词推荐图标，例如机/航 → 飞机，签/证/护照 → 证件，卡/网/流量 → 手机，行李/托运 → 行李。
  - 自定义分类改存 `[{ name, icon }]`；旧的纯名称数据按名称推荐图标，推荐不出来时用图钉。
  - 「添加分类」卡片里多了图标选择：输入名称时自动选中推荐的图标，手动点过后不再自动换；没有图标时不能保存，会提示「请选一个图标」。修改分类时带出原来的图标，可以换。
  - 方块里显示所选图标，去掉 `.cat-letter`。
- `assets/template.html`：卡片里加 `#customCategoryIcons`。`assets/layout.css`：图标选择一行 6 个、40px，选中变深色。`assets/gallery.js`：示例选中飞机。`references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 的自定义分类检查改为检查图标：推荐图标、存过的图标保留、不认识的图标改为推荐。三组共 87 项通过。
- 浏览器 393×852 实测 AA 测试页：输入「签证」自动选中证件；手动改成银行卡后把名字改为「签证费」，图标不再变；保存后方块显示银行卡图标。输入「伴手」没有推荐，直接保存被拦下，选了行李后保存成功。长按「签证费」打开修改，图标是银行卡。测试文件和临时服务已删除。
- 未验证：iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 自定义分类：6 个预设 + 最多 2 个个人分类

- 用户的方案：预设 6 个分类，再支持 2 个自定义分类；自定义分类只给个人用，不支持团队分摊。默认是 6 个预设加一个虚线框「添加」，点开输入名称，加好的分类接在后面，满 8 个后不再显示「添加」。
- 做法：自定义分类存在本机（`localStorage` 的 `travel-guide-categories-v1:<行程 id>`），只给只存在本机的账用——本地版的所有账目、AA 的个人开销。全员账目照旧只能用 6 个预设，所以 **`site-worker.mjs`、`claude-ledger.js`、数据库都没改**，已发布的攻略也不用为此重新部署。
- `assets/client.js`：
  - `customCategories()`：最多 2 个、最多 4 个字、不和预设重名；一本账和没写成员的在线版返回空。
  - `renderCustomTiles()`：在预设后面插入自定义方块（显示名称第一个字）和「添加」。`syncCustomTiles()`：归属是全员均摊时，自定义方块变淡、不能选；已选中的会被取消并提示。
  - 添加和修改共用一个小卡片：保存时检查名称；改名会把这台设备上已记的账一起改；删除要点两次，已记的账保留原分类名。长按 550ms 或右键打开修改，长按结束时的那次点击不会选中分类。
  - 保存和编辑前多一道检查：自定义分类不能存成全员账目。
  - 编辑一笔时，如果它的自定义分类已经被删，面板里会临时保留这个分类，可以原样保存。
  - 完整账单按分类时用 `billCategories()`：预设、自定义，再加上账里还有的其他分类名。原来只列预设分类，名单之外的账会被漏掉，这次一起修了。
- `assets/template.html`：新增「添加分类」小卡片 `#customCategoryDialog`。输入框 id 是 `customCategoryText`，不带「Name」，免得 iOS 弹出联系人自动填充；也不用 `maxlength`，免得打断拼音输入。
- `assets/layout.css`：分类网格一行 4 个，图标放回 46px；新增虚线「添加」、淡化的自定义方块、小卡片的样式；去掉 6 列时为窄屏加的规则。
- `assets/gallery.js`：新增「自定义分类」示例。`references/note-theme.md`、`SKILL.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 3 项，共 62 项（自定义分类的数量、长度、重名和开放范围；按分类看账单不漏分类；界面结构和只能存为个人开销）。另两组共 25 项通过。
- 浏览器实测（港币测试页，模拟数据库）：
  - AA：默认 6 个预设加「添加」，两行 4 + 3；全员均摊时添加「机票车票」，方块变淡，点一下有提示；切到个人开销后能选，记了 HK$100，存在本机的个人账里。再加「签证」后满 8 个，「添加」消失。重名、超过 4 个字都会被拦下。长按「机票车票」改名为「机票」，已记的那笔一起改名。长按「签证」删除后「添加」重新出现。删除「机票」后编辑那笔账，分类仍是机票；完整账单按分类时，个人账单里有「机票」一组。
  - 单人本地版：添加「行前」后直接选中，记了 HK$50，存在本地账里。
  - 一本账：只有 6 个预设，没有「添加」。
  - iPhone SE 尺寸（375×667）、AA、8 个分类时，面板高 624px，不用滚动。
  - 测试文件和临时服务已删除。
- 未验证：
  - iPhone 真机上的长按：可能会触发系统菜单或文字选择，已加 `-webkit-touch-callout:none` 和禁止选择，但没有实测。
  - 改名、删除只能靠长按，读屏用户没有其他入口。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 「记一笔」面板：分类图标缩小、归属靠左、关闭按钮去底色

- 用户看了六个分类的截图，提了三点：
  - 分类有点挤：图标从 46px 缩到 42px（13px 圆角，里面的线性图标 22px → 20px）。393px 宽时图标间距从约 13px 变成约 17px，375px 时约 15px；360px 以下的窄屏缩到 38px，仍是一行。
  - 归属为什么在右边：原来 `.owner-choice` 用 `margin-left:auto` 推到右边，和「项目」的输入文字起点不一致。改为靠左。顺带修了「项目」一行的间距：通用的 `.expense-form label{gap:6px}` 盖掉了 `.add-row` 的 12px，现在两行内容都从同一处开始（393px 宽时都在 78px）。
  - 关闭按钮没居中、去掉底色：「×」原来是文字字符，字形不在正中。改为线性 SVG 图标（22px、灰色，悬停变墨色），去掉圆形底色，点按区域 40px；右边往外挪 8px，让图标的右边缘和下方卡片对齐；上移 2px 和标题居中对齐。
- 改动的文件：`assets/template.html`（关闭按钮换成 SVG）、`assets/layout.css`、`tests/build.test.mjs`（关闭按钮的结构检查）、`references/note-theme.md`。
- 测试：三组共 84 项通过。浏览器实测港币 AA 测试页：393px 和 375px 截图看过；量过「×」图标中心和按钮中心重合，和标题在同一水平线；320px 时六个图标 38px、没有横向滚动，归属两个胶囊不换行。测试文件和临时服务已删除。
- 未验证：iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 新增「玩乐」分类，分类改为六个

- 用户同意加一个分类，放门票、演出、一日游、体验、按摩 SPA 这类原来只能记进「其他」的花销。顺序：住宿、交通、餐饮、玩乐、购物、其他；图标用已有的 `ticket`。
- **影响两个平台：** `assets/site-worker.mjs`（Cloudflare 版和 Sites 版共用）和 `assets/claude-ledger.js` 的分类校验都加了「玩乐」。已经发布的攻略要重新部署，否则服务器会拒绝「玩乐」账目；以前记的账不受影响。改之前已向用户说明。
- `assets/client.js`：`categories` 和 `categoryIcons` 加「玩乐」，完整账单按分类排序、长图和 Excel 都跟着这个顺序。`assets/template.html`：加第六个分类单选。
- `assets/layout.css`：分类网格改 6 列；360px 以下的窄屏图标缩到 40px、间隙 4px，仍放一行。
- `references/note-theme.md` 已同步。
- 测试：
  - `tests/build.test.mjs` 新增 1 项，共 59 项：网页、Worker、Claude 账单三处的分类列表一致，含玩乐；分类单选检查改为 6 个。
  - `tests/claude-ledger.test.mjs` 新增 1 项，共 15 项：玩乐分类可以保存。
  - `tests/fetch-cover.test.mjs` 10 项通过。
- 浏览器实测港币 AA 测试页：393px 时六个 46px 图标一行，间距约 13px；375px 时约 11px；320px 时图标缩到 40px，没有横向滚动。用数字键盘记了一笔「玩乐 HK$200」，通过模拟数据库保存，完整账单按分类时排在餐饮和其他之间。测试文件和临时服务已删除。
- 未验证：没有用真实的 Cloudflare 或 Sites Worker 保存「玩乐」账目，只在构建测试里检查了分类列表；iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 「记一笔」分类不给默认值，必须自选

- 用户指出「记一笔」默认选中「其他」，要求不给默认值，分类是必选项。
- `assets/template.html`：去掉「其他」的 `checked`，分类单选组加 `aria-required="true"`。
- `assets/client.js`：
  - 打开面板时五个分类都不选中，焦点放在第一个分类上（不选中它），系统键盘照样不弹出。
  - 新增 `askCategory()`：没选分类就点「完成」或「再记一笔」，或者编辑时保存，会提示「请先选择分类」，五个图标方块闪一下（`.category-grid.is-missing`，1.2 秒；系统开启减少动态效果时只显示描边）。
  - 「再记一笔」后分类也清空，下一笔重新选（原来保留上一笔的分类）。归属仍然保留。
  - 编辑已记的一笔时，选中它原来的分类，不变。
- `assets/layout.css`：提示用的浅红底和 `--alert-ink` 描边。`references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 的分类检查改为没有默认值、不选不能保存、再记一笔会清空，共 58 项；另两组共 24 项通过。浏览器 393×852 实测港币 AA 测试页：打开面板没有选中的分类；输入 HK$10 直接点完成，出现提示、图标闪红，没有保存；选交通后点「再记一笔」，记下一笔、面板还开着、分类已清空；编辑「早茶」时选中的是餐饮。测试文件和临时服务已删除。
- 未验证：iPhone 真机。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 「记一笔」项目输入框改 id，尝试去掉 iOS 的「自动填充联系人」

- 用户在 iPhone 上截图：点「项目」输入时，系统键盘上方出现「自动填充联系人」一栏。输入框已有 `autocomplete="off"`，iOS 没理会。推测是 id `expenseNewName` 里的「Name」让 Safari 当成了填姓名的框，改名为 `expenseItem`（`assets/template.html`、`assets/client.js`、`tests/build.test.mjs`），代码里加了注释说明原因。
- 同一张截图里数字键盘没出现是原有设计：输入项目时数字键盘先收起，按键盘的完成后再出现，没有改。截图里金额显示「$68」，说明手机上的是今天改动前的旧版本。
- 测试：三组共 82 项通过。浏览器 393×852 实测港币 AA 测试页：点「项目」时数字键盘收起，按回车后重新出现；用数字键盘记了「高铁 HK$120」；点这一笔编辑时项目名正常带出。测试文件和临时服务已删除。
- 未验证：iPhone 真机上「自动填充联系人」是否真的消失。如果还在，下一步可以试 `autocomplete` 换成别的值，或者给输入框加 `name` 属性。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 费用页的完整账单入口不显示金额，右侧加「›」按钮

- 用户决定费用页底部的卡片不再显示金额：AA 时全员加个人的合计不是任何人的真实花费。卡片改为「完整账单」和灰字「查看全部费用」，右边是 36px 浅灰圆形「›」按钮（`.trip-total-go`，CSS 画的箭头），单人、一本账、AA 三种模式都一样。
- 11-27 曾按用户意见去掉卡片上金额后面的「›」（`.trip-total-arrow`）；这次是用户重新要求在右侧放按钮，并且去掉了金额，不是改回原来的样子。
- 改动的文件：`assets/template.html`（去掉 `#expenseTripTotal`）、`assets/client.js`（`renderTotals` 不再写全程总额）、`assets/layout.css`、`assets/gallery.js`（示例改名「完整账单入口」）、`references/note-theme.md`、`SKILL.md`（「点费用页底部的「完整账单 ›」打开完整账单」）。
- 测试：`tests/build.test.mjs` 的出票口检查加上新卡片结构，共 58 项；另两组共 24 项通过。浏览器 393×852 看过港币 AA 测试页：卡片显示正常，点「›」能打开完整账单。测试文件和临时服务已删除。
- 未验证：没在 iPhone 真机上看。日账单的「当天合计」在 AA 时仍是全员加自己个人的合计，这次没改。

### 2026-11-30 · Claude Code（Claude Opus 5.5）· 完整账单：标题、两部分结构、结算默认收起、货币符号

- 用户用香港行程的截图指出：
  - 账单名字不对：标题用的是封面小标题 `badge`（「广州往返」），改为行程标题 `title`。页脚只写日期，没有日期时整行隐藏（`.bill-footer:empty`）。
  - 结算放在后面并可以收起：`#billSettle` 挪到 `#billContent` 后面。第二部分（AA 的「全员结算 · N 人均摊」、一本账的「按记账人 · 不分摊」）默认收起，只有标题和「展开 / 收起」胶囊按钮，不显示结论。展开状态存在 `settleOpen`，在线版定时刷新时不会被收回去。
  - 账单拆成全员账单和个人账单：AA 分摊时顶部的总金额分两行「全员账单」「个人账单」，不再加在一起（原来 HK$118 + 个人 HK$300 显示成 HK$418，每个成员看到的都不一样）。明细也分两段，「按日期 / 按分类」一个开关同时作用于两段；全员明细写「Ron 付」，个人明细不写归属。一本账和单人账单还是一个「全程总金额」和一段明细。
  - 货币符号：美元写 `$`，人民币写 `¥`，其他会混淆的写全称号（HK$、JP¥、AU$、SGD）。新增 `currencyFormat()`，`money` 和 `moneyIn` 都用它。
  - 导出不加选项（用户说「统一」）：PNG 长图和页面一致，明细按两部分画，第二部分不管页面上收没收起都完整画出，一本账也画「按记账人」。Excel 没改，仍是每笔一行，带归属列。
  - 「我的花费」一行改为「应摊 HK$59 + 个人 HK$300　HK$359」，不再重复写「我的花费」。
- 改动的文件：`assets/template.html`、`assets/client.js`（`billParts`、`billTotals`、`billSettle`、`settleHtml`、`toggleSettle`、`loggerLines`，去掉 `settlementHtml`、`loggerHtml`）、`assets/layout.css`、`assets/gallery.js`（结算示例可展开收起，新增一本账示例）、`references/note-theme.md`、`SKILL.md`（交付时说明账单分两部分、导出会带上自己的个人账单）。
- 没动 `site-worker.mjs`、`claude-ledger.js`，账单接口不变。
- 测试：`tests/build.test.mjs` 新增 3 项，共 58 项：账单标题、页脚、结算位置和默认收起；AA 时全员和个人分开合计；货币符号。另两组共 24 项通过。浏览器 393×852 实测港币测试页（Claude 版，模拟数据库）：
  - AA（Ron、Yuzi）：总金额 HK$118 / HK$300 两行，明细两段，结算默认收起，展开后 Ron 应付 HK$9，导出的长图和页面一致。
  - 一本账：一个总金额 HK$118，第二部分「按记账人 · 不分摊」默认收起，展开后 Ron HK$50、Yuzi HK$68。
  - 单人本地版：没有第二部分，按分类排序正常，标题「香港三日游」，页脚只有日期。
  - 组件库无报错。测试文件、临时服务和本机记录都已删除。
- 未验证：
  - 没在 iPhone 真机上看。
  - 费用页的「全程总金额」卡片（打开账单的入口）在 AA 时仍是全员加个人的合计，这次没改。
  - Excel 没有按两部分分表，结算也不在 Excel 里。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 多人一本账不分摊（3B 也填成员）

- 用户希望问卷 3B（同行人记在一本账里、不分摊）也提供全部成员，信息更完整，只是不算 AA。
- `scripts/build.mjs`：新增 `split`（只能是布尔值，默认 `true`）。3B 写 `members` 加 `"split": false`。
- `assets/client.js`：新增 `splitOn`，一本账模式下：
  - 仍然选一次「你是谁」；每笔的胶囊显示「我记」或「Alice 记」。
  - 没有「全员均摊 / 个人开销」一行，也没有个人账目。
  - 完整账单用新的 `loggerHtml`，显示「按记账人 · 不分摊」，每人一行记了多少，不给转账建议；长图里也没有结算。
  - 3C 的分摊模式不变。
- `assets/template.html`：「你是谁」的说明改为不分模式的「你记的每一笔都会标上你的名字」。
- 文档：
  - `SKILL.md` 第 4 题改为「选了 3B 或 3C 的话」，资料对照表分成 3A、3B、3C 三行。
  - `references/trip-format.md` 新增 `split` 说明；`references/note-theme.md` 写明一本账的显示。
- 测试：`tests/build.test.mjs` 新增 1 项，共 55 项（`split` 写入和校验、客户端开关）；另两组共 24 项通过。两人一本账的 Claude 测试页（模拟数据库）实测：没有归属行；胶囊显示「Alice 记」「我记」；账单按记账人合计 ¥600（Ron ¥120、Alice ¥480）。测试文件和本机记录已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 账单问卷第 3 题改为三个选项

- 用户指出上一版漏了「只有自己在本地记账」。`SKILL.md` 第 3 题改为「账怎么记？」，三个选项：A 只有我自己记，存在我的手机上（本地文件就够）；B 同行人一起记在一本账里，不分摊（需要在线发布）；C 同行人一起记，分清全员均摊和各自开销并自动算 AA（需要在线发布）。第 4 题改为选 3C 时请提供全部成员的称呼。
- 配套规则：一个人出行按 3A 处理；「都行」时按 3A；第 3 题的答案同时决定交付方式（3A 本地文件，3B 和 3C 在线发布）；选 B 或 C 却只要本地文件时，说明本地文件的账别人记不进来。「写进行程资料」表改成 3A、3B 不写 `members`，3C 写 `members`。
- 测试：`tests/build.test.mjs` 的 SKILL 检查跟着改，共 54 项；另两组共 24 项通过。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 账单问卷第 3、4 题改问法

- 用户指出，夫妻和家人不一定需要分账，第 3 题要问的是「要不要分开算」，不是「谁来记」。`SKILL.md` 第 3 题改为「账单要不要分开算？A. 不用分，大家的花销记在一本账里（例如夫妻、家人）　B. 要分，分清全员均摊和各自的开销，最后自动算出谁该给谁多少（需要在线发布）」。第 4 题改为「请提供全部成员的称呼（包括你自己）」。「都行」时的默认做法改为记在一本账里，并说明选 3A 时在线版的同行人仍可以一起记，只是不分摊。
- 测试：`tests/build.test.mjs` 的 SKILL 检查加上新问法，共 54 项通过；另两组共 24 项通过。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 账单改为可选模块，生成前用问卷确认

- 用户希望账单作为单独模块：生成网页前确认要不要；要的话追问结算货币、是否多人记账、有哪些人；不要就只有行程和清单。
- `SKILL.md`：
  - 新增「账单模块（可选）」一节，包括四题的账单问卷（要不要记账、结算货币、谁来记、每个人的称呼）、跳题规则和「都行」时的默认做法、答案对应的 `trip.json` 字段、开启后网页里有什么、交付时要告诉同行人的事。
  - 原来散在「生成和分享」和「交付方式」里的记账交互、货币和多人账单说明，都挪进这一节。
  - 执行清单加「确认账单模块」一步。
  - 交付推荐加第 0 条：没开账单时不需要口令和数据库。
  - 描述改为「可选开启记账模块」。
- `references/planning-workflow.md`：两段货币和多人账单的问法，改为指向 SKILL 的问卷。`references/trip-format.md`：新增 `ledger` 字段说明。
- `scripts/build.mjs`：
  - 新增 `ledger`（只能是布尔值，默认 `true`），关闭时清空 `members`。
  - 关闭账单又要在线发布时，构建会提示不需要账单口令和数据库。
- `assets/client.js`、`assets/layout.css`：关闭账单时移除「旅行费用」栏目，栏目改成两格，下划线宽度和位置跟着调整。绑定已移除栏目的地方加了空值保护。
- 测试：`tests/build.test.mjs` 新增 2 项，共 54 项：关闭后的页面和数据；`ledger` 的取值；SKILL 有独立模块和问卷。另两组共 24 项通过。浏览器里看过关闭账单的曼谷副本：只有两个栏目，下划线对齐，个人清单正常。测试文件已删除。
- 未验证：关闭账单后用 Cloudflare 或 Sites 实际发布。Worker 的账单接口还在，只是网页不会调用；`references/publishing.md` 按规则没改。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 归属胶囊写清是全员还是个人

- 用户反馈：日账单里「Ron」和「个人」其实都是自己，看着像两个人。`assets/client.js` 新增 `ownerChip`：全员账目显示「全员 · 我付」或「全员 · Alice 付」，没有记账人时显示「全员 · 未指定」，个人账目仍是「个人」。完整账单和 Excel 的归属列改为「全员 · Ron 付」，导出给别人看时用真名。组件库的多人示例和 `references/note-theme.md` 已同步。
- 测试：三组共 76 项通过。在两人多人账单的 Claude 测试页（模拟数据库）里看过三种胶囊，测试文件和本机记录已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记账人挪到费用页最底下

- 用户希望「记账人」和每日行程的地图选择一样放在底部。`assets/template.html`：`#expenseMe` 从日账单卡片上方移到全程总金额下面，文字改为「记账人 Ron · 切换」。`assets/layout.css`：居中 12px 灰字，样式和 `.map-pref` 一致；打开完整账单时一起隐藏。`assets/gallery.js` 的多人账单示例同步放到底部。`references/note-theme.md` 已同步。
- 测试：三组共 76 项通过。在两人多人账单的 Claude 测试页（模拟数据库）里看过：底部显示正常，打开账单时隐藏，返回后重新显示。测试文件和本机记录已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 左滑删除改为圆形浅红按钮

- 用户希望左滑露出的删除和编辑面板里的删除一样。`assets/layout.css`：`.expense-row-delete` 从整块深红改为 44px 圆形，浅红底、深红图标，放在露出的 72px 中间；按下时颜色加深。`references/note-theme.md` 已同步。组件库里单一币种的示例，货币按钮改为不可切换的样子（`assets/gallery.js`）。
- 测试：三组共 76 项通过；手机宽度下看过左滑效果和组件库。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 币种：结账货币加当地货币

- 按用户方案：
  - 创建时问清结账货币，网页预设结账货币和当地货币两种。
  - 记账时可以选当地货币，单项显示所选货币。
  - 当天合计和全程总额固定用结账货币。
- 用户同意了三条补充：每笔记下当时的汇率；单项下面加「≈ 折算」；记一笔默认当地货币。
- `scripts/build.mjs`：新增 `localCurrency`、`exchangeRate`（1 单位当地货币折合多少结账货币）和 `rateDate`。两种货币不同但没填汇率时会报错；货币相同时汇率为 1。
- `assets/site-worker.mjs`、`assets/claude-ledger.js`（三个平台共用，用户已确认）：账目可以带 `currency`、`original`（原币金额，按 1/100 计）和 `rate`，三项都合规时才保存。`cents` 始终是结账货币金额，所以旧的合计、结算和导出逻辑不用改；旧账目照常读取。
- `assets/client.js`：
  - 新增 `moneyIn`、`isForeign`、`rateNote`、`entryRate`、`settled` 和 `amountFields`。
  - 「记一笔」的货币按钮可以在两种货币间切换：默认当地货币，之后记住上次的选择；外币金额下方显示「≈ 折算」；每人均摊按折算后的金额计算。
  - 编辑外币账目时，币种不变就沿用当时的汇率，换了币种才用当前汇率。
  - 金额统一用简短货币符号（`narrowSymbol`），例如 ฿。
- 显示：
  - 单项显示原币金额，下方灰色「≈ ¥…」。
  - 完整账单的明细注明原币，页脚上方写参考汇率；PNG 长图页脚附汇率。
  - Excel 有外币账目时，多「原币种」「原金额」两列。
- `assets/template.html`、`assets/layout.css`：货币按钮、折算小字、`#billRate`。
- 顺带修了一个小问题：左滑删除的红色按钮，平时用 `visibility:hidden` 藏起来，滑动或打开时才显示。原来行宽落在小数像素时，按钮边缘会透出一条浅线。
- 文档：
  - `references/trip-format.md`：货币相关字段说明。
  - `references/planning-workflow.md`：生成前问结账货币，出国时查参考汇率。
  - `SKILL.md`、`references/note-theme.md` 已同步。
- 模拟用的曼谷攻略设为 CNY 结账、THB 当地，汇率 0.196（2026-11-19 的中间价参考，来自公开汇率网站）。
- 测试：
  - `tests/build.test.mjs` 新增 5 项，共 52 项：货币字段、缺汇率报错、记一笔结构、Worker 保留原币、Excel 原币列。
  - `tests/claude-ledger.test.mjs` 新增 2 项，共 14 项。
  - `tests/fetch-cover.test.mjs` 10 项通过。
- 浏览器实测（393×852，用 THB 的测试副本）：
  - 本地版：默认 THB，฿1,180 ≈ ¥231.28；下次打开记住 THB；切换 CNY 记 ¥628，当天合计 ¥859.28；编辑外币账目时显示原币；完整账单显示汇率说明。
  - 两人多人账单（模拟数据库）：每人均摊 ¥115.64；服务器保存了原币和汇率；结算用人民币。
  - 测试文件和本机记录已删除。
- 未验证：
  - 没有自动更新汇率，旅途中汇率变化要重新生成攻略。
  - 日元等没有小数的货币，键盘仍然允许输入小数点。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔面板三处对齐

- 用户指出三处问题：
  - 删除图标没居中：旁边空的「确认删除」文字位加上间距，把图标往右推了 3px。改为空的时候不显示（`#expenseDeleteText:empty`）。
  - 「项目」下面多一条线：原来的分隔线只在最后一行去掉，普通账单的归属行虽然隐藏了，仍算作最后一行。改为只在可见的相邻行之间画上边线。
  - 「归属」一行没居中：`fieldset` 有浏览器自带的内部排版，导致内容比行中心高 8px。归属改成普通 `div`（`role="radiogroup"` 不变）。
- 改动的文件：`assets/template.html`、`assets/layout.css`、`tests/build.test.mjs`（结构正则跟着改）。
- 测试：三组共 69 项通过。在两人多人账单的 Claude 测试页（模拟数据库）里实测：删除按钮和图标的中心重合；归属文字、选项和这一行中心相差不到 1px；单人账单的项目行没有下边线。测试文件和本机记录已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 日账单去掉编辑模式：点一笔编辑、左滑删除、可撤销

- 用户的方案第 2、3 点（币种切换放到之后）：去掉表格式编辑模式和拖动排序；点一笔进入「记一笔」面板编辑；每笔左滑露出删除。按用户确认：编辑时隐藏「再记一笔」，排序去掉，不加常用词。
- `assets/template.html`：
  - 日账单卡片去掉「编辑」按钮。
  - 「记一笔」面板头部加左上「‹」返回和右上红色删除（删除图标内联）。
- `assets/client.js`：
  - 删除 `draft`、`saveDraft`、`moveRow`、表格行输入、拖动和键盘排序的处理；`abandonDraft` 只保留为忙碌守卫。
  - 新增 `openEditor`、`saveEdit`、`deleteRow`、`restoreRow`、`writeSharedDay` 和 `writePersonalDay`。
    - 共享账目整天 PUT，带版本号；遇到 409 会刷新并提示重试。
    - 个人账目写在本机。
    - 自己的账目可以在全员和个人之间移动；别人记的全员账，归属不能改。
  - 行用 Pointer 事件处理左滑（72px），竖向滑动交给页面滚动；点行编辑，Enter 编辑，Delete 删除。
  - 提示条支持「撤销」按钮，显示 5 秒。
  - 新增线性图标 `trash`。
- `assets/layout.css`：
  - 编辑态头部、确认删除、行的滑动和背后的红色删除、带操作的提示条。
  - 编辑时 0 键占两格。
- `assets/gallery.js`：用「左滑一笔露出删除」和「编辑一笔：返回与删除」两个示例，替换原来的「费用编辑、分类、拖拽与删除」。
- 文档：`SKILL.md` 的按钮规则、`references/note-theme.md` 已同步；`references/trip-format.md` 图标列表加 `trash`。
- 测试：
  - `tests/build.test.mjs` 共 47 项：日账单测试改为检查没有编辑模式、有点击编辑和删除；头部测试加了返回、删除和编辑态隐藏。
  - 另两组共 22 项通过。
- 浏览器实测（393×852）：
  - 本地版测试副本：点一笔改金额，合计跟着变；模拟左滑后露出删除，点了不会打开编辑；删除后「撤销」能恢复到原位；编辑里删除要点两次；返回不保存。
  - 两人多人账单的 Claude 测试页（模拟数据库）：Alice 的全员账归属被锁定；自己的账改成个人开销后，服务器上去掉、本机留下。
  - 测试文件和本机记录已删除。
- 未验证：iPhone 真机的左滑手感，以及和页面纵向滚动是否冲突。
- 遗留：编辑行用的下拉分类菜单（`enhanceCategoryPickers`）和 `.expense-row.editing` 样式已经没有地方用了，这次没删，留给之后清理。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔改为自带数字键盘的记账面板

- 用户参考一个记账 App 的界面，确认按草图做：项目只用普通提示，不写「可不填」；键盘只放加号。
- `assets/template.html`，「记一笔」面板（加了 `add-sheet` 类）：
  - 分类改为五个带图标的方块。
  - 「项目」和多人账单的「归属」合成一张小卡片，归属是「全员均摊 · 每人 ¥…」和「个人开销」。
  - 金额行显示货币代码、算式和总额。
  - 底部是 4×4 数字键盘：「完成」占两行，「再记一笔」作为一个键。
  - `#expenseNewCost` 改为隐藏字段。
- `assets/client.js`：
  - 新增 `amountTotal`、`renderAmount` 和 `pressKey`：最多两位小数、九位整数，可以用加号连加，末尾的小数点或加号不影响计算。
  - 实体键盘可以输入数字、小数点、加号和退格；在项目框里按回车只会收起键盘。
  - 项目框获得焦点时加 `is-typing`，数字键盘先收起。
  - 打开面板时聚焦选中的分类，不调起系统键盘。
  - 金额为空时提示「请先输入金额」。
  - 每人均摊金额随金额和归属实时更新。
  - 新增线性图标 `more`（「其他」）。
- `assets/layout.css`：图标方块、小卡片、金额行和键盘的样式；删掉上一版的 `#expenseAddMoreBtn{order:-1}`。Codex 那套可见视口和字段区滚动的结构保留，键盘放在固定的操作区。
- `assets/gallery.js`：表单示例显示演示金额，按键时只弹提示。`references/trip-format.md` 图标列表加 `more`。`SKILL.md`、`references/note-theme.md` 已同步。
- 测试：
  - `tests/build.test.mjs` 共 47 项，另两组共 22 项通过。
  - 分类、按钮和 Codex 的结构测试都改为匹配新的结构。
  - 新增两项：键盘结构；金额计算（加号、末尾符号、上限）。
- 浏览器实测（393×852）：
  - 用两人多人账单的 Claude 测试页（模拟数据库）：
    - 输入 45+83 显示 ¥128，「每人 ¥64」。
    - 金额为空时不能保存。
    - 第三位小数输不进去；删除键正常。
    - 实体键盘可以输入。
    - 「再记一笔」清空后继续记；「完成」保存并关闭。
    - 真实点击项目框时数字键盘收起。
    - 面板约 548px。
  - 曼谷攻略（普通账单）和组件库都看过。
  - 测试文件和本机记录已删除。
- 未验证：iPhone 真机上项目框弹出中文键盘时的布局。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔再精简：去掉日期，归属写进选项，项目可不填

- 用户觉得上一版太丑，提了三点：
  - `assets/layout.css`：「记一笔」不再显示右侧的日期小字，标题改为 19px；金额框去掉数字增减箭头。
  - `assets/template.html`：归属选项改为「全员均摊 / 个人开销」，去掉下方说明小字。`assets/client.js` 删除 `updateOwnerHint`，`assets/layout.css` 删除 `.expense-owner-hint`。
  - `assets/client.js`：项目可以不填，留空时用所选分类做名称，提示改为「项目（可不填）」，只校验金额。日账单里，名称和分类相同时不再重复显示分类胶囊。
- `SKILL.md`、`references/trip-format.md`、`references/note-theme.md` 已同步。`tests/build.test.mjs` 里 Codex 的可见视口测试不再依赖已删除的说明元素。
- 测试：三组共 68 项通过。两人多人账单的 Claude 测试页（模拟数据库）里试过：只填金额、选「餐饮」后保存，记为「餐饮 ¥128」，名称后面没有重复的分类胶囊。测试文件和本机记录已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔压进一屏：金额在前，字段更紧凑

- 用户在 iPhone 上看到「记一笔」超出屏幕，要求控制在一屏内，并把费用放第一，后面依次是名称、分类、归属。这一版沿用了 Codex 上一条的结构：面板跟随可见视口，标题和按钮固定，字段区单独滚动。
- `assets/template.html`：
  - 字段顺序改为：金额、项目、分类、归属。
  - 「费用」「项目」「分类」「归属」这些字段名改成只给读屏，页面上不显示，靠输入框提示和胶囊本身说明。
  - 金额输入框加 `enterkeyhint="next"`；项目加 `autocomplete="off"`，不再弹出「自动填充联系人」。
- `assets/layout.css`：
  - 新增 `.sr-only`。
  - 「记一笔」的标题和日期放在同一行。
  - 金额用 24px 大字。
  - 输入框 46px，分类和归属胶囊 36px，字段间距 10px。
- `assets/client.js`：
  - 打开面板和「再记一笔」后都聚焦金额。
  - 在金额框按回车会跳到项目，不会直接提交。
  - Codex 的紧凑模式触发阈值从可见高度 360px 调到 390px，410px 仍是常规样式。
- `references/note-theme.md` 已同步。
- 测试：
  - `tests/build.test.mjs` 新增 1 项，检查字段顺序、聚焦金额、回车跳转和关闭自动填充。
  - 原有分类测试改为匹配只给读屏的字段名。
  - Codex 的可见视口测试照常通过。
  - 共 46 项；另两组共 22 项通过。
- 浏览器实测：用两人多人账单的 Claude 测试页（模拟数据库），模拟 393px 宽，所有字段都显示（包括归属和说明）：
  - 面板自然高度约 374px。
  - 键盘上方可见高度为 410px 和 380px 时，一屏放下不用滚动；340px 时差 14px，由字段区滚动处理。
  - 保存正常。
  - 测试文件和本机记录已删除。
- 未验证：iPhone 真机的数字键盘高度，以及输入法候选栏出现时的实际可见高度。

### 2026-11-27 · Codex · 修复键盘遮住「记一笔」面板

- 手机端按键盘上方实际可见视口的顶部偏移和高度定位「记一笔」。标题、关闭按钮和保存操作留在面板边缘，中间字段独立滚动；空间较小时收紧面板间距，并让当前输入框在字段区内可见。
- 测试：构建、Claude 账单适配和封面测试共 67 项通过。Chromium 在模拟 iPhone 安全区、视口偏移和 265px 可见高度下验证了本地版、在线版和 Claude 版（共享账单使用模拟数据）的字段滚动、连续记账和保存关闭；桌面验证了居中和关闭。
- 未验证：iPhone 真机的中文键盘与数字键盘。

## v1.1（2026-11-27）

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 组件库补上选择导航地图

- `assets/gallery.js`：表单区新增「选择导航地图（国内行程四个选项）」示例。复制实际的 `#mapPicker` 面板，四个选项可以点选切换当前项，不保存任何设置。
- 测试：三组共 66 项通过；在手机宽度下看过组件库。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔：右上角关闭，加「再记一笔」

- 用户要求把「取消」移到卡片右上角变成「×」，原来的位置改成「再记一笔」。
- `assets/template.html`：
  - 「记一笔」卡片右上角加圆形关闭按钮（沿用 `#expenseCancelBtn`）。
  - 底部两个按钮都是提交：「确认新增」（`value="done"`）放在前面，所以回车就是确认；「再记一笔」（`value="more"`）用 CSS `order` 显示在左边。
- `assets/client.js`：按 `event.submitter` 区分两个按钮。点「再记一笔」时，保存后面板不关，清空项目和金额，保留分类和归属，光标回到项目，提示「已记录，接着记下一笔」；提交过程中两个按钮都禁用。
- `assets/layout.css`：关闭按钮样式；底部面板打开时，手机上的提示消息改到屏幕顶部，不再挡住按钮。
- `assets/gallery.js`：表单示例改用右上角关闭按钮来重置。`SKILL.md`、`references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 44 项；另两组共 22 项通过。浏览器里用另一个旅行 ID 的测试副本试过：「再记一笔」连续记两笔都保存了，第二笔用回车确认后面板关闭，「×」能关闭，提示显示在顶部。测试副本和它的本地账单已删除。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 记一笔和选地图改为底部弹出

- 用户希望这两个弹窗改成从底部往上的形式。`assets/template.html` 给 `#expenseModalBackdrop` 和 `#mapPicker` 加上 `sheet` 类。
- `assets/layout.css`：在 780px 以下，这两个弹窗贴底铺满宽度，只有上方两角是圆角，顶部有把手，滑出动画 340ms；底部留出安全区；开启减少动态效果时不播放动画。宽屏仍在中间弹出。
- `assets/client.js`：
  - 新增 `liftSheets`，按可见视口算出被键盘挡住的高度，写入 `--kb`，打开面板时和视口变化时都会更新，面板会抬到键盘上方。
  - 选地图的面板点外面可以关闭。
- `references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 43 项；另两组共 22 项通过。在手机宽度下看过两个底部面板。
- 未验证：没在真机上确认键盘弹出时面板的位置。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 导航地图可选：Google、Apple、高德、百度

- 和用户讨论后定下：
  - 按地区提供地图：海外给 Google 和 Apple；中国大陆给高德、百度、Apple、Google；港澳台四个都给。
  - 每台设备第一次点「导航」时选一个地图，之后默认用它；每日行程底部一行小字可以「更换」。
  - 高德和百度打开时，搜索框里已经填好关键词，用户点结果再点「路线」，不用重新输入。
- `scripts/build.mjs`：新增可选字段 `maps`，包括 `region`（`overseas` 为默认，或 `domestic`、`both`）和 `city`；构建时写出可用地图列表；未知地区会报错。
- `assets/client.js`：
  - `navigationUrl` 支持四种地图：
    - Google 是路线链接。
    - Apple 用 `daddr` 和出行方式。
    - 高德用 `uri.amap.com/search`，带城市并尝试唤起 App。
    - 百度用 `place/search`，带城市，没填城市时用「全国」。
  - 导航链接都带上 `data-nav-target`。没选过地图时，点导航先弹出选择框，选完立刻用所选地图打开。
  - 选择按旅行 ID 存在本机。
- `assets/template.html`、`assets/layout.css`：新增「用哪个地图导航」弹窗，选项是全宽胶囊，当前选中的是深色；每日行程底部加一行「导航使用高德地图 · 更换」，没选过时显示「现在选」。
- 文档：
  - `references/trip-format.md`：`maps` 字段说明；`navigation` 的写法按地区区分。
  - `references/planning-workflow.md`：新增「导航关键词规则」。海外用当地语言或英文名加城市；国内用「城市 + 中文名」，并填 `maps.city`；港澳台用中文名，必要时附英文。
  - `SKILL.md`：加了摘要。
- 测试：`tests/build.test.mjs` 新增 4 项，共 42 项。内容包括：海外默认提供两个地图，页面有选择入口；国内提供四个；未知地区报错；四种链接都带上关键词。另两组共 22 项通过。
- 浏览器实测：
  - 用国内测试页（上海 武康大楼）：第一次点导航会弹出四个选项，选高德后立刻打开，之后所有链接都换成高德；切换百度、Apple 时链接正确。
  - 实际打开高德和百度的链接，搜索框里都已填好「上海 武康大楼」，百度直接定位到上海的武康大楼。
  - 曼谷攻略底部那行显示正常。测试文件和本机记录已删除。
- 未验证：
  - 没在真机上确认装了高德、百度或 Apple 地图时，会不会直接唤起 App。
  - 高德的网页版在测试浏览器里地图加载较慢。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 多人账单：全员账目和个人账目

- 和用户讨论后定下的方案：
  - 多人账单只分「全员」和「个人」两种，不做部分人分摊，少数情况大家自己解决。
  - 每台设备第一次打开账单时选一次「你是谁」；之后约定谁付钱谁记账。
  - 全员账目存进共享账单、记下记账人，最后全员均摊，并给出转账建议。
  - 个人账目只存在这台设备上，别人看不到，也不参与均摊。
- `scripts/build.mjs`：新增可选字段 `members`，要求 2–12 个、每个不超过 16 字、不能重复，少于两个人时报错。
- `assets/site-worker.mjs` 和 `assets/claude-ledger.js`（Cloudflare、Sites、Claude 三个版本共用的账单数据，已向用户说明影响）：账目可以带可选字段 `by`（记账人），去掉首尾空格，不超过 16 字。其它字段和接口都没变，旧账目照常读取。
- `assets/template.html`、`assets/layout.css`：
  - 口令弹窗里加「你是谁」名字胶囊。新增单独的「你是谁」弹窗，用在已经登录或 Claude 版的情况。
  - 「记一笔」加归属「全员 / 个人」，下方一行说明。
  - 费用页顶部加「记账人 Ron · 切换」。
  - 账目加归属胶囊。
  - 完整账单加 `#billSettle` 结算区。
- `assets/client.js`：
  - 多人模式只在 `members` 不少于两人且不是本地文件版时开启。
  - 身份、个人账目、上次选的归属都按旅行 ID 存在本机；个人账目再按身份分开。
  - `visibleRows` 合并共享账目和自己的个人账目。编辑保存时拆开：个人账目写回本机，共享账目只在有变化时才提交。
  - `settlement`：按分均摊，零头补给前面的人，按最少转账给出建议，并统计没有记账人的旧账目。
  - 完整账单、PNG 长图显示结算；Excel 多一列「归属」。
- `assets/gallery.js`：新增「多人账单：归属、记账人与结算」示例。
- 文档：
  - `references/planning-workflow.md`：三人以上，或两人但各自付钱时，问一句要不要多人账单。
  - `references/trip-format.md`：`members` 字段说明。
  - `SKILL.md`：交付时怎样告诉同行人。
  - `references/note-theme.md`：相关视觉规则。
- 测试：
  - `tests/build.test.mjs` 新增 4 项，共 38 项：成员名单校验；均摊和转账建议，个人账目不参与；按分取整和未指定记账人的提示；页面结构，本地版不开启。
  - `tests/claude-ledger.test.mjs` 新增 2 项，共 12 项：保留记账人；名字过长时不保存。
  - `tests/fetch-cover.test.mjs` 10 项通过。
- 浏览器实测：用 4 人的 Claude 版测试页，加上内存数据库模拟。
  - 第一次打开会问你是谁。
  - Ron 记一笔全员、一笔个人，切成 Jack 后看不到 Ron 的个人账目。
  - 结算金额正确，编辑个人账目会保存在本机，导出的长图带结算。
  - 测试文件和本机记录都已删除。
  - 曼谷攻略（普通账单）表现不变，原有账单总额仍是 ¥2,130。
- 未验证：
  - 没有在真实的 Cloudflare、Sites 或 claude.ai 上部署实测。
  - 本地文件版写了 `members` 也不会开启多人账单，这是有意的设计。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 账单口令只需输入一次：90 天滑动续期

- 用户希望账单口令不要反复输入。原来是输入后 7 天固定过期，使用中不顺延，出发前一周输过的话，旅途中会再要求输入。
- `assets/site-worker.mjs`（Cloudflare 版和 Sites 版共用，已先向用户说明影响并获同意）：
  - 会话有效期改为 90 天。
  - 已登录的账单请求成功后，如果离上次发放超过一天，就顺延到 90 天后，一天最多续一次。
  - `isAuthorized` 改为返回到期时间。
  - 新增 `handleLedger`，账单读写逻辑没变。
  - 改 `EXPENSE_PASSPHRASE` 或 `EXPENSE_SESSION_KEY` 仍会让所有旧登录失效。
  - 旧的 7 天会话在下一次使用时会直接续成 90 天。
- 已发布的攻略要重新生成、发布后才生效。Claude Artifact 版没有口令，不受影响。账单接口的请求和返回格式没变，所以 `claude-ledger.js` 不用改。
- `SKILL.md` 写明交付在线链接时怎么跟同行人说明。
- 测试：`tests/build.test.mjs` 新增 4 项，共 34 项，直接调用生成的 Cloudflare Worker：
  - 登录 Cookie 的 Max-Age 是 90 天。
  - 刚登录时不重复续期。
  - 模拟 10 天后访问，会顺延到 90 天后。
  - 换口令后旧 Cookie 返回 401。
  - 另两组各 10 项通过。
- 未验证：没有真的部署到 Cloudflare 或 Sites 上实测，也没在 Safari 里确认长期 Cookie 不会被提前清掉。HttpOnly、由服务器设置的第一方 Cookie 一般不受 Safari 7 天上限的影响。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 当日提示保留和清单重复的提醒

- 用户希望当日提示保留原来那种提醒，和清单重复没有关系。`references/planning-workflow.md`「个人清单规则」改为：出发前要办、又和某一天有关的事，清单和当日提示可以都写，清单用来打勾，当日提示在那一天再提醒一次原因和做法；当天现场才做的事仍只写进当日提示。`SKILL.md` 摘要同步。
- 模拟用的曼谷攻略（临时目录，不在仓库里）恢复了 D1「入境」「元旦营业」、D3「订位」三条原提示，清单不变。
- 测试：三组共 50 项通过（只改了文档）。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 个人清单的生成规则

- 改名「个人清单」后，生成规则跟着调整。`references/planning-workflow.md` 新增「个人清单规则」一节：
  - **分组**：必备是不做就影响行程的（证件、入境手续、支付、网络、待确认的关键预订）；建议是让旅程更顺的。
  - **待确认预订**：方案里每个待确认的预订都对应一条事项。
  - **写法**：要办的事写成「动作 + 对象」并带上截止时间；要带的东西用括号补条件；每项不超过 16 个字，英文和数字按半个字算。
  - **和当日提示分工**：清单只放出发前要完成的事，当天现场才做的留给当日提示。
  - **数量和顺序**：整份 6–10 项，必备不超过 6 项，按要办的先后排。
  - **更新**：改名会丢勾选，改之前要告诉用户。
- `SKILL.md` 放了摘要；`references/trip-format.md` 的示例换成新写法。
- 按新规则更新了模拟用的曼谷攻略（临时目录里的 `trip.json`，不在仓库里）：
  - 清单改为必备 6 项、建议 4 项，加进了待确认的机票、酒店和 Supanniga 订位。
  - D1「入境」「元旦营业」、D3「订位」三条当日提示改成当天现场的做法，不再和清单重复。
  - 浏览器里看过：名称没变的「护照（有效期 6 个月以上）」仍是勾选状态，改名的事项要重新勾；用户之前自己新增的「流量卡」也还在。
- 测试：三组共 50 项通过（这次只改了文档，没改代码）。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 「物品清单」改名「个人清单」，可以记待办事项

- 用户提出改名，让清单既能放要带的东西，也能放出发前要办的事：
  - 栏目「物品清单」改为「个人清单」。
  - 两组「必带物品 / 建议携带」改为「必备事项 / 建议事项」。
  - 按钮和提示里的「物品」都改为「事项」，输入框占位改为「例如：换汇、订餐厅」。
- 改动的文件：`assets/template.html`、`assets/client.js`、`assets/gallery.js`。
- 本地存储键 `travel-guide-packing-v1` 和 `trip.json` 的 `packing.essentials / suggested` 字段都没变，已有的勾选和自定义事项会保留。
- 文档：
  - `SKILL.md`、`references/planning-workflow.md`、`references/trip-format.md`：预填时既列物品，也列入境登记、换汇、预约等事项。写明清单只存在当前设备的当前浏览器，在线版也不在同行人之间共享，所以叫「个人清单」。
  - `SKILL.md` 的「添加到主屏幕」一段改准确：账单在服务器上，桌面和浏览器看到同一份；口令和个人清单存在本机，桌面图标和浏览器各存一份。删去本地文件版那句，手机上的本地文件一般没法添加到主屏幕。
  - `README.md`、`references/themes.md`、`references/note-theme.md` 同步改名。
- 测试：`tests/build.test.mjs` 原有的分组检查改为新名称，并检查 `client.js` 里不再出现「物品」，共 30 项；另两组各 10 项通过。手机宽度下看过曼谷攻略：栏目、分组、新增按钮都是新名称，之前勾选的 3 项仍是勾选状态。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 添加到主屏幕后全屏，封面铺到状态栏后面

- 用户希望封面照片铺到最顶上。普通浏览器标签页做不到，状态栏归浏览器管，所以保留上一条的封面同色方案；另外支持「添加到主屏幕」后全屏打开。
- `assets/template.html`：加入 `apple-mobile-web-app-capable`、`mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style: black-translucent`。
- `assets/layout.css`：
  - 新增 `--safe-top: env(safe-area-inset-top)`。封面文字的上边距和封面高度都加上它。
  - 吸顶栏改为 `top: var(--safe-top)`，停在状态栏下方。吸顶后状态栏后面淡入一条暖纸底（`body::before`，由 `html.nav-pinned` 控制）。
  - 最小高度也扣掉这段。
- `assets/client.js`：吸顶判断和吸顶位置都扣掉状态栏高度（`navTopInset`），并切换 `nav-pinned` 类。
- 文档：
  - `SKILL.md` 写明怎样告诉同行人添加到主屏幕。在线版第一次从桌面打开要重新输入口令。本地文件版从桌面打开和在浏览器里打开是两份互不相通的记录。
  - `references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 30 项；另两组各 10 项通过。浏览器里把状态栏高度模拟成 59px：封面铺到顶，文字让出状态栏；下滑后栏目停在 59px 处，状态栏后面有底色；三页切换都落在同一位置。恢复为 0 后，普通浏览器模式的表现和之前完全一样。
- 未验证：
  - 没有在真机上添加到主屏幕实测。
  - 安卓 Chrome 要有 Web App Manifest 才会全屏，这次没有加，安卓上仍是普通书签。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 手机浏览器顶部状态栏跟封面同色

- 用户在 iPhone 浏览器里看到顶部总有一块白色。原因：`theme-color` 用的是主题页面底色 `--bg`（#F5F3F2），浏览器拿它填充状态栏区域，正好在封面上方。
- `scripts/build.mjs`：`theme-color` 改为有封面时用深墨 `--dark`，没封面时用 `--cover-fallback`；同时写出 `--status-tint`。`assets/layout.css`：`html` 背景用 `--status-tint`，下拉回弹露出的顶部也是这个颜色。`assets/client.js`：新增 `tintStatusBarFromCover`，打开网页后按 `background-size: cover` 的裁切取封面照片顶边的平均色，混入 18% 深墨，更新 `theme-color` 和 `--status-tint`。
- `references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 29 项；另两组各 10 项通过。浏览器里曼谷攻略取到的是封面天空的蓝色 #2760A2。
- 未验证：
  - 没有在真机上看效果。iOS 26 的 Safari 对 `theme-color` 的支持有变化，可能改为取页面顶部的背景色，所以这次两处都改了。
  - 页面底部下拉回弹时，露出的也会是这个颜色，而不是暖纸底。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 去掉点按闪色，切换栏目不再上下跳

- 用户反馈两件事：触屏点三个栏目标签会闪底色；下滑后切换栏目，三页起始位置不一样，页面来回跳。
- 诊断：
  - 闪色是手机浏览器自带的点击高亮。
  - 来回跳有四个原因：
    - 费用页、清单页太短，最多只能滚 204px 和 315px，而栏目要滚到约 343px 才吸顶。浏览器被迫往回滚，封面重新露出来。
    - 清单页隐藏日期按钮，吸顶栏从 145px 变成 54px。
    - 清单页顶部间距和另两页不同。
    - 浏览器的滚动锚定会在切换后再挪一次位置。
- 改动：
  - `assets/layout.css`：
    - 全局 `-webkit-tap-highlight-color: transparent`。
    - 三页内容 `min-height: calc(100svh - var(--day-nav-h))`。
    - 清单页顶部间距和另两页统一（主题里也一并统一）。
    - `html` 关闭 `overflow-anchor`。
    - 清单页隐藏日期行时，去掉栏目的下边距，避免它漏到吸顶栏外。
  - `assets/client.js`：
    - 用 `switchKeepingNav` 取代 `revealBelowNav`：切换前先判断栏目是否已吸顶，切换后同步更新 `--day-nav-h`，再立即滚到吸顶位置。
    - 切换日期也走同一逻辑。
  - `assets/gallery.css`：组件库里不套用最小高度。
- `references/themes.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 28 项；另两组各 10 项通过。在手机宽度下实测：从不同滚动位置在三页之间来回切换，栏目已吸顶时都落在同一位置（栏目在顶部，第一张卡片在其下方 24px）；未吸顶时页面不动；切换日期同样。
- 未验证：没有在真机 iOS Safari 上确认点击高亮已消失，以及 `100svh` 在地址栏伸缩时的表现。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 「记一笔」分类改为独立胶囊

- 用户觉得暖灰分段底配色不协调。`assets/layout.css`：`.category-seg` 去掉整条暖灰底，改为五个等宽独立胶囊，白底加细边；选中项改为深色底、白字，和选中的日期按钮一致。结构和单选框逻辑不变。`references/note-theme.md` 已同步。
- 测试：三组共 47 项通过；在 320px 和 375px 宽度下看过组件库的表单。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 「记一笔」的分类改为五格平铺

- 用户希望少点一次。`assets/template.html`：「记一笔」弹窗的分类从下拉改为一行五格分段按钮，底层是原生单选框（`name="expenseNewCategory"`），默认「其他」，`form.reset()` 会恢复默认。`assets/client.js` 提交时从单选组读值。`assets/layout.css` 新增 `.category-seg` 样式，和账单「按日期 / 按分类」一致；表单输入框的选择器排除单选框。
- 编辑账单时每行的分类仍用下拉菜单，那里放不下五格。
- `SKILL.md`、`references/note-theme.md` 已同步；组件库直接复制弹窗，自动更新。
- 测试：`tests/build.test.mjs` 新增 1 项，共 27 项；另两组各 10 项通过。在浏览器 320px 宽度下，用另一份 trip id 的测试副本新增了一笔，选「餐饮」后保存正确，重开弹窗恢复为「其他」；编辑模式的行内下拉仍在。测试副本和它的本地账单已删除，没动原攻略的账单。
- 未验证：线上模式（Cloudflare、Sites、Claude Artifact）没单独测，提交给账单接口的数据结构没变。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 票根提示字号降到 12px

- 用户要求票根提示的字号降一档：`assets/themes/plush-note.css` 中从 13px 改为 12px，和其它卡片的辅助小字一致。`references/note-theme.md` 已同步。
- 测试：三组共 46 项通过；在手机宽度下看过组件库。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 票根提示改为纯文字

- 用户要求票根里的胶囊换成纯文字。`assets/themes/plush-note.css`：去掉白色胶囊底，13px 文字，用浅蓝「·」分隔；到场提醒深蓝加粗，其它灰字。提示外面包了一层 `.flight-notes`（`assets/client.js`、`assets/layout.css`），整体左移一个间距再裁回来，窄屏换行时行首的「·」被裁掉，新行不会以分隔点开头。在 320px 和桌面宽度下看过。`references/note-theme.md` 同步。
- 测试：三组共 46 项通过；在手机宽度下看过组件库。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 交通卡改成票根，路线改为两端圆点的直线

- 用户在四种连线样式里选了 B：扁弧换成压在时间中线上的直线，左端空心圆、右端实心圆，中间是蓝色虚线和交通图标，时长在下方（`assets/client.js` 的 `.flight-line`，`assets/layout.css`）。
- 卡片按用户草图做成票根：白色票面加浅蓝票根（`--flight-stub-bg: #DFEFF8`）。用户反馈两块各自 28px 圆角相接太像两张卡，改为接缝处直边、左右各切一个 9px 半圆缺口（`--ticket-notch`，用 mask 切出），中间一道虚线齿孔。票根里的提示都改成白色胶囊，到场提醒用深蓝字。上一条的浅绿到场提醒由这次的设计取代。卡片不用描边和盒阴影，改用跟随形状的 `drop-shadow`。`.flight-meta` 从 `.flight-body` 里移出来，成为卡片的第二块。
- `SKILL.md`、`references/note-theme.md` 已同步，组件库直接复制卡片，自动更新。
- 测试：三组共 46 项通过，弧线和浅绿的检查改为直线和票根的检查。在 320px、375px 和约 400px 宽度下看过组件库的航班、跨日航班和三种新方式。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 交通卡：弧线贴时间、填充图标、高铁轮船大巴、浅绿到场建议

- 虚线弧从整列中间的大弧改成压在时间这一行的扁弧：两端接近时间数字底部，弧顶放交通图标，时长写在弧下方；跨日时整组下移一行，和时间对齐（`assets/client.js` 的 `.flight-track`，`assets/layout.css`）。
- 交通图标改用填充剪影，新增 `transportModes`：飞机 `flight`、高铁 `train`、轮船 `ship`、大巴 `bus`。`trip.json` 的 `flight.mode` 选方式，默认飞机；`scripts/build.mjs` 遇到未知方式会报错。线性图标 `travelIcons` 不变，当日提示照旧使用。
- 到场提醒从「提前到场 20:00」改为「建议 20:00 到机场」，按方式换成车站或码头；颜色从橘黄改为浅绿（`--tint-green` 底、`#205525` 字），不再像警示。
- 组件库新增「高铁、轮船与大巴」示例，用 `renderFlight` 画三张演示卡。`SKILL.md`、`references/trip-format.md`、`references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 4 项，共 26 项，覆盖四种方式与文案、弧线结构和浅绿配色、高铁行程能构建、未知方式报错；另两组各 10 项通过。在 375px 和 320px 宽度下看过组件库的航班、跨日航班和三种新方式。
- 未验证：Cursor、Codex 等其它 agent 能否按新文档正确填写 `mode`。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 组件库同步本轮账单和物品清单改动

- `assets/gallery.js`：
  - 物品清单示例默认展开第一组的「＋ 新增物品」，能直接看到新间距。
  - 完整账单示例加「重新出票」按钮；点全程总额卡也会滚过去并重新出票。
  - 新增「悬浮返回与导出菜单」示例，菜单默认展开，导出按钮可开合。
  - 新增「导出的 PNG 长图」示例，用真实的 `billPng` 画出演示账单。
- `assets/client.js` 把 `billPng` 传给组件库。`assets/layout.css` 的出票动画选择器放宽为 `.is-printing .bill-receipt`，组件库里也能播放。`assets/gallery.css` 让悬浮按钮在示例里不再固定在屏幕右下角，改为留在卡片里。
- 全程总额卡去掉箭头，组件库直接复制卡片，自动同步。
- 测试：`tests/build.test.mjs` 新增 1 项，共 22 项；另两组各 10 项通过。在浏览器里看过组件库的物品清单、完整账单、悬浮菜单和 PNG 长图。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 小票改为从出票口的缝里出来

- 用户反馈小票像是从出票口底下出来的。现在出票口在下层，小票叠在上层，上沿从最深的那道缝开始，盖住出票口下半截。小票顶部加一道淡阴影，像刚从缝里出来（`assets/layout.css`）。
- PNG 长图同样改为先画出票口、再画小票，`references/note-theme.md` 已同步。
- 测试：三组共 41 项通过；在手机宽度下放大看过网页和 PNG 预览的出票口。

### 2026-11-27 · Claude Code（Claude Opus 5.5）· 账单出票机效果、悬浮按钮和导出

- 物品清单展开「＋ 新增物品」后，按钮和输入框之间加 14px 间距；输入框和「添加」按钮都改成 46px 高、12px 圆角。
- 去掉全程总金额卡上的「›」（`.trip-total-arrow`），用副标题提示可点开。
- 完整账单改成出票机效果：`assets/template.html` 加深色出票口 `.bill-slot`，小票放进 `.bill-feed`，下沿用 mask 做锯齿撕口。每次打开账单，小票从出票口送出（`.is-printing`，约 1.1 秒）；开启减少动态效果时不播放。打开时页面滚到出票口正好在吸顶栏下方。
- 「← 返回费用」从顶部工具栏移到右下悬浮按钮组 `.bill-fab`，旁边是「导出账单」。导出菜单可选「PNG 长图」或「Excel 表格」：
  - PNG 由 `assets/client.js` 按当前排序画在 canvas 上（3 倍分辨率），生成后全屏预览，可点「保存图片」或长按保存。
  - Excel 是浏览器里拼的最小 `.xlsx`：不压缩的 zip，含样式，金额是数字格式，最后一行合计。
  - 两种都不联网，不加依赖。
- 主题里 `.bill-back` 的旧规则已删除；`assets/gallery.js` 改为复制 `.bill-print`。`SKILL.md` 和 `references/note-theme.md` 已同步。
- 测试：`tests/build.test.mjs` 新增 3 项，共 21 项。新增的检查包括：出票口和悬浮按钮的结构；在 Node 里运行导出代码，检查 xlsx 的 zip 条目、CRC、转义和合计行。另两组测试各 10 项通过。另外用 openpyxl 打开了生成的 xlsx，内容和数字格式都正确。在手机宽度的浏览器里看过出票动画、导出菜单、PNG 预览、返回和物品清单间距。
- 未验证：
  - 没在真机 iOS Safari 和微信里试过「保存图片」下载。微信里下载可能无效，所以预览页提示可以长按保存。
  - 没用 Excel、Numbers、WPS 实际打开过。
  - 没在 Claude Artifact 的沙箱里试过下载，沙箱可能拦截下载。
  - 线上模式（Cloudflare 和 Sites）没有单独测试；导出只读当前页面上的数据，不碰账单接口。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 全程总金额卡改为白卡加箭头

- 用户比较了浅绿底、白卡加箭头、透明描边三种临时样式后选了白卡加箭头。
- `assets/themes/plush-note.css`：全程总金额卡从深色底改为白卡，用和其它白卡片相同的描边和阴影，去掉深色底上的颗粒纹理；悬停时轻微变成暖白；图标块改为 6% 暖墨底、墨色线条；副标题和金额改为墨色系。
- `assets/template.html`：金额后加灰色「›」（`.trip-total-arrow`），`assets/layout.css` 让金额靠右、箭头紧跟其后。
- `references/note-theme.md` 同步。
- 测试：三组测试共 38 项通过；手机宽度下看过旅行费用页，点总金额卡能打开完整账单，返回正常。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 新增和编辑统一放进卡片：「＋ 记一笔」

- 规则统一为：新增和编辑都放在它所属的卡片里。卡片右上角是文字按钮「编辑」，编辑中变成深色「保存」；新增是卡片里的虚线胶囊按钮。
- 旅行费用：去掉页面顶部的「＋ 新增项目」「编辑」两个大按钮（`.expense-actions`）。`assets/template.html` 在日账单卡片里加了 `.expense-card-head`（日期行 + 右上角「编辑」），日期标题下放「＋ 记一笔」（`#expenseAddBtn`，放在顶部，当天记多少笔都不用往下滑）。按钮 ID 不变，`client.js` 的记账逻辑不变，只去掉了给新增按钮切换主次样式的一行。弹窗标题「新增费用」改为「记一笔」。
- 物品清单：「＋ 新增物品」改成同样的虚线胶囊，留在列表底部。
- `assets/layout.css`：新增 `.expense-card-head`、`.expense-edit`、`.expense-add` 样式，`.packing-add summary` 共用虚线胶囊样式。
- `assets/gallery.js`：组件预览改为直接用日账单卡片里的按钮，分区标题改为「记一笔、编辑与日账单」。
- `SKILL.md` 的按钮规则、`references/publishing-claude.md` 的按钮名同步。
- `tests/build.test.mjs`：新增「记账的编辑和『记一笔』都在日账单卡片里」，共 18 项。
- 测试：三组测试共 38 项通过；手机宽度下试过记账页的编辑→保存、「记一笔」打开弹窗、物品清单展开新增输入框，组件预览页无报错。用户自己记的账和勾选没有改动。
- 未验证：`online`（Cloudflare/Sites）和 `claude` 模式没有单独打开看，它们和本地版用同一模板和脚本。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 全程总金额卡换线性图标

- `assets/template.html`：去掉「全程总金额」卡里的 `▣` 字符；`assets/client.js` 新增线性图标 `receipt`（账单小票），页面加载时画进这个位置。
- `assets/themes/plush-note.css`：图标块从蓝色圆形改为 46px、14px 圆角的白色 12% 半透明底，白色线条，和其它卡片的圆角方块图标统一。
- `references/trip-format.md` 图标名列表加入 `receipt`；`references/note-theme.md` 同步。
- 测试：三组测试共 37 项通过（图标名列表检查覆盖新图标）；手机宽度下看过旅行费用页的总金额卡。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 物品清单：分组改名，去掉已准备计数

- `assets/client.js`：物品清单的「必备物料」改名为「必带物品」（用户觉得「物料」像供应商用语），和「建议携带」搭配；去掉分组标题旁的「已准备 x/y」计数，勾选状态在列表里已经一目了然。只改显示文字，资料字段 `essentials` 和浏览器里已保存的勾选记录不受影响。
- `assets/layout.css`：删掉 `.packing-count` 样式。
- `SKILL.md`、`references/planning-workflow.md`、`references/trip-format.md` 同步改名。
- `tests/build.test.mjs`：新增「物品清单分组叫『必带物品』，不显示已准备计数」，共 17 项。
- 测试：三组测试共 37 项通过；手机宽度下看过物品清单，勾选、编辑、取消都正常，测试勾选已清掉。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 白卡片描边减淡、阴影调淡

- `assets/themes/plush-note.css`：`--card-border` 从 20% 墨色改为 8%（`rgba(46,41,38,.08)`）；`--card-shadow` 调淡为 `0 1px 2px rgba(46,41,38,.04), 0 16px 36px -26px rgba(46,41,38,.18)`；当日提示卡也加上同样的阴影。页面底色是暖灰，白卡片本身就能和底色分开，深描边加阴影显得过重。
- 影响范围：住宿、航班、当日提示、日账单、物品清单、完整账单小票、弹窗都用这两个变量，一起变淡；深色的全程总额卡没有阴影，不变。
- `references/note-theme.md` 同步。
- 测试：三组测试共 36 项通过；手机宽度下核对了 7 种卡片的实际描边和阴影值，并看过行程页效果。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 去掉地图轮廓封面

- 试画了三版曼谷地图轮廓封面，用户觉得不好看，决定不用这一档。封面方案改为四档：用户指定的图 → agent 直接生成 → 维基百科词条头图 → 无封面。
- `SKILL.md`、`references/planning-workflow.md`、`references/note-theme.md`、`references/trip-format.md` 删掉地图插画相关内容。
- `scripts/build.mjs` 撤回 SVG 封面支持（只为地图插画加的），封面和每日照片仍为 JPG、PNG、WebP。`coverCredit` 封面署名保留。
- `tests/build.test.mjs`：「SVG 封面和封面署名」改为「封面和封面署名」，用 JPG 封面测试，共 16 项。
- 测试：`build.test.mjs` 16 项、`claude-ledger.test.mjs` 10 项、`fetch-cover.test.mjs` 10 项通过。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 封面分档方案与维基百科头图

- 封面按五档找：用户指定的图 → agent 直接生成（付费额度先问）→ 维基百科词条头图 → 地图轮廓插画（SVG）→ 无封面兜底。写进 `SKILL.md`「封面图」和 `references/planning-workflow.md`「检查顶部封面」，去掉了只有 ChatGPT 才有的「ImageGen」写法。
- 新增 `scripts/fetch-cover.mjs`：用维基百科页面摘要接口取词条头图，再用图片信息接口取作者和授权，不需要密钥；自动拒绝竖图、地图、旗帜、SVG，按 1600/1280/1024 宽度依次取，直到小于大小上限（默认 750 KB）；写出 `cover.jpg` 和 `cover-credit.json`。也可用于每日风景图（`--name`、`--max-kb`）。
- `scripts/build.mjs`：封面和每日照片支持 SVG；新增行程字段 `coverCredit`，显示在封面右下角（`assets/template.html`、`assets/layout.css`）。
- `references/trip-format.md` 写明 `coverCredit` 和 SVG 封面；`references/note-theme.md` 改为「优先风景图，没有时用地图轮廓插画」。
- 测试：新增 `tests/fetch-cover.test.mjs`（假网络请求，不联网）10 项；`build.test.mjs` 新增「SVG 封面和封面署名」共 16 项；`claude-ledger.test.mjs` 10 项；全部通过。`tools/release.mjs`、`AGENTS.md`、`README.md` 的测试清单加入新测试。
- 实测：对「Bangkok」真实运行脚本，取到 1920×1280、707 KB 的头图（Ninara · CC BY 2.0），曼谷攻略手机和桌面封面都显示正常，署名在右下角。
- 未验证：其它语言词条（`--lang`）；发版脚本 `--dry-run` 没跑（不在本次授权范围）。手机窄屏上照片较亮时，封面副标题的可读性偏弱，遮罩没有调整。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 标签统一为胶囊，封面标签改磨砂

- `assets/themes/plush-note.css`：封面的日期、天数、风格标签从 6px 小圆角的不透明白块改为半透明磨砂胶囊（白色 16% 底、30% 白描边、`backdrop-filter: blur(14px) saturate(140%)`、白字）；风景照说明改为磨砂胶囊（30% 墨色底、白字）；记账分类改为胶囊；`--chip-radius` 改为 999px，页面上不再有 6px 小圆角标签。
- `assets/gallery.js`：预览分区标题改为「封面与磨砂标签」。`references/note-theme.md` 同步。
- 测试：`build.test.mjs` 15 项、`claude-ledger.test.mjs` 10 项通过；手机宽度下看过无封面图（曼谷）和有封面图（示例行程 + malibu.jpg）两种封面，以及示例 D3 的风景照说明，磨砂效果和文字都清楚。
- 未验证：不支持 `backdrop-filter` 的旧浏览器上只显示半透明底、没有模糊；手机真机。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 当日提示改白底绿图标，栏目和日期吸顶

- `assets/themes/plush-note.css`：当日提示卡从浅黄底改为白底，描边改用和白卡片相同的 20% 墨色细线，不加阴影；提示图标改为浅绿底 `--tint-green`、深绿线条 `#205525`。住宿卡图标不变。
- 栏目和日期按钮吸顶：`assets/template.html` 用 `<div class="day-nav" id="dayNav">` 包住栏目和日期按钮；`assets/layout.css` 让它 `position:sticky` 固定在顶部，铺满屏幕宽度，固定后底部出现一条细分隔线。`assets/client.js` 在滚动时切换 `is-stuck`；固定状态下切换日期或栏目，页面回到新内容开头，标题不会被挡住。`local`、`online`、`claude` 三种模式共用同一模板和脚本，行为一致。
- `SKILL.md`、`references/themes.md`、`references/note-theme.md` 同步说明。
- `tests/build.test.mjs`：新增「栏目和日期按钮放在吸顶容器里」，共 15 项。
- 测试：`build.test.mjs` 15 项、`claude-ledger.test.mjs` 10 项通过；手机宽度下检查了下滑后吸顶、固定时切换到 D2（新的一天从分隔线下开始）、切到物品清单（日期行隐藏，只剩栏目），组件预览页正常渲染、无报错。
- 未验证：手机真机（尤其 iOS Safari 地址栏伸缩时的吸顶表现）、桌面宽屏。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 卡片细节向 Symmetry 设计靠拢

对照 Symmetry 设计分析（`design.md` 与 `design-preview.html`）里的任务卡片规格，调整 `assets/themes/plush-note.css`：
- 白色卡片阴影改为 Symmetry 浮起卡片的双层阴影 `0 1px 3px rgba(46,41,38,.05), 0 18px 40px -26px rgba(46,41,38,.30)`。
- 住宿、航班、日账单、物品清单四种白卡片的内边距统一为上下 20px、左右 22px（350px 以下 18px 16px），原来是 15–18px 不等。
- 图标块底色从浅蓝改为 6% 暖墨半透明底、墨色线条，颜色只留给状态胶囊和导航按钮；用半透明是为了在白卡片和浅黄提示卡上都看得清。
- 时间轴备注和当日提示内容从 13px 调到 14px；「待确认」等状态胶囊和「导航」按钮文字从 11px 调到 12px。
- 当日提示卡的描边按用户意见保留（去掉后和页面底色拉不开对比）。
- `references/note-theme.md` 同步更新。
- 测试：`build.test.mjs` 14 项、`claude-ledger.test.mjs` 10 项通过；手机宽度下看过行程、当日提示、旅行费用和物品清单，四种卡片的内边距和阴影都已生效。
- 未验证：桌面宽屏下的整体观感、手机真机显示。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 清理组件预览页

- `assets/gallery.js`：删掉为其它主题写的分支（`notebook` 判断、「色彩与渐变」「封面与玻璃胶囊」等备用标题和变量列表），标题固定为「笔记风格」，不再接收 `theme` 参数；`assets/client.js` 相应不再传 `theme`。
- `assets/themes/plush-note.css`：删掉已无人读取的 `--note-icon-style` 变量。
- 测试：`build.test.mjs` 14 项、`claude-ledger.test.mjs` 10 项通过；清理前后各生成一份组件预览，在浏览器里对比，所有分区和标题一致，控制台无报错。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 只保留笔记风格主题

- 删除 `plush`、`plush-sky`、`minimal-light`、`classic` 四个主题。`plush-note` 原先继承 `plush.css`，现在把 `plush.css` 的内容并进 `plush-note.css`，去掉 `extends` 行；用示例行程对比，合并前后生成的本地版和组件预览只差那一行注释。
- `scripts/build.mjs`：旧资料里写了已删除的主题名时，打印提示并改用笔记风格，不再报错；日期、发布目录和账本不受影响。
- `assets/client.js`：去掉按主题切换图标的分支，航班卡飞机直接用线性图标 `flight`（笔记风格下和之前一样）。`assets/gallery.js` 去掉蓝天主题的名字。
- `references/themes.md` 改写为单主题说明；`SKILL.md`、`trip-format.md`、`planning-workflow.md`、`note-theme.md`、`README.md` 去掉多主题的说法。
- `tests/build.test.mjs`：新增「只剩 plush-note 一个主题」「旧主题名自动改用笔记风格」两项，共 14 项。
- 测试：`build.test.mjs` 14 项、`claude-ledger.test.mjs` 10 项通过。
- 未验证：已发布到线上的旧主题攻略，重新发布后会换成笔记风格，没有实际试过。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 当日提示统一用线性图标

- `assets/client.js`：线性图标改成按名字取（`taxi`、`food` 等，共 41 个，新增 `bell`、`check`），当日提示和住宿卡在**所有主题**都用这套图标，不再显示 emoji。旧资料里的 emoji 仍能识别，换成对应图标；认不出的显示图钉。航班卡的飞机保持各主题原样（只有笔记风格画成线性图标）。
- 图标块只用一种颜色：去掉笔记风格按语义换色（蓝、绿、黄）的规则，统一为浅蓝底 `--tint-blue` 加深蓝线条 `--nav-ink`，和住宿卡一致；删掉不再用的 `--note-icon-bg`。其它主题沿用各自的图标底色。`assets/layout.css` 增加 `.line-icon` 的通用样式。
- `scripts/build.mjs`：旧字段 `prep`、`reminder`、`tips` 合并时默认图标改为 `luggage`、`bell`、`check`。
- `assets/gallery.js`：组件预览标题统一为「当日提示 / 线性图标」。
- `SKILL.md`、`references/trip-format.md`、`references/note-theme.md`：当日提示的第三项改为图标名，列出全部可用图标名；`references/example.json` 改用图标名。
- `tests/build.test.mjs`：改为检查 emoji 都对应到已有图标、文档列出全部图标名、示例资料用的都是图标名、页面里没有按语义换色的规则，共 12 项。
- 测试：`build.test.mjs` 12 项、`claude-ledger.test.mjs` 10 项通过；五个主题（plush-note、plush-sky、plush、minimal-light、classic）都在手机宽度下截图看过当日提示，图标都是线性图标，同一主题内底色一致。
- 未验证：手机真机上的显示；`plush-sky` 的图标底色是它原有的浅黄，没有另外调整。

### 2026-11-26 · Claude Code（Claude Opus 5.5）· 曼谷模拟后的修复

用 skill 模拟了一次「曼谷元旦三日」的完整规划（从零规划 → 方案 → 本地网页），修了过程中发现的问题。

- `assets/client.js`：笔记风格的线性图标从 20 个增加到 39 个，新增打车、火车、购物、现金、银行卡、衣着、电话、手机、日历、咖啡、餐饮、寺庙、晴天、雨天、充电、时间、地点、注意、小贴士；另加近义 emoji 别名（如 🚖→🚕、🍜→🍽、🏛→🛕、🗓→📅）。只影响笔记风格，其它主题照常显示 emoji；`local`、`online`、`claude` 三种模式共用同一段代码，行为一致。
- `references/trip-format.md`：列出笔记风格已有图标的 emoji；规定时间轴的项目和备注只写文字，不放 emoji（🍽 这类在正文字体里会显示成方框）。
- `references/planning-workflow.md`：写明旅行目录的默认位置（用户文档目录下的 `Trips/<旅行 ID>/`，不放进 Skill 目录和临时目录；没有长期保存的文件夹时提醒用户下载保存）；预览工具打不开 `file://` 时，在本机起静态服务检查，检查完关掉并清掉测试数据。
- `tests/build.test.mjs`：新增 2 项检查，图标别名都指向已有图标，trip-format 里列出的 emoji 都有图标。
- 测试：`build.test.mjs` 10 项、`claude-ledger.test.mjs` 10 项通过；浏览器里用 27 条提示逐个看过新图标，全部显示为线性图标，没有退回图钉。
- 未验证：新图标在 `plush-sky`、`plush` 等其它主题下不生效是预期行为，没有逐个主题截图核对；新图标在 Android 和 iOS 真机上的显示。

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
