# 网页主题

攻略网页只有一个主题：**笔记风格**（`plush-note`）。暖纸底、墨色文字、白色航班及住宿卡片、平涂蓝/黄/绿点缀、线性图标、细描边浮起卡片与非弹跳缓停动效。具体视觉规则见 [笔记风格视觉规则](note-theme.md)。

主题独立于旅行资料和网页交互：样式在 `assets/themes/plush-note.css`，网页结构在 `assets/template.html`，共用排版在 `assets/layout.css`，账单、日期切换和图标在 `assets/client.js`。

日期按钮为 12px 圆角矩形。「每日行程」「旅行费用」和「物品清单」以 18px 文字切换，选中项下划线滑向新位置，其他栏目用灰色字。系统开启减少动态效果时直接更新下划线位置。栏目和日期按钮放在 `.day-nav` 里，下滑后固定在顶部，固定后底部出现一条细分隔线。切换前栏目已固定在顶部时，切换日期或栏目后三页都落在同一位置：栏目仍固定在顶部，新内容从它正下方 24px 开始；还没固定时页面不动。为此每页内容至少有一屏高（减去栏目高度），短页面底部会留白；三页顶部间距统一。手机上关闭了浏览器自带的点击高亮，点按时不再闪底色。

## 使用

`trip.json` 不写 `theme` 即可，构建时自动使用笔记风格。旧资料里写的 `plush`、`plush-sky`、`minimal-light`、`classic` 等主题已不再提供，构建时会提示并自动改用笔记风格，日期、发布目录和共享账本都不受影响。

## 调整样式

改配色或视觉细节只编辑 `assets/themes/plush-note.css`，保留其中的全部变量：

- 背景与文字：`--bg`、`--paper`、`--ink`、`--muted`、`--line`。
- 颜色与状态：`--dark`、`--on-dark`、`--accent`、航班、胶囊、订房状态和费用相关变量。
- 卡片：`--card-border`、`--card-shadow` 和各种 `--*-radius`。
- 字体：`--font-body` 和 `--font-heading`。字体文件内嵌，网页可离线打开。

想改卡片的信息结构或业务行为，改共享的 `assets/template.html`、`assets/layout.css`、`assets/client.js`。改完检查手机窄屏、跨日航班、住宿、费用编辑、口令对话框和完整账单。

## 组件预览（主题工作台）

用同一个示例行程生成组件库，而不是重新设计一套页面：

```bash
node "<skill>/scripts/build.mjs" "<skill>/references/example.json" --gallery components.html
```

可传 `--cover cover.jpg` 查看封面效果。页面展示实际攻略使用的主题变量、圆角、动效及行程、费用和表单组件。行程组件直接来自攻略的渲染逻辑，费用采用演示数据，组件库中的操作不会修改实际账本。组件库是预览产物，不是另一个样式来源。
