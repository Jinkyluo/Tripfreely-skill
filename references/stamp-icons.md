# 桌面邮戳图标

每份攻略都有一张供手机「添加到主屏幕」使用的图标。图标和封面各自保存。

## 每次构建时怎么做

1. 查找与传给构建器的行程 JSON 同目录的 `icon.png`。更新已有攻略时沿用它，用户明确要求换图时再重做。用户指定了图标时，优先使用并按下面的规格导出。
2. 缺少图标时，选最能代表这趟旅行的目的地。单城用城市名和典型地标。多城用旅行主题对应的区域或主要一站。有生图能力时，直接调用该环境的生图工具制作一枚邮戳，可和封面并行。直接把下方城市试样的方形 PNG 作为生图参考。沿用满版构图，替换地标和地名。
3. 按下方「满版验收」检查原图。合格后导出为不透明、正方形的 `180 × 180` PNG，大小不超过 80 KB，命名为 `icon.png`。macOS 可用 `sips -z 180 180 -s format png source.png --out icon.png`。其他环境使用已有的图片缩放工具。
4. 没有生图能力时，如果目的地正好有下列试样，就把对应 PNG 复制成行程的 `icon.png`。其他目的地由构建器自动使用通用地平线邮戳。上方是米白天空、远山、湖面和小帆船，底部是通栏蓝底和米白 TRIP 字样。

本地 HTML 内嵌图标；Sites 和 Cloudflare 版用 `apple-touch-icon` 指向同源图标路径，PNG 默认是 `/apple-touch-icon.png`。构建器优先用显式 `--icon`，其次用行程目录的 `icon.png`。在线发布后检查图标地址无需旅行口令即可读取，并返回对应的图片类型。

## 添加到主屏幕指引

攻略封面上的「添加到主屏幕」会打开[可转发图卡](../assets/home-screen-guide.png)。在线构建在 `/home-screen-guide.png` 提供图片地址。静态 HTML 直接内嵌同一张图卡。发布或更新成功时，把图卡和添加提醒与攻略链接一起交付。图卡的浏览器步骤来自 [Apple Safari 指南](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/27/ios/27)和 [Google Chrome 指南](https://support.google.com/chrome/answer/15085120?co=GENIE.Platform%3DAndroid&hl=zh-hans)。

## 图稿规则

- **整张方形画布就是图标。** 用实色填满四条边和四个直角。上方的暖米白背景直接延伸到上边和两侧，地标用一两个粗线条剪影。 全图用一到两种主色和平面色块。系统会在添加到主屏幕时应用圆角。
- **地名色带贴左、右、底三条边。** 用横贯画布整宽的色块覆盖底部约四分之一。从左边第一个像素铺到右边最后一个像素，向下铺到最后一行和底部两个角。底带和画布边缘之间出现米白边、透明边或外框就需要返工。
- **安全边距只给地标和文字。** 地名在色带里居中，与两侧及底部保留呼吸空间，让系统圆角裁切后仍清楚。米白背景和底部色带各自延伸到画布边缘。

### 可直接使用的生图提示

> 为 [目的地] 做一张 iPhone 主屏幕旅行邮戳。沿用城市试样的满版构图，输出一张不透明、四角为直角的正方形图标。上方暖米白背景贴到顶边和两侧，用粗线条画 [地标]。下方约四分之一铺一条 [主色] 实色带，色带从画布最左端铺到最右端，并填满最底一行和下面两个角。唯一文字是 [地名原文]，用高对比的粗体在色带里居中。只让文字和地标留出裁切安全边距，背景和色带都画到边。缩到 60 px 仍能看清地标和地名。

### 满版验收

1. 打开方形原图看实际像素边界。检查四角均为实色，底部左右角与底部中央属于同一条色带，左右边缘在底带高度内也被色带铺满。
2. 如果色带像一块贴在米白背景上的铭牌，先把色带延伸到左、右、底三边，或重新生图。保留地名字样的内边距。满版合格后再缩放导出。
3. 检查最终的 `icon.png` 仍然贴边，并缩到约 60 px 看桌面效果。有圆角预览时一并检查文字是否完整。

## 可复用试样

| 香港 | 东京 | 巴黎 | 纽约 | 通用 |
| --- | --- | --- | --- | --- |
| ![香港](../assets/stamp-icons/hong-kong.png) | ![东京](../assets/stamp-icons/tokyo.png) | ![巴黎](../assets/stamp-icons/paris.png) | ![纽约](../assets/stamp-icons/new-york.png) | ![地平线](../assets/stamp-icons/horizon.png) |

[Apple 图标形状指南](https://developer.apple.com/design/human-interface-guidelines/app-icons/) · [Apple 网页主屏幕图标说明](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)
