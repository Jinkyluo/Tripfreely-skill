# 行程资料格式

将这趟旅行存成 UTF-8 JSON。可参考 [美国多城示例](example.json)。示例中的日期、航班编号和住宿均用于演示。

| 字段 | 填写方式 |
|---|---|
| `id` | 每趟旅行唯一且稳定的标识，用小写英文、数字和连字符。例如 `osaka-2027-04`。 |
| `title`、`titleLines` | 标题必填，`titleLines` 可选，用一至三行覆盖封面标题的换行。 |
| `badge`、`subtitle`、`dates`、`style` | 可选，分别用于封面小标题、路线说明、日期范围和旅行类型。 |
| `coverCredit` | 可选，封面署名，显示在封面右下角，最多 160 字。用维基百科图片时填 `cover-credit.json` 里的 `credit`，例如 `照片：Ninara · CC BY 2.0 · Wikimedia Commons`。 |
| `theme` | 可省略。网页只有笔记风格 `plush-note` 一个主题；旧资料里的其它主题名会自动改用笔记风格。见 [网页主题](themes.md)。 |
| `timeZone` | 可选，填目的地的 IANA 时区，例如 `Asia/Hong_Kong`。打开或刷新网页时按该时区选中当天；缺省时以设备时区为准。行程前后分别显示第一天和最后一天；日期有间隔时显示最近一个已安排的日期。 |
| `ledger` | 可选，账单模块开关，默认 `true`。写 `false` 时网页没有「旅行费用」栏目，只有每日行程和个人清单，`members` 也会被忽略；在线发布照样设旅行口令，同行人输入后可以在网页上修改行程。生成前按 SKILL.md「账单模块」的问卷确认。 |
| `currency` | 结账货币，默认 `CNY`。当天合计、全程总额、导出和多人账单的结算都用它。在当地用别的货币付的钱，配合下面的 `localCurrency` 记原币，不用再写进项目名。 |
| `packing` | 整趟旅行的个人清单。`essentials` 对应「必备事项」，`suggested` 对应「其他」。各为简短事项名数组，可以是要带的东西，也可以是出发前要办的事，例如 `{"essentials":["订往返机票","护照（有效期 6 个月以上）","出发前 3 天内填入境卡"],"suggested":["预约热门餐厅","薄外套（商场空调冷）"]}`。怎么挑和怎么写见[旅行攻略对话流程](planning-workflow.md)的「个人清单规则」。新行程按实际情况填写，旧资料省略时使用精简通用清单。 |
| `members` | 可选，多人账单的同行人称呼，2–12 个、每个不超过 16 字、不重复，例如 `["Alice","Ron","Jack","Phill"]`。只在在线版生效：每台设备第一次打开账单时选「你是谁」（和旅行口令在同一个弹窗里；已经输过口令的设备单独问一次），之后记一笔可选「全员均摊」或「个人开销」（`split: false` 时叫「全员账本」和「个人开销」）。全员账目存进共享账单并记下记账人，约定谁付钱谁记账，全员均摊后给出每人应收应付和转账建议；个人账目只保存在这台设备上，别人看不到，也不参与均摊。不填就是一个人记的账单：1 个人不写名单，2 个人以上一起记必须写名单。 |
| `split` | 可选，只在写了 `members` 时有用，默认 `true`。`false` 表示同行人记在一本账里、不分摊（例如夫妻、家人）：账本和 AA 一样，每笔选「全员账本」或「个人开销」，全员的账标上「Ron 记」，个人开销只存在自己设备上；区别只在完整账单最后一部分，按记账人列出各记了多少全员账，不给转账建议。 |
| `maps` | 可选，决定「导航」能用哪些地图。`region` 填 `overseas`（海外，提供 Google 和 Apple，默认）、`domestic`（中国大陆，提供高德、百度、Apple、Google）或 `both`（港澳台等两边都常用的地方，四个都提供）。`city` 可选，填行程所在城市的中文名（如 `"上海"`），帮高德和百度把搜索限定在这个城市。每台设备第一次点「导航」时选一个地图，之后都用它打开，可在每日行程底部「更换」。例如 `{"region":"domestic","city":"上海"}`。 |
| `localCurrency`、`exchangeRate`、`rateDate` | 可选，旅行当地的货币。`currency` 是结账货币（所有合计、全程总额和 AA 结算都用它，默认 `CNY`）；`localCurrency` 填当地货币三字母代码（如 `THB`），和结账货币不同时必须填 `exchangeRate`：1 单位当地货币折合多少结账货币（如 `0.196`），`rateDate` 写查汇率的日期。汇率在生成攻略时查好，网页离线也能换算。记一笔可在两种货币间切换，当地货币的账目保存原金额和记账时的汇率，单项显示原币金额和「≈ 折合金额」；账单、长图和 Excel 底部写明参考汇率。和结账货币相同或不填时只有一种货币。 |
| `url`、`itineraryPulled` | 由 `scripts/pull-itinerary.mjs` 写入，不用手填：`url` 是在线攻略链接，`itineraryPulled` 记下每天拉回的是网页上的第几版。生成公开资料时保留这两项。在线构建时，脚本按 `url`（Cloudflare 版也认发布目录里 `published.json` 的链接）读取网页上的行程，有还没拉回的新修改就停止构建；资料里拉回后又改过的天，重新发布后用资料的版本。 |
| `days` | 按日期升序排列。每天填 `id`（当地日期 YYYY-MM-DD）和 `city`。日期标签按顺序生成 D1、D2。可用 `label` 提供自定义文字。已有 D 数字标签也按这个顺序显示。可选 `lodging`、`accent`（六位色值）、`travelMode`（driving、walking、transit、bicycling）。 |
| 单日 `items` 和 `route` | `items` 是 [时间, 项目, 备注, 导航地点] 列表，按当天实际先后排列，列表顺序就是时间轴顺序。时间轴按凌晨（0–6 点）、上午（6–12 点）、下午（12–18 点）、晚间（18 点以后）分段，每段有小标题。时间写具体时间（如 `17:30 前到`、`11:00 前`、`14:00–16:00`，按第一个时间分段，显示成项目名下方的胶囊），或只写时段词（凌晨；清晨、早上、上午；中午、下午、午后；傍晚、晚上、晚间、夜间、深夜），只用来分段，不显示；也可以写空字符串 `""` 或「抵达后」这类说法，跟着上一条分段，后者显示成胶囊。备注和导航地点可省；导航地点写了就直接用它导航，写 `false` 表示这一条不显示「导航」按钮，不写时按当天的 `navigation` 关键词匹配，匹配不到也不显示。网页上新增的行程选「按事项名搜索」时，会把搜索词写进导航地点。项目和备注只写文字，不放 emoji：部分 emoji（如 🍽）在正文字体里会显示成方框；想标「今日咖啡」「今日餐厅」等，用文字前缀，如 `今日咖啡 · 招牌手冲`。可选 `route` 指定顶部路线节点。 |
| 单日 `photo` | 可选，每天最多一张代表性横幅风景图。对象包含 `path`（相对于行程 JSON 的 JPG/PNG/WebP 路径，最大 350 KB）、`alt`（图像描述）、可选 `caption`（地点或示意标识）。图片自动嵌入，纯交通日无需强行配图。 |
| 单日 `navigation` | 用项目或住宿名称中的稳定关键词映射到导航关键词，点「导航」时用它在地图里搜索。例如海外 `{"海边步道": "Monterey Bay Coastal Trail"}`，国内 `{"武康路": "上海 武康大楼"}`。写法按 `maps.region` 区分，见[旅行攻略对话流程](planning-workflow.md)的「导航关键词规则」。 |
| 单日 `lodging` | 可以只填住宿名称，也可以填对象。对象包含 `name`，可选 `address`、`destination`（具体的导航目的地）、`status`（`booked` 已预订或 `pending` 待确认）、`checkIn`、`checkOut`。入住和退房分别填写当地 `date`（YYYY-MM-DD）及 `time`（如 `16:00 后`），只有一个字段时也能显示。把适合公开的内容用于公开版。 |
| 单日 `notes` | 「当日提示」卡使用 [短标题, 内容, 图标名, 订票链接] 列表。短标题可为空字符串，图标名省略时显示图钉 `pin`。订票链接可选，填演出、门票、预约的官方订票页（`https://` 开头的完整链接），网页上在提示标题右侧显示「官方订票 ↗」文字链接，点了在新窗口打开；例如 `["Sphere", "场次和票价以官网为准，尽早在官网订票。", "ticket", "https://www.thesphere.com/"]`。资料里写图标名，不写 emoji。可用图标名：住宿 `hotel`、入境 `passport`、交通 `bus` `car` `taxi` `train` `metro` `flight` `ferry` `parking` `road` `fuel` `luggage`、钱和支付 `cash` `card`、购物 `shopping`、餐饮 `coffee` `food`、寺庙古迹 `temple`、衣着 `coat` `dress`、预约和时间 `ticket` `calendar` `time`、联系 `phone` `mobile`、天气 `sun` `rain` `night` `sunset`、自然 `sea` `nature` `kayak`、步行 `walk`、充电 `plug`、地点 `place`、注意 `warning` `bell`、小贴士 `tip`、完成 `check`、账单 `receipt`、更多 `more`、删除 `trash`、其他 `pin`。旧资料里的 emoji 仍能识别并换成对应图标，认不出的显示图钉。按主题合并接驳、准备、路况等提醒。提示里不显示「导航」按钮，要去的地方写进当天 `items`，在时间轴上导航。可省略或传 `[]`。 |
| 单日 `flight` | 可选，当天主要的一段长途交通。`mode` 写交通方式：`flight` 飞机（默认，可省略）、`train` 高铁或火车、`ship` 轮船或渡轮、`bus` 大巴，决定卡片图标和到场提醒里的「机场 / 车站 / 码头」。填 `airline`（承运方，例如航空公司或「高铁」）、`no`（班次号）、`depart` 和 `arrive`。站点包含 `code`（最多 5 个字，机场写三字码，车站和码头写简称，如「上海虹桥」）、`time` 和可选 `airport`（全称）、`date`。另可填 `date`、`airportTime`、`duration`、`transport`、`meta`。对应时区填写起降时间，跨日用 `arrive.date` 明示。`airportTime` 为建议到场时间，只写时间（如 `08:30`），网页显示为「建议 08:30 到机场」。`transport`、`meta` 只填会影响行动的提醒，例如还车后如何去航站楼。 |

日账本按 `days[].id` 对应日期。更新已有行程沿用日期标识。有费用记录的行程日需要取消、替换或移到另一天时，先核对并保留原日费用，再按用户选择处理。

旧行程的 `practical`、`prep`、`reminder` 和 `tips` 会在生成时合在同一张卡里。更新旧行程时也可以直接写 `notes`，该字段是此日卡片的完整内容。

入住和退房在卡片上合成一行。换酒店当天，把上一家住宿的退房安排写入当天 `items`，当前住宿卡填写当晚住处。连住时沿用同一住宿的入住和退房日期，卡片会根据当日显示对应信息。

在自己的旅行目录运行。将 `<skill>` 换成实际 Skill 目录：

```bash
node "<skill>/scripts/build.mjs" trip.json --local guide.html
node "<skill>/scripts/build.mjs" trip.json --local guide.html --site site --cover cover.jpg
```

在线发布方式：`--cloudflare publish/cloudflare`（创建者自己的 Cloudflare，见 [通用发布](publishing-general.md) 或 [Claude 发布](publishing-claude.md)）、`--site site`（ChatGPT Sites，见 [Sites 发布](publishing-sites.md)）。WorkBuddy 用 `--local` 生成页面后按 [WorkBuddy 发布](publishing-workbuddy.md) 处理。本地网页只用于电脑预览和离线备份。选哪种见 SKILL.md「交付方式与运行环境」。

可选封面为 JPG、PNG 或 WebP，最大 750 KB。把桌面邮戳 `icon.png` 放在构建所用 JSON 的同一目录，构建会自动使用；`--icon` 可显式覆盖。在线版会提供同源图标地址，本地版会内嵌图标。图稿规则见[桌面邮戳图标](stamp-icons.md)。封面和每日照片会嵌入网页，适合离线查看。有封面和无封面都沿用原网页版式。可以把地图目的地提前存到地图应用，实际导航依赖设备的地图与网络能力。

本地网页的费用保存在打开该文件的浏览器里。在线账单使用发布平台的数据库（Cloudflare 版和 Sites 版都是 D1 数据库），由同行人共享。个人清单的勾选、新增、改名和删除只保存在当前设备的当前浏览器，按旅行 ID 区分，在线版也不在同行人之间共享。通过各组的「编辑」入口改名或删除，点「保存」应用。重新生成时保持已有事项的名称和分组，便于找回它们的准备状态。
