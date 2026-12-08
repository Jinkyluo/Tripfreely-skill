import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    local: { type: 'string' },
    gallery: { type: 'string' },
    site: { type: 'string' },
    cloudflare: { type: 'string' },
    cover: { type: 'string' },
    icon: { type: 'string' },
    theme: { type: 'string' },
  },
});

function string(value, field, limit, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    throw new Error(`${field} 必须为 1–${limit} 字的文本`);
  }
  return value.trim();
}

function list(value, field, max) {
  if (!Array.isArray(value) || value.length > max) throw new Error(`${field} 必须是最多 ${max} 项的列表`);
  return value;
}

function dateId(value, field) {
  const date = string(value, field, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`${field} 请用 YYYY-MM-DD`);
  const parsed = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) throw new Error(`${field} 不是有效日期`);
  return date;
}

function formatDate(id) {
  const [, month, day] = id.split('-').map(Number);
  const weekday = '日一二三四五六'[new Date(id + 'T00:00:00Z').getUTCDay()];
  return `${month}/${day} 周${weekday}`;
}

function flightPoint(point, field) {
  return {
    code: string(point?.code, field + '.code', 5),
    airport: string(point?.airport, field + '.airport', 90, true),
    time: string(point?.time, field + '.time', 25),
    date: string(point?.date, field + '.date', 25, true),
  };
}

const TRANSPORT_MODES = ['flight', 'train', 'ship', 'bus', 'car'];

function readFlight(flight, field) {
  if (!flight) return null;
  const mode = flight.mode == null || flight.mode === '' ? 'flight' : flight.mode;
  if (!TRANSPORT_MODES.includes(mode)) throw new Error(`${field}.mode 只能是 ${TRANSPORT_MODES.join('、')}`);
  return {
    mode,
    airline: string(flight.airline, field + '.airline', 55),
    no: string(flight.no, field + '.no', 18),
    date: string(flight.date, field + '.date', 40, true),
    airportTime: string(flight.airportTime, field + '.airportTime', 45, true),
    duration: string(flight.duration, field + '.duration', 35, true),
    transport: string(flight.transport, field + '.transport', 120, true),
    meta: string(flight.meta, field + '.meta', 120, true),
    depart: flightPoint(flight.depart, field + '.depart'),
    arrive: flightPoint(flight.arrive, field + '.arrive'),
  };
}

function stayTime(point, field) {
  if (point === undefined || point === null) return null;
  if (typeof point !== 'object' || Array.isArray(point)) {
    throw new Error(field + ' 请填写包含 date 或 time 的对象');
  }
  const date = point.date ? dateId(point.date, field + '.date') : '';
  const time = string(point.time, field + '.time', 35, true);
  return date || time ? { dateId: date, date: date ? formatDate(date) : '', time } : null;
}

function normalizeLodging(value, field) {
  if (typeof value === 'string' || value === undefined) {
    return { name: string(value, field, 120, true) || '待确认', legacy: true };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(field + ' 请填写住宿名称或住宿对象');
  }
  const status = value.status ?? '';
  if (!['', 'booked', 'pending'].includes(status)) {
    throw new Error(field + '.status 请填写 booked 或 pending');
  }
  return {
    name: string(value.name, field + '.name', 120),
    address: string(value.address, field + '.address', 220, true),
    destination: string(value.destination, field + '.destination', 220, true),
    status,
    checkIn: stayTime(value.checkIn, field + '.checkIn'),
    checkOut: stayTime(value.checkOut, field + '.checkOut'),
  };
}

// A day note may end with the official booking page for a show, ticket or reservation: a full https link.
function bookingLink(value, field) {
  if (value === undefined || value === '') return '';
  const text = string(value, field, 500);
  let link;
  try { link = new URL(text); } catch { link = null; }
  if (!link || link.protocol !== 'https:') throw new Error(field + ' 必须是 https:// 开头的完整官方链接');
  return link.href;
}

function normalizeNotes(day, field) {
  const notes = [];
  if (day.notes !== undefined) {
    for (const [index, item] of list(day.notes, field + '.notes', 30).entries()) {
      const at = `${field}.notes[${index}]`;
      list(item, at, 4);
      const note = [string(item[0], at + ' 标题', 50, true), string(item[1], at + ' 内容', 280), string(item[2], at + ' 图标', 12, true)];
      const link = bookingLink(item[3], at + ' 订票链接');
      notes.push(link ? [...note, link] : note);
    }
  } else {
    for (const [index, item] of list(day.practical ?? [], field + '.practical', 14).entries()) {
      const at = `${field}.practical[${index}]`;
      list(item, at, 3);
      notes.push([string(item[1], at + ' 标题', 50), string(item[2], at + ' 内容', 260), string(item[0], at + ' 图标', 12, true)]);
    }
    const prep = string(day.prep, field + '.prep', 280, true);
    const reminder = string(day.reminder, field + '.reminder', 280, true);
    if (prep && prep !== '按当天门票、路况、交通与天气灵活调整。') notes.push(['准备', prep, 'luggage']);
    if (reminder && reminder !== '按计划执行即可。') notes.push(['提醒', reminder, 'bell']);
    for (const tip of list(day.tips ?? [], field + '.tips', 16)) {
      notes.push(['', string(tip, field + '.tips', 140), 'check']);
    }
  }

  const details = new Set();
  return notes.filter(([, detail]) => {
    const key = detail.replace(/\s+/g, ' ').replace(/[。！？；.!?;]+$/, '');
    if (details.has(key)) return false;
    details.add(key);
    return true;
  });
}

function normalizeDay(day, index) {
  const field = `days[${index}]`;
  const id = dateId(day?.id, field + '.id');
  const label = string(day.label, field + '.label', 12, true);
  const navigation = day.navigation ?? {};
  if (typeof navigation !== 'object' || Array.isArray(navigation)) throw new Error(field + '.navigation 必须是地点与导航地址的对应表');
  const travelMode = day.travelMode || 'driving';
  if (!['driving', 'walking', 'transit', 'bicycling'].includes(travelMode)) throw new Error(field + '.travelMode 无效');

  return {
    id,
    label: label && !/^D[0-9]+$/i.test(label) ? label : 'D' + (index + 1),
    date: formatDate(id),
    city: string(day.city, field + '.city', 100),
    lodging: normalizeLodging(day.lodging, field + '.lodging'),
    accent: /^#[\da-f]{6}$/i.test(day.accent || '') ? day.accent : '#6b807b',
    travelMode,
    route: list(day.route ?? [], field + '.route', 12).map(value => string(value, field + '.route', 60)),
    navigation: Object.fromEntries(Object.entries(navigation).map(([name, target]) => [
      string(name, field + '.navigation 地点', 120), string(target, field + '.navigation 地址', 220),
    ])),
    items: list(day.items ?? [], field + '.items', 40).map((item, itemIndex) => {
      const at = `${field}.items[${itemIndex}]`;
      list(item, at, 4);
      // 时间 is optional: a clock time shows as a chip, a part of the day (上午, 下午) only files the item under that part.
      // 导航地点: a place to search, or false for no 导航 button.
      return [string(item[0] ?? '', at + ' 时间', 45, true), string(item[1], at + ' 项目', 125), string(item[2], at + ' 备注', 240, true),
        item[3] === false ? false : string(item[3], at + ' 导航地点', 220, true)];
    }),
    notes: normalizeNotes(day, field),
    flight: readFlight(day.flight, field + '.flight'),
  };
}

function normalizePacking(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('packing 必须是分类对象');
  const defaults = {
    essentials: ['出行证件', '手机和充电器', '换洗衣物'],
    suggested: ['充电宝', '薄外套'],
  };
  return Object.fromEntries(Object.entries(defaults).map(([group, fallback]) => {
    const labels = list(raw[group] ?? fallback, 'packing.' + group, 12)
      .map((label, index) => string(label, 'packing.' + group + '[' + index + ']', 60));
    return [group, [...new Set(labels)]];
  }));
}

// Optional multi-person ledger: 2–12 short, distinct names. Shared expenses record who logged (and paid) them.
// Copies every D1 migration into a publish directory, keeping files already there. With a journal (the Sites
// packager reads drizzle/meta/_journal.json) new entries are merged in, so an older site also gets new tables.
async function copyMigrations(target, journal = false) {
  const source = resolve(root, 'assets/migrations');
  await mkdir(journal ? resolve(target, 'meta') : target, { recursive: true });
  for (const name of (await readdir(source)).filter(name => name.endsWith('.sql')).sort()) {
    await copyFile(resolve(source, name), resolve(target, name), 1).catch(error => { if (error.code !== 'EEXIST') throw error; });
  }
  if (!journal) return;
  const wanted = JSON.parse(await readFile(resolve(source, 'meta/_journal.json'), 'utf8'));
  const path = resolve(target, 'meta/_journal.json');
  const current = await readFile(path, 'utf8').then(JSON.parse).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  const tags = new Set((current?.entries || []).map(entry => entry.tag));
  const merged = current ? { ...current, entries: [...current.entries, ...wanted.entries.filter(entry => !tags.has(entry.tag))] } : wanted;
  await writeFile(path, JSON.stringify(merged, null, 2) + '\n');
}

// The fingerprint of a day's itinerary as built: the Worker stores it when the day is first edited online, so a
// later rebuild can tell whether the trip file and the web page both changed that day. site-worker.mjs hashes
// the same text with crypto.subtle.
function itineraryHash(items) {
  return createHash('sha256').update(JSON.stringify(items.map(item => [item.time, item.title, item.note || '', item.place === false ? false : item.place || '']))).digest('hex');
}
// Each built day as the online itinerary starts from: items get stable IDs d0, d1… by position. `pulled` is the web
// revision of that day the trip file last took in (pull-itinerary.mjs); the Worker lets the built day replace a web
// version that is not newer.
function builtItinerary(trip, pulled = {}) {
  return Object.fromEntries(trip.days.map(day => {
    const items = day.items.map(([time, title, note, place], index) => ({ id: 'd' + index, v: 1, time, title, ...(note ? { note } : {}), ...(place || place === false ? { place } : {}) }));
    return [day.id, { hash: itineraryHash(items), items, ...(pulled[day.id] ? { pulled: pulled[day.id] } : {}) }];
  }));
}
// itineraryPulled in the trip file: { "YYYY-MM-DD": web revision taken in }, written by pull-itinerary.mjs.
function normalizePulled(value, days) {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('itineraryPulled 必须是对象（由 pull-itinerary.mjs 写入）');
  return Object.fromEntries(Object.entries(value).filter(([id]) => days.some(day => day.id === id)).map(([id, revision]) => {
    if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('itineraryPulled 的版本号无效：' + id);
    return [id, revision];
  }));
}
// Before an online build: the web page must not have itinerary changes the trip file has not taken in, or this
// publish would be built on stale days. Only for a guide that is already online: its link is in the trip file's url
// (pull-itinerary.mjs writes it) or, for Cloudflare, in published.json.
async function checkPulled(url, pulled, days, tripPath) {
  let response;
  try {
    response = await fetch(new URL('/api/itinerary', url), { headers: { Accept: 'application/json' } });
  } catch (error) {
    throw new Error(`读不到网页上的行程（${error.message}）。确认联网、链接 ${url} 正确后再构建。`);
  }
  if (!response.ok) throw new Error(`读不到网页上的行程（${response.status}）。确认链接 ${url} 是这趟旅行的在线攻略后再构建。`);
  const web = (await response.json()).days || {};
  const behind = Object.entries(web).filter(([id, day]) => days.some(other => other.id === id) && day.revision > (pulled[id] || 0)).map(([id]) => id);
  if (behind.length) {
    throw new Error(`网页上 ${behind.join('、')} 的行程有新的修改，资料里还没拉回。先运行：\n`
      + `node "${resolve(root, 'scripts/pull-itinerary.mjs')}" ${url} <trip.json>\n`
      + `把网页上的修改写回资料、和用户核对后，再生成公开资料（保留 itineraryPulled）并重新构建。（本次构建用的是 ${tripPath}）`);
  }
}
function siteUrl(value) {
  if (value == null || value === '') return '';
  let url;
  try { url = new URL(string(value, 'url', 300)); } catch { throw new Error('url 必须是在线攻略的完整链接'); }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('url 要以 https:// 开头');
  return url.origin + '/';
}
const HOME_SCREEN_GUIDE_PATH = '/home-screen-guide.png';

// The online Worker: the page, the trip's day IDs, whether one person keeps the ledger (then custom categories
// may reach the server) and the built itinerary, followed by assets/site-worker.mjs.
function workerSource(page, runtime, pulled) {
  const [header, base64] = page.icon.split(',');
  const type = header.slice('data:'.length, -';base64'.length);
  const ids = page.trip.days.map(day => day.id);
  const guide = { path: HOME_SCREEN_GUIDE_PATH, type: 'image/png', base64: page.guidePng };
  const icon = { path: '/apple-touch-icon.' + type.split('/')[1], type, base64 };
  return `const page = ${JSON.stringify(render({ ...page, mode: 'online', icon: icon.path }))};\nconst tripDayIds = new Set(${JSON.stringify(ids)});\n`
    + `const homeScreenIcon = ${JSON.stringify(icon)};\nconst homeScreenGuide = ${JSON.stringify(guide)};\nconst tripSolo = ${page.trip.members.length < 2};\nconst tripItinerary = ${JSON.stringify(builtItinerary(page.trip, pulled))};\n${runtime}`;
}

function normalizeMembers(value) {
  if (value == null) return [];
  const members = list(value, 'members', 12).map(name => string(name, 'members', 16));
  if (members.length < 2) throw new Error('members 至少填两个人，一个人出行不用填');
  if (new Set(members).size !== members.length) throw new Error('members 里的名字不能重复');
  return members;
}

// Which map apps the guide offers: overseas trips get Google and Apple; mainland China and places where both
// worlds are common (Hong Kong, Macau, Taiwan) get all four. city helps Amap and Baidu search.
const MAP_REGIONS = { overseas: ['google', 'apple'], domestic: ['amap', 'baidu', 'apple', 'google'], both: ['google', 'apple', 'amap', 'baidu'] };
function normalizeMaps(value) {
  if (value == null) return { region: 'overseas', apps: MAP_REGIONS.overseas, city: '' };
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('maps 必须是对象，例如 {"region":"domestic","city":"上海"}');
  const region = value.region ?? 'overseas';
  if (!Object.hasOwn(MAP_REGIONS, region)) throw new Error('maps.region 只能是 overseas、domestic 或 both');
  return { region, apps: MAP_REGIONS[region], city: string(value.city, 'maps.city', 20, true) };
}

function normalizeTimeZone(value) {
  if (value === undefined) return undefined;
  const timeZone = string(value, 'timeZone', 100);
  try {
    return new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone;
  } catch {
    throw new Error('timeZone 请填写有效的时区，例如 Asia/Hong_Kong');
  }
}

function normalizeTrip(raw) {
  const days = list(raw?.days, 'days', 90).map(normalizeDay);
  if (!days.length) throw new Error('至少需要一天行程');
  if (days.some((day, index) => index > 0 && day.id <= days[index - 1].id)) throw new Error('请按日期升序填写 days，每天只出现一次');
  const id = string(raw.id, 'id', 90);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error('id 请用小写英文字母、数字和连字符');
  const title = string(raw.title, 'title', 85);
  const currency = raw.currency || 'CNY';
  if (!/^[A-Z]{3}$/.test(currency) || !Intl.supportedValuesOf('currency').includes(currency)) {
    throw new Error('currency 请填写有效的三字母货币代码');
  }
  // Optional second currency: what is paid locally, converted to the settlement currency at a rate looked up when
  // the guide is generated (settlement units per one local unit). Each row keeps the rate it was logged with.
  const localCurrency = raw.localCurrency || currency;
  if (!/^[A-Z]{3}$/.test(localCurrency) || !Intl.supportedValuesOf('currency').includes(localCurrency)) {
    throw new Error('localCurrency 请填写有效的三字母货币代码');
  }
  const exchangeRate = localCurrency === currency ? 1 : Number(raw.exchangeRate);
  if (!(Number.isFinite(exchangeRate) && exchangeRate > 0 && exchangeRate < 1e6)) {
    throw new Error('当地货币和结账货币不同，请填写 exchangeRate（1 单位当地货币折合多少结账货币）');
  }
  // The ledger is an optional module: false leaves a guide with only the itinerary and the personal checklist.
  if (raw.ledger !== undefined && typeof raw.ledger !== 'boolean') throw new Error('ledger 只能是 true 或 false');
  const ledger = raw.ledger !== false;
  // With members, split: false keeps one shared book (no AA); the default splits into 全员均摊 and 个人开销.
  if (raw.split !== undefined && typeof raw.split !== 'boolean') throw new Error('split 只能是 true 或 false');
  const first = days[0].id.slice(5).replace('-', '/');
  const last = days.at(-1).id.slice(5).replace('-', '/');

  return {
    id,
    title,
    titleLines: list(raw.titleLines || [title], 'titleLines', 3).map(value => string(value, 'titleLines', 85)),
    badge: string(raw.badge, 'badge', 80, true) || title,
    subtitle: string(raw.subtitle, 'subtitle', 220, true),
    dates: string(raw.dates, 'dates', 80, true) || (first === last ? first : `${first} — ${last}`),
    style: string(raw.style, 'style', 60, true),
    coverCredit: string(raw.coverCredit, 'coverCredit', 160, true),
    localeCurrency: currency,
    localCurrency,
    exchangeRate,
    rateDate: string(raw.rateDate, 'rateDate', 30, true),
    packing: normalizePacking(raw.packing),
    ledger,
    members: ledger ? normalizeMembers(raw.members) : [],
    split: raw.split !== false,
    maps: normalizeMaps(raw.maps),
    timeZone: normalizeTimeZone(raw.timeZone),
    days,
  };
}

function html(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

async function imageData(file, limit) {
  if (!file) return '';
  const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }[extname(file).toLowerCase()];
  if (!mime) throw new Error('图片请使用 JPG、PNG 或 WebP');
  const bytes = await readFile(file);
  if (!bytes.length || bytes.length > limit) throw new Error(`图片须小于 ${Math.round(limit / 1024)} KB`);
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

async function loadGuideIcon(tripPath, override) {
  const limit = 80 * 1024;
  if (override) return imageData(override, limit);
  const adjacent = resolve(dirname(resolve(tripPath)), 'icon.png');
  try {
    return await imageData(adjacent, limit);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return imageData(resolve(root, 'assets/stamp-icons/horizon.png'), limit);
  }
}

// The transport card pictures live as small files; every output carries them inline so no host has to serve them.
async function embedTransportIcons(css) {
  let embedded = css;
  for (const [reference, filename] of css.matchAll(/url\("transport-icons\/([a-z]+\.webp)"\)/g)) {
    const bytes = await readFile(resolve(root, 'assets/transport-icons', filename));
    embedded = embedded.replaceAll(reference, 'url("data:image/webp;base64,' + bytes.toString('base64') + '")');
  }
  return embedded;
}

const DEFAULT_THEME = 'plush-note';

async function loadTheme(name, ancestors = new Set()) {
  const key = string(name, 'theme', 60);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) {
    throw new Error('theme 请使用主题文件名，例如 plush-note');
  }
  if (ancestors.has(key)) throw new Error('主题继承循环：' + [...ancestors, key].join(' → '));
  const directory = resolve(root, 'assets/themes');
  const source = await readFile(resolve(directory, key + '.css'), 'utf8').catch(async error => {
    if (error.code !== 'ENOENT') throw error;
    // Older trips may name themes that were removed (plush, plush-sky, minimal-light, classic).
    if (!ancestors.size && key !== DEFAULT_THEME) {
      console.warn('主题 ' + key + ' 已不再提供，改用默认主题 ' + DEFAULT_THEME);
      return null;
    }
    const choices = (await readdir(directory)).filter(file => file.endsWith('.css')).map(file => file.slice(0, -4));
    throw new Error('未知主题 ' + key + '。可选主题：' + choices.sort().join('、'));
  });
  if (source === null) return loadTheme(DEFAULT_THEME);
  const base = source.match(/^\s*\/\*\s*extends:\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*\*\//)?.[1];
  const inherited = base ? await loadTheme(base, new Set([...ancestors, key])) : null;
  let embedded = source;
  // Bundle local, licensed font assets into the standalone output, not network imports.
  const fontAssets = [...source.matchAll(/url\(["']?\.\.\/fonts\/([a-z0-9-]+\.woff2)["']?\)/gi)];
  for (const [reference, filename] of fontAssets) {
    const bytes = await readFile(resolve(root, 'assets/fonts', filename));
    embedded = embedded.replaceAll(reference, 'url("data:font/woff2;base64,' + bytes.toString('base64') + '")');
  }
  const licenses = new Set([...source.matchAll(/\/\*\s*font-license:\s*([a-z0-9-]+-OFL\.txt)\s*\*\//gi)].map(match => match[1]));
  for (const filename of licenses) {
    const license = await readFile(resolve(root, 'assets/fonts', filename), 'utf8');
    embedded += '\n/* ' + license.replaceAll('*/', '* /') + ' */\n';
  }
  const css = inherited ? inherited.css + '\n' + embedded : embedded;
  const lastHex = name => [...css.matchAll(new RegExp('--' + name + ':\\s*(#[0-9a-f]{6})\\s*;', 'gi'))].at(-1)?.[1];
  const color = lastHex('bg');
  if (!color) throw new Error('主题 ' + key + ' 需要定义六位 HEX 背景色 --bg');
  // The status bar sits above the cover, so it takes a cover-like tone rather than the page background:
  // the theme's dark ink when there is a cover photo (the page refines it from the photo), else the plain cover colour.
  return { key, css, color, coverColor: lastHex('dark') || color, fallbackColor: lastHex('cover-fallback') || color };
}

function render({ template, client, layout, theme, trip, mode, cover, icon, guidePng }) {
  const { localeCurrency, ...publicTrip } = trip;
  const data = JSON.stringify({ mode, trip: { ...publicTrip, currency: localeCurrency } })
    .replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026');
  const replacements = {
    TITLE: html(trip.title),
    LAYOUT: layout,
    THEME: theme.css,
    THEMECOLOR: cover ? theme.coverColor : theme.fallbackColor,
    HERO: (trip.titleLines.length ? trip.titleLines : [trip.title]).map(html).join('<br>'),
    BADGE: html(trip.badge),
    SUBTITLE: html(trip.subtitle),
    DATES: html(trip.dates),
    PILLS: [trip.dates, trip.days.length + ' DAYS', trip.style].filter(Boolean)
      .map(value => `<span class="pill">${html(value)}</span>`).join(''),
    HOMESCREENGUIDE: mode === 'online' ? HOME_SCREEN_GUIDE_PATH : 'data:image/png;base64,' + guidePng,
    ICON: icon ? `<link rel="icon" href="${icon}"><link rel="apple-touch-icon" href="${icon}">` : '',
    COVER: `:root{--status-tint:${cover ? theme.coverColor : theme.fallbackColor}}` + (cover ? `:root{--cover:url("${cover}")}` : ''),
    CREDIT: trip.coverCredit ? `<div class="cover-credit">${html(trip.coverCredit)}</div>` : '',
    DATA: data,
    CLIENT: client,
  };
  return template.replace(/@@([A-Z]+)@@/g, (_, key) => {
    if (!(key in replacements)) throw new Error('未知模板字段 ' + key);
    return replacements[key];
  });
}

async function main() {
  if (positionals.length !== 1 || (!values.local && !values.site && !values.gallery && !values.cloudflare)) {
    throw new Error('用法：node build.mjs trip.json [--local guide.html] [--gallery components.html] [--site site-directory] [--cloudflare cloudflare-directory] [--cover cover.jpg] [--icon icon.png] [--theme plush-note]');
  }

  const [raw, template, client, layout, cover, icon, guidePng] = await Promise.all([
    readFile(positionals[0], 'utf8').then(JSON.parse),
    readFile(resolve(root, 'assets/template.html'), 'utf8'),
    readFile(resolve(root, 'assets/client.js'), 'utf8'),
    readFile(resolve(root, 'assets/layout.css'), 'utf8').then(embedTransportIcons),
    imageData(values.cover, 750 * 1024),
    loadGuideIcon(positionals[0], values.icon),
    readFile(resolve(root, 'assets/home-screen-guide.png'), 'base64'),
  ]);
  const theme = await loadTheme(values.theme ?? raw.theme ?? DEFAULT_THEME);
  const trip = { ...normalizeTrip(raw), theme: theme.key };
  // A single optional public scenic photo per day, embedded for offline use.
  await Promise.all(trip.days.map(async (day, index) => {
    const photo = raw.days[index].photo;
    if (photo == null) return;
    if (typeof photo !== 'object' || Array.isArray(photo)) throw new Error('days[].photo 必须是对象');
    const path = string(photo.path, 'days[].photo.path', 400);
    const alt = string(photo.alt, 'days[].photo.alt', 160);
    const caption = string(photo.caption, 'days[].photo.caption', 100, true);
    day.photo = { src: await imageData(resolve(dirname(resolve(positionals[0])), path), 350 * 1024), alt, caption };
  }));
  if (!trip.ledger && (values.site || values.cloudflare)) {
    console.warn('提示：这趟攻略没有账单（ledger: false），在线发布照样要设置旅行口令和数据库，同行人用口令在网页上修改行程。');
  }
  const page = { template, client, layout, theme, trip, cover, icon, guidePng };
  const pulled = normalizePulled(raw.itineraryPulled, trip.days);
  const url = siteUrl(raw.url);
  if (values.gallery) {
    const target = resolve(values.gallery);
    const gallery = await readFile(resolve(root, 'assets/gallery.js'), 'utf8');
    const galleryStyle = await readFile(resolve(root, 'assets/gallery.css'), 'utf8');
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, render({ ...page, mode: 'gallery', client: gallery + '\n' + client, layout: layout + '\n' + galleryStyle }));
    console.log(target);
  }
  if (values.local) {
    const target = resolve(values.local);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, render({ ...page, mode: 'local' }));
    console.log(target);
  }
  let onlineWorker;
  if (values.cloudflare || values.site) {
    const runtime = await readFile(resolve(root, 'assets/site-worker.mjs'), 'utf8');
    onlineWorker = workerSource(page, runtime, pulled);
  }
  if (values.cloudflare) {
    // 用户自己的 Cloudflare 账号：与 Sites 版同一个 Worker 和 D1 账单，用 wrangler 部署，任何能跑命令行的 agent 都能接手。
    const directory = resolve(values.cloudflare);
    // Already online: the link is in the trip file or in published.json (step 8 of the first publish).
    const published = await readFile(resolve(directory, 'published.json'), 'utf8').then(JSON.parse).catch(() => ({}));
    const live = url || siteUrl(published.url);
    if (live) await checkPulled(live, pulled, trip.days, positionals[0]);
    else console.warn('提示：资料里没有 url，也没有 published.json，按首次发布处理。已经上线的攻略，请先记下链接，构建会先检查网页上改过的行程有没有拉回。');
    await mkdir(resolve(directory, 'worker'), { recursive: true });
    const identityPath = resolve(directory, 'travel-id.txt');
    try {
      await writeFile(identityPath, trip.id + '\n', { flag: 'wx' });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if ((await readFile(identityPath, 'utf8')).trim() !== trip.id) {
        throw new Error('发布目录已有另一趟旅行，请使用新的目录');
      }
    }
    await writeFile(resolve(directory, 'worker/index.js'), onlineWorker);
    await copyMigrations(resolve(directory, 'migrations'));
    const configPath = resolve(directory, 'wrangler.json');
    const existing = await readFile(configPath, 'utf8').then(JSON.parse).catch(error => {
      if (error.code === 'ENOENT') return {};
      throw new Error('wrangler.json 无法读取：' + error.message);
    });
    const name = ('travel-' + trip.id).slice(0, 63).replace(/-+$/, '');
    // 保留已有的 name 与 d1_databases（含 database_id），重建不会换站点或丢账单。
    await writeFile(configPath, JSON.stringify({
      name,
      compatibility_date: '2026-11-01',
      workers_dev: true,
      ...existing,
      main: 'worker/index.js',
    }, null, 2) + '\n');
    await writeFile(resolve(directory, '.gitignore'), '.wrangler/\n.dev.vars*\nnode_modules/\n', { flag: 'wx' }).catch(error => {
      if (error.code !== 'EEXIST') throw error;
    });
    console.log(directory);
  }
  if (values.site) {
    const directory = resolve(values.site);
    const worker = resolve(directory, 'worker/index.js');
    const configDirectory = resolve(directory, '.openai');
    const configPath = resolve(configDirectory, 'hosting.json');
    const config = await readFile(configPath, 'utf8').then(JSON.parse).catch(error => {
      if (error.code === 'ENOENT') return {};
      throw error;
    });
    if (config.static || config.d1 && config.d1 !== 'DB') {
      throw new Error('该目录已用于另一种发布配置，请为此行程使用独立发布目录');
    }
    // A Site that already exists must say where it is, so the build can check the web's itinerary changes first.
    if (url) await checkPulled(url, pulled, trip.days, positionals[0]);
    else console.warn('提示：资料里没有 url，按首次发布处理。已经上线的攻略，请把链接写进资料的 url，构建会先检查网页上改过的行程有没有拉回。');
    await mkdir(dirname(worker), { recursive: true });
    const identityPath = resolve(directory, 'travel-id.txt');
    try {
      await writeFile(identityPath, trip.id + '\n', { flag: 'wx' });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if ((await readFile(identityPath, 'utf8')).trim() !== trip.id) {
        throw new Error('发布目录已有另一趟旅行，请使用新的目录');
      }
    }
    await writeFile(worker, onlineWorker);
    await copyMigrations(resolve(directory, 'drizzle'), true);
    await mkdir(configDirectory, { recursive: true });
    await copyFile(resolve(root, 'assets/build-site.mjs'), resolve(directory, 'build.mjs'));
    await writeFile(resolve(directory, 'package.json'), '{"private":true,"type":"module","scripts":{"build":"node build.mjs"}}\n', { flag: 'wx' }).catch(error => {
      if (error.code !== 'EEXIST') throw error;
    });
    await writeFile(resolve(directory, '.gitignore'), 'dist/\n.env*\n.dev.vars*\n', { flag: 'wx' }).catch(error => {
      if (error.code !== 'EEXIST') throw error;
    });
    await writeFile(configPath, JSON.stringify({ ...config, d1: 'DB', r2: config.r2 ?? null }, null, 2) + '\n');
    console.log(directory);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
