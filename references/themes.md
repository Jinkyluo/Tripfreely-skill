# 网页主题

主题独立于旅行资料和网页交互。主题文件位于 `assets/themes/`，网页结构位于 `assets/template.html`，共用排版位于 `assets/layout.css`，账单和日期切换等功能位于 `assets/client.js`。

| 主题 | 风格 |
| --- | --- |
| `plush` | 原有青柠薄荷主题。参考 [Plush UI](https://plush-ui.pages.dev/) 的黑色日期选中态、浅绿渐变航班卡片、虚线飞行弧线、无描边半透明玻璃质感提示胶囊、圆润字体、黑色胶囊按钮、柔和圆角、微阴影及弹簧动效；保留旅行网页布局。 |
| `plush-sky` | 蓝天主题（本次示例）。继承 Plush 结构与动效，以天空蓝到云白的纵向渐变替代青柠薄荷；行程圆点和飞行提示同步使用蓝色系，自然白背景、柔和中性灰与少量阳光黄点缀，导航按钮浅蓝，使用设备原生系统字体而非圆体。 |
| `plush-note` | 默认：笔记风格（设计规范版）。暖纸、墨色 #2E2926、白色航班及住宿卡片、平涂蓝/黄/绿点缀、500 字重标题、细描边浮起卡片与非弹跳缓停动效。见 [笔记风格视觉规则](note-theme.md)。 |
| `minimal-light` |灰白底、白色无描边卡片、柔和阴影、深色操作按钮、柔和的中性色胶囊。 |
| `classic` | 原有暖色风格，带细描边和每天的阶段色。 |

所有主题共用 12px 圆角矩形日期按钮。「每日行程」「旅行费用」和「物品清单」以 18px 文字切换，选中项下划线滑向新位置，其他栏目用灰色字。系统开启减少动态效果时直接更新下划线位置。

## 使用

在 `trip.json` 写入 `"theme": "plush-sky"`、`"theme": "plush-note"`、`"theme": "plush"`、`"theme": "minimal-light"` 或 `"theme": "classic"`，之后更新同一趟旅行时沿用所选主题。也可以用构建参数临时覆盖：

```bash
node "<skill>/scripts/build.mjs" trip.json --local guide.html --theme plush-sky
node "<skill>/scripts/build.mjs" trip.json --local guide.html --site site --theme classic
```

`--theme` 覆盖行程数据中的 `theme`。新旅行未指定主题时采用 `plush-note`（笔记风格）；已有旅行保留资料中明确指定的主题。确定长期主题后写回 `trip.json`。同一站点切换主题继续使用原来的日期、发布目录和共享账本。

## 新增主题

完整新主题可复制已有 CSS 主题文件到 `assets/themes/<新主题名>.css`，保留其中的全部变量。如果只是改变配色，新增独立预设文件，首行写 `/* extends: plush */` 并在 `:root` 中覆盖需要修改的变量即可；构建时会自动把基础主题和预设合并进同一个 HTML。文件名使用小写英文字母、数字和连字符，构建脚本可自动识别新文件。

- 背景与文字采用 `--bg`、`--paper`、`--ink`、`--muted`、`--line`。
- 颜色与状态采用 `--dark`、`--on-dark`、`--accent`、航班、胶囊、订房状态和费用相关变量。经典主题可通过 `--day-accent` 使用每日的阶段色。
- 卡片采用 `--card-border`、`--card-shadow` 和各种 `--*-radius`。圆角面板与封面会自动保持足够的重叠。
- 字体采用 `--font-body` 和 `--font-heading`。使用设备可用字体，网页可离线打开。

需要个别组件有不同样式时，在主题文件里补充对应选择器。共用的布局和交互脚本负责所有主题的日期和账单功能。新主题应检查手机窄屏、跨日航班、住宿、费用编辑、口令对话框和完整账单。

Plush 主题为独立 CSS 实现，视觉参考 [Plush UI 的开源设计变量](https://github.com/dominikmartn/plush-ui/blob/main/registry/tokens/tokens.css)。采用系统圆角字体及中文回退，无需联网加载组件或字体，也无需安装 React。动效采用 Plush 原版弹簧的节奏和缓动曲线，适配账单分类切换、日期切换、按钮按压与弹窗进入，并遵循系统减少动态效果设置。

原版 shadcn 安装命令仅适用于已有 React、Tailwind CSS v4 和 shadcn 的项目；`switch.json` 安装的是开关组件。旅行模板无这些依赖，也不需要开关组件，因此不执行该安装命令，保留可自包含离线使用的 HTML。

## 组件预览（主题工作台）

用同一个示例行程生成组件库，而不是重新设计一套页面：

```bash
node "<skill>/scripts/build.mjs" "<skill>/references/example.json" --gallery components.html
```

可传 `--cover cover.jpg` 查看封面效果。页面展示实际攻略使用的主题变量、圆角、动效及行程、费用和表单组件。行程组件直接来自攻略的渲染逻辑，费用采用演示数据，组件库中的操作不会修改实际账本。

换配色或视觉风格时，修改或添加 `assets/themes/` 中的主题 CSS，然后重新生成组件库和攻略；共享的结构仍保存在 `assets/template.html`、`assets/layout.css`、`assets/client.js`。组件库是预览产物，不是另一个样式来源。只改配色无需重写结构或账单功能；若想修改卡片的信息结构或业务行为，则应改共享模板或交互脚本。
