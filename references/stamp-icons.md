# 桌面邮戳图标

每份攻略都有一张供手机「添加到主屏幕」使用的图标。图标和封面各自保存。

## 每次构建时怎么做

1. 查找与传给构建器的行程 JSON 同目录的 `icon.png`。更新已有攻略时沿用它，用户明确要求换图时再重做。用户指定了图标时，优先使用并按下面的规格导出。
2. 缺少图标时，选最能代表这趟旅行的目的地。单城用城市名和典型地标；多城用旅行主题对应的区域或主要一站。有生图能力时，直接调用该环境的生图工具制作一枚邮戳，可和封面并行。用城市试样作为风格参考，替换地标和城市名。
3. 缩到约 60 px 检查地标和文字。将已选图稿导出为不透明、正方形的 `180 × 180` PNG，大小不超过 80 KB，命名为 `icon.png`。macOS 可用 `sips -z 180 180 -s format png source.png --out icon.png`；其他环境使用已有的图片缩放工具。
4. 没有生图能力时，如果目的地正好有下列试样，就把对应 PNG 复制成行程的 `icon.png`。其他目的地由构建器自动使用通用地球图标，近黑底上只露出单色蓝色球体的上方约三分之一，绿色轨道从左上往右下，底部保留蓝色 TRIP 字带。

本地 HTML 内嵌图标；Sites 和 Cloudflare 版用 `apple-touch-icon` 指向同源图标路径，PNG 默认是 `/apple-touch-icon.png`。构建器优先用显式 `--icon`，其次用行程目录的 `icon.png`。在线发布后检查图标地址无需旅行口令即可读取，并返回对应的图片类型。

## 图稿规则

- 画布为铺满的正方形，四个直角都有实色，iPhone 会裁出系统圆角。不要在图内再做一层圆角外框、外留白或透明角。重要图案和城市名往里收，尤其是靠近上下四角的部分。
- 上方用暖米白底和一两个辨识度高的地标，形状简洁、线条粗；下方用铺满宽度的纯色带，放一行醒目的城市名。用一到两种主色，省略细线、小字、阴影和纹理。
- 生图提示可以写成「为 [目的地] 制作一枚 iPhone 主屏幕旅行邮戳。暖米白底，粗线条地标 [地标]，底部铺满 [主色] 色带，唯一文字为 [城市名原文]。正方形满版，四角实色，文字和地标留出裁切安全边距，缩到 60 px 仍能辨认。」

## 可复用试样

| 香港 | 东京 | 巴黎 | 纽约 | 通用 |
| --- | --- | --- | --- | --- |
| ![香港](../assets/stamp-icons/hong-kong.png) | ![东京](../assets/stamp-icons/tokyo.png) | ![巴黎](../assets/stamp-icons/paris.png) | ![纽约](../assets/stamp-icons/new-york.png) | ![地球](../assets/stamp-icons/globe.png) |

[Apple 图标形状指南](https://developer.apple.com/design/human-interface-guidelines/app-icons/) · [Apple 网页主屏幕图标说明](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)
