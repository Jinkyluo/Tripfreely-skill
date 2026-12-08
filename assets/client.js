(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const data = JSON.parse(byId('trip-data').textContent);
  const categories = ['住宿', '交通', '餐饮', '玩乐', '购物', '其他'];
  const days = data.trip.days;
  const strip = byId('strip');
  const dayNav = byId('dayNav');
  // Hairline under the pinned tabs only once the page has scrolled beneath them.
  if (dayNav) {
    const markStuck = () => {
      const stuck = dayNav.getBoundingClientRect().top <= navTopInset() + 0.5 && window.scrollY > 0;
      dayNav.classList.toggle('is-stuck', stuck);
      document.documentElement.classList.toggle('nav-pinned', stuck);
    };
    window.addEventListener('scroll', markStuck, { passive: true });
    markStuck();
    if (window.ResizeObserver) new ResizeObserver(syncNavHeight).observe(dayNav);
    syncNavHeight();
  }
  // The content below uses the bar's height for its minimum height (the date row hides on the packing tab).
  function syncNavHeight() {
    if (dayNav) document.documentElement.style.setProperty('--day-nav-h', dayNav.offsetHeight + 'px');
  }
  // The bar pins below the status bar when the page runs full screen from the Home Screen (0 in a browser tab).
  function navTopInset() {
    return parseFloat(getComputedStyle(dayNav).top) || 0;
  }
  // Scroll position at which the bar pins to the top.
  function navPinPoint() {
    const main = dayNav.parentElement;
    return main.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(main).paddingTop) - navTopInset();
  }
  // Switch day or tab without the page jumping: if the bar was pinned before the switch, every tab lands at the
  // same spot afterwards, the bar pinned and the new content starting right under it; otherwise the page stays put.
  function switchKeepingNav(change) {
    const pinned = Boolean(dayNav) && window.scrollY >= navPinPoint() - 1;
    change();
    syncNavHeight();
    if (pinned) window.scrollTo({ top: navPinPoint(), behavior: 'instant' });
  }
  // Status bar and top overscroll take the colour of the cover's top edge instead of the page background.
  tintStatusBarFromCover();
  function tintStatusBarFromCover() {
    const source = getComputedStyle(document.documentElement).getPropertyValue('--cover').trim().match(/^url\(["']?(data:image\/[^"')]+)["']?\)$/)?.[1];
    const hero = document.querySelector('.hero');
    if (!source || !hero) return;
    const image = new Image();
    image.onload = () => {
      try {
        const width = hero.offsetWidth || 375, height = hero.offsetHeight || 520;
        // background-size: cover, centred: find the slice of the photo shown along the hero's top edge.
        const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
        const sx = (image.naturalWidth - width / scale) / 2, sy = (image.naturalHeight - height / scale) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = 24; canvas.height = 4;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, sx, sy, width / scale, (height / scale) * 0.06, 0, 0, 24, 4);
        const pixels = ctx.getImageData(0, 0, 24, 4).data;
        const rgb = [0, 1, 2].map(channel => {
          let total = 0;
          for (let i = channel; i < pixels.length; i += 4) total += pixels[i];
          // Blend a little of the dark ink in, as the cover's overlay does.
          return Math.round((total / (pixels.length / 4)) * 0.82 + 0x2E * 0.18);
        });
        const hex = '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
        document.documentElement.style.setProperty('--status-tint', hex);
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex);
      } catch { /* keep the build-time colour */ }
    };
    image.src = source;
  }
  const modeTabs = document.querySelector('.mode-tabs');
  // Without the ledger module the page has two tabs: 每日行程 and 个人清单.
  const ledgerOn = data.trip.ledger !== false;
  if (!ledgerOn) {
    document.getElementById('expenseModeTab')?.remove();
    modeTabs?.classList.add('no-ledger');
  }
  const itineraryView = document.querySelector('.shell');
  const packingView = byId('packingView');
  const expensesView = byId('expenseView');
  const homeScreenOpen = byId('homeScreenOpen');
  const homeScreenGuide = byId('homeScreenGuide');
  if (data.mode !== 'gallery' && ['http:', 'https:'].includes(location.protocol)
      && !navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches
      && typeof homeScreenGuide.showModal === 'function') {
    homeScreenOpen.hidden = false;
    homeScreenOpen.addEventListener('click', () => homeScreenGuide.showModal());
  }
  const bill = byId('billView');
  const rowsEl = byId('expenseList');
  const addDialog = byId('expenseModalBackdrop');
  const lockDialog = byId('expenseLock');
  const passphrase = byId('expensePassphrase');
  const status = byId('ledgerStatus');
  const addButton = byId('expenseAddBtn');
  const localKey = 'travel-guide-ledger-v1:' + data.trip.id;
  const moneyFormat = currencyFormat(data.trip.currency);
  // A bare $ means US dollars and a bare ¥ means yuan; other dollars and yen spell out which (HK$, JP¥, SGD).
  function currencyFormat(code) {
    const options = { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: 2 };
    const narrow = new Intl.NumberFormat('zh-CN', { ...options, currencyDisplay: 'narrowSymbol' });
    const sign = narrow.formatToParts(0).find(part => part.type === 'currency')?.value;
    const ambiguous = (sign === '$' && code !== 'USD') || (sign === '¥' && code !== 'CNY');
    return ambiguous ? new Intl.NumberFormat('zh-CN', { ...options, currencyDisplay: 'symbol' }) : narrow;
  }
  // Multi-person ledger (online versions only): shared rows carry who logged and paid them, personal rows stay on
  // this device. A one-person or local guide keeps the plain ledger.
  let members = Array.isArray(data.trip.members) ? data.trip.members : [];
  const multi = members.length >= 2 && data.mode !== 'local';
  // Both multi-person ledgers work the same way: each row is 全员 (on the server, noting who logged it) or 个人
  // (only on this device). split: false (多人一本账) only drops the AA settlement and shows what each person logged.
  const splitOn = multi && data.trip.split !== false;
  const ledgerStorage = byId('ledgerStorage');
  const storageHelp = byId('ledgerStorageHelp');
  const storageDetails = byId('ledgerStorageDetails');
  // The line under 完整账单 names where this ledger lives. The ? opens a side-by-side of the two kinds, with the
  // one this page uses marked 当前. Offline is not a third kind: it is the cloud ledger while the server can't be reached.
  const storageStates = [
    { key: 'cloud', name: '云端账单', text: multi
      ? '存在服务器上。换手机、换浏览器，用同一个链接和旅行口令就能看到。全员账目同行人共享；个人开销只存在当前浏览器。'
      : '存在服务器上。换手机、换浏览器，用同一个链接和旅行口令就能看到。',
      note: `离线时：显示上次读到的账，${multi ? '新记的全员账目' : '新记的账'}暂时存不进去，联网后会自动重新读取。` },
    { key: 'local', name: '仅此浏览器', text: '账只存在当前浏览器。换手机、换浏览器都看不到，同行人看到的是各自的账。可以在完整账单里导出长图或 Excel 备份。' },
  ];
  // state: 'cloud', 'offline' (the cloud ledger, unreachable for now), 'local', or '' in the gallery.
  function renderStorage(state) {
    const kind = state === 'offline' ? 'cloud' : state;
    const label = storageStates.find(item => item.key === kind)?.name || '演示账单';
    ledgerStorage.textContent = state === 'offline' ? label + ' · 离线' : label;
    storageDetails.innerHTML = `<dl class="storage-states">${storageStates.map(item => {
      const current = item.key === kind ? `<span class="storage-current">${state === 'offline' ? '当前 · 离线' : '当前'}</span>` : '';
      const note = item.note ? `<dd class="storage-note">${html(item.note)}</dd>` : '';
      return `<div class="storage-state${current ? ' is-current' : ''}"><dt>${html(item.name)}${current}</dt><dd>${html(item.text)}</dd>${note}</div>`;
    }).join('')}</dl>`;
  }
  renderStorage({ online: 'cloud', local: 'local' }[data.mode] || '');
  storageHelp.addEventListener('click', () => {
    storageDetails.hidden = !storageDetails.hidden;
    storageHelp.setAttribute('aria-expanded', String(!storageDetails.hidden));
  });
  const meKey = 'travel-guide-me-v1:' + data.trip.id;
  const personalKey = 'travel-guide-personal-v1:' + data.trip.id;
  const ownerKey = 'travel-guide-owner-v1:' + data.trip.id;
  const readStore = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const writeStore = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
  let me = multi && members.includes(readStore(meKey)) ? readStore(meKey) : '';
  // Custom categories are personal: up to two per device, kept on this device. One person's ledger (local or online)
  // may use them on every row; a multi-person ledger only on personal rows, since 全员 rows keep the six presets.
  // A row with a custom category carries its icon, so another device can still show it.
  const customKey = 'travel-guide-categories-v1:' + data.trip.id;
  const maxCustom = 8 - categories.length;
  const validCategoryName = name => name.length > 0 && name.trim() === name && [...name].length <= 4;
  // Icons a custom category can wear, and the ones a likely name picks for you (机票 → plane, 签证 → passport).
  const customIcons = ['flight', 'train', 'ferry', 'car', 'fuel', 'passport', 'mobile', 'luggage', 'coffee', 'cash', 'card', 'dress'];
  const iconHints = [[/机|航|飞/, 'flight'], [/火车|高铁|动车|车票|铁路/, 'train'], [/船|渡轮|游轮/, 'ferry'], [/租车|自驾|包车/, 'car'],
    [/油|充电/, 'fuel'], [/签|证|护照/, 'passport'], [/卡|网|流量|话费|电话/, 'mobile'], [/行李|托运|寄存/, 'luggage'],
    [/咖啡|奶茶|饮|茶/, 'coffee'], [/小费|现金/, 'cash'], [/手续|汇|刷卡|银行/, 'card'], [/衣|服|鞋/, 'dress']];
  const suggestIcon = name => iconHints.find(([pattern]) => pattern.test(name))?.[1] || '';
  // Stored as [{ name, icon }]; an older plain name gets the icon its name suggests.
  function customCategories() {
    try {
      const list = JSON.parse(readStore(customKey) || '[]');
      if (!Array.isArray(list)) return [];
      const seen = new Set();
      return list.map(item => typeof item === 'string' ? { name: item } : item)
        .filter(item => typeof item?.name === 'string' && validCategoryName(item.name) && !categories.includes(item.name) && !seen.has(item.name) && seen.add(item.name))
        .map(item => ({ name: item.name, icon: customIcons.includes(item.icon) ? item.icon : suggestIcon(item.name) || 'pin' }))
        .slice(0, maxCustom);
    } catch {
      return [];
    }
  }
  // Two currencies: the settlement currency every total uses, and the local currency a row may be paid in.
  // A local-currency row keeps its original amount and the rate it was logged with; cents is always settled.
  const settleCurrency = data.trip.currency;
  const localCurrency = data.trip.localCurrency || settleCurrency;
  const tripRate = Number(data.trip.exchangeRate) || 1;
  const dualCurrency = localCurrency !== settleCurrency;
  const currencyKey = 'travel-guide-currency-v1:' + data.trip.id;
  const currencyFormats = new Map();
  function moneyIn(code, cents) {
    if (!currencyFormats.has(code)) {
      currencyFormats.set(code, currencyFormat(code));
    }
    return currencyFormats.get(code).format(cents / 100);
  }
  const isForeign = row => Boolean(row.currency && row.currency !== settleCurrency && Number.isFinite(row.original));
  function rateNote() {
    return dualCurrency ? `汇率：1 ${localCurrency} = ${tripRate} ${settleCurrency}${data.trip.rateDate ? `（${data.trip.rateDate} 参考）` : '（参考）'}，${localCurrency} 账目按记账时的汇率折算成 ${settleCurrency}` : '';
  }
  // Map app for 导航: the trip offers two (overseas) or four (China) apps; each device picks one on its first tap.
  const mapNames = { google: 'Google 地图', apple: 'Apple 地图', amap: '高德地图', baidu: '百度地图' };
  const mapApps = Array.isArray(data.trip.maps?.apps) && data.trip.maps.apps.length ? data.trip.maps.apps : ['google', 'apple'];
  const mapKey = 'travel-guide-map-v1:' + data.trip.id;
  let mapApp = mapApps.includes(readStore(mapKey)) ? readStore(mapKey) : '';
  function initialDayIndex(days, timeZone, now = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    });
    const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
    const today = [parts.year, parts.month, parts.day].join('-');
    const next = days.findIndex(day => day.id > today);
    return next === -1 ? days.length - 1 : Math.max(0, next - 1);
  }
  let activeIndex = data.mode === 'gallery' ? 0 : initialDayIndex(days, data.trip.timeZone);
  let ledger = {};
  let mode = 'trip';
  let billMode = 'day';
  let settleOpen = false;
  // The row being edited in the 记一笔 sheet (null when adding), and the row swiped open to show its delete button.
  let editing = null;
  let swipedId = '';
  let pendingAdd = null;
  let busy = false;
  let opening = false;
  let refreshing = false;
  let ledgerEpoch = 0;
  let toastTimer;

  function html(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  // One monoline icon set for the day notes, lodging card and flight plane.
  // Trip data names an icon (taxi, food, ...); emoji from older data map to the same names.
  const travelIcons = {
    hotel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-5h6v5M8 7h2m4 0h2M8 11h2m4 0h2"/>',
    passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 10h6m-3-3c-2 2-2 4 0 6m0-6c2 2 2 4 0 6m-3 4h6"/>',
    bus: '<rect x="4" y="4" width="16" height="14" rx="3"/><path d="M4 12h16M12 4v8M7 18v2m10-2v2m-10-4h1m8 0h1"/>',
    night: '<path d="M19.7 14.8A8.5 8.5 0 0 1 9.2 4.3 8.5 8.5 0 1 0 19.7 14.8Z"/><path d="m16 3 .8 2.2L19 6l-2.2.8L16 9l-.8-2.2L13 6l2.2-.8Z"/>',
    car: '<path d="m5 10 2-5h10l2 5M5 10h14l2 3v5H3v-5l2-3Zm0 8v2m14-2v2m-13-5h2m8 0h2"/>',
    parking: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 16V8h3a2 2 0 0 1 0 4h-3"/>',
    coat: '<path d="m8 4 4 3 4-3 5 4-3 5-2-1v8H8v-8l-2 1-3-5 5-4Zm4 3v13"/>',
    sea: '<path d="M3 8c3 0 3-3 6-3s3 3 6 3 3-3 6-3M3 13c3 0 3-3 6-3s3 3 6 3 3-3 6-3M3 18c3 0 3-3 6-3s3 3 6 3 3-3 6-3"/>',
    kayak: '<path d="M3 14c5 4 13 4 18-1l-2 5H6l-3-4ZM7 7l10 9m-11-9 2-2 3 3-2 2"/>',
    sunset: '<path d="M3 17h18M7 17a5 5 0 0 1 10 0M12 4v4M4 8l3 3m13-3-3 3M5 20h14"/>',
    road: '<path d="M7 3 3 21m14-18 4 18M12 3v4m0 4v3m0 4v3"/>',
    fuel: '<rect x="4" y="3" width="10" height="17" rx="1"/><path d="M6 6h6v5H6zM3 21h12m0-10h2l2 3v4a1 1 0 0 0 2 0V9l-3-3"/>',
    flight: '<path d="M22 12c0-.6-.7-1-1.5-1H15l-4-8H8l2 8H5L3 8H1l2 4-2 4h2l2-3h5l-2 8h3l4-8h5.5c.8 0 1.5-.4 1.5-1Z"/>',
    luggage: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3m-6 0v13m6-13v13"/>',
    metro: '<rect x="6" y="3" width="12" height="16" rx="4"/><path d="M6 12h12M9 19l-2 2m8-2 2 2M9 15h1m4 0h1"/>',
    ferry: '<path d="M4 12h16l-3 7H7l-3-7Zm4 0V7h8v5m-5-5V3h3v4M3 21h18"/>',
    walk: '<path d="M4 10c2 0 4-2 5-5l4 6 5 2c2 1 3 2 3 4v2H3v-5c0-2 0-3 1-4Zm-1 7h18M11 10l2-1m1 3 2-1"/>',
    ticket: '<path d="M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm10 0v2m0 3v1m0 3v2"/>',
    nature: '<path d="M12 21v-5m-6 0a4 4 0 0 1-2-7 5 5 0 0 1 8-5 5 5 0 0 1 8 5 4 4 0 0 1-2 7H6Z"/>',
    taxi: '<path d="m5 11 2-5h10l2 5M5 11h14l2 3v4H3v-4l2-3Zm0 7v2m14-2v2m-13-4h2m8 0h2M10 6V3h4v3"/>',
    train: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M9 21l1-3m5 3-1-3M9 14.5h1m4 0h1"/>',
    shopping: '<path d="M5 8h14l-1 13H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4m12-4v4"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    dress: '<path d="M9 3h6l-1 5 5 13H5l5-13-1-5Zm1 5h4"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    mobile: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4M8 14h2m4 0h2M8 17h2"/>',
    coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Zm13 1h1a3 3 0 0 1 0 6h-1M8 3v3m4-3v3M3 22h16"/>',
    food: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3m7 18V3c-2 1-3 4-3 8h3"/>',
    temple: '<path d="M12 2v3m-7 6 7-6 7 6M4 11h16M6 11v9m12-9v9M10 20v-5h4v5M3 21h18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    rain: '<path d="M3 12a9 9 0 0 1 18 0H3Zm9 0v7a2 2 0 0 0 4 0"/>',
    plug: '<path d="M9 2v5m6-5v5M6 7h12v4a6 6 0 0 1-12 0V7Zm6 10v5"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    place: '<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    warning: '<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.5"/>',
    tip: '<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-4 10.5c1 1 1.5 2 1.5 3h5c0-1 .5-2 1.5-3A6 6 0 0 0 12 3Z"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2Zm4 4h4"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    receipt: '<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    pin: '<path d="M9 3h6l-1 6 4 3v2H6v-2l4-3-1-6Zm3 11v7"/>',
    more: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
  };
  const iconForEmoji = {
    '🏨': 'hotel', '🛂': 'passport', '🚌': 'bus', '🌙': 'night', '🚗': 'car', '🅿': 'parking', '🧥': 'coat', '🌊': 'sea',
    '🛶': 'kayak', '🌅': 'sunset', '🛣': 'road', '⛽': 'fuel', '✈': 'flight', '🧳': 'luggage', '🚇': 'metro', '⛴': 'ferry',
    '👟': 'walk', '🎟': 'ticket', '🌳': 'nature', '🚕': 'taxi', '🚆': 'train', '🛍': 'shopping', '💵': 'cash', '💳': 'card',
    '👗': 'dress', '📞': 'phone', '📱': 'mobile', '📅': 'calendar', '☕': 'coffee', '🍽': 'food', '🛕': 'temple', '☀': 'sun',
    '☔': 'rain', '🔌': 'plug', '🕒': 'time', '📍': 'place', '⚠': 'warning', '💡': 'tip', '📌': 'pin', '🏩': 'hotel',
    '🛏': 'hotel', '🚐': 'bus', '🚙': 'car', '🚘': 'car', '🚖': 'taxi', '🚉': 'train', '🚄': 'train', '🚅': 'train',
    '🚈': 'metro', '🛬': 'flight', '🛫': 'flight', '🚢': 'ferry', '🛳': 'ferry', '🎫': 'ticket', '🌲': 'nature', '🌴': 'nature',
    '🏖': 'sea', '💰': 'cash', '💴': 'cash', '💲': 'cash', '👕': 'coat', '👖': 'dress', '☎': 'phone', '📲': 'mobile',
    '🗓': 'calendar', '📆': 'calendar', '🍵': 'coffee', '🧋': 'coffee', '🍴': 'food', '🍜': 'food', '🍲': 'food', '🥢': 'food',
    '🏛': 'temple', '🏯': 'temple', '⛩': 'temple', '🌞': 'sun', '🧴': 'sun', '🌂': 'rain', '🌧': 'rain', '🔋': 'plug',
    '⏰': 'time', '⏱': 'time', '⌛': 'time', '🗺': 'place', '❗': 'warning', '🚨': 'warning', '📝': 'pin', '🎒': 'luggage',
    '🔔': 'bell', '✅': 'check', '✔': 'check'
  };
  function lineIcon(value) {
    const raw = String(value || 'pin').replace(/\uFE0F/g, '').trim();
    const name = Object.hasOwn(travelIcons, raw) ? raw : iconForEmoji[raw] || 'pin';
    return `<svg class="line-icon" data-icon="${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${travelIcons[name]}</svg>`;
  }

  // Filled icons for the transport card, all side views facing right.
  const transportModes = {
    flight: { place: '机场', icon: '<path d="M22 12c0-.6-.7-1-1.5-1H15l-4-8H8l2 8H5L3 8H1l2 4-2 4h2l2-3h5l-2 8h3l4-8h5.5c.8 0 1.5-.4 1.5-1Z"/>' },
    train: { place: '车站', icon: '<path fill-rule="evenodd" d="M2 9.5C2 8.1 3.1 7 4.5 7H13c4 0 7.3 2.4 8.7 5.9l.2.6c.3.8-.3 1.5-1.1 1.5H2V9.5ZM4.5 9.5h3V12h-3V9.5Zm5 0h3V12h-3V9.5Zm5 0h1.2c1.6 0 3 .9 3.7 2.3l.1.2h-5V9.5Z"/><path d="M2 16h20v1.6H2zM5 19h3v1.5H5zm11 0h3v1.5h-3z"/>' },
    ship: { place: '码头', icon: '<path d="M1.5 13.5h21l-2.8 5c-.3.6-.9 1-1.6 1H5.9c-.7 0-1.3-.4-1.6-1l-2.8-5Z"/><path fill-rule="evenodd" d="M5 12.5V9c0-.8.7-1.5 1.5-1.5h7.2c.5 0 1 .3 1.3.7l3 4.3H5Zm2-3h2v1.8H7V9.5Zm3.5 0h2v1.8h-2V9.5Z"/><path d="M8 4h3v2.5H8z"/>' },
    bus: { place: '车站', icon: '<path fill-rule="evenodd" d="M2 7.5C2 6.7 2.7 6 3.5 6H18c1.3 0 2.4.8 2.9 2l1 2.6c.1.3.1.5.1.8V16c0 .6-.4 1-1 1H2V7.5ZM4 8h3v3.5H4V8Zm4.5 0h3v3.5h-3V8Zm4.5 0h3v3.5h-3V8Zm4.5 0h.6c.5 0 .9.3 1.1.8l1 2.7h-2.7V8Z"/><circle cx="6.5" cy="17.5" r="2.2"/><circle cx="17" cy="17.5" r="2.2"/>' },
  };
  function transportIcon(mode) {
    const name = Object.hasOwn(transportModes, mode) ? mode : 'flight';
    return `<svg class="transport-icon" data-mode="${name}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">${transportModes[name].icon}</svg>`;
  }

  const totalIcon = document.querySelector('.trip-total-icon');
  if (totalIcon) totalIcon.innerHTML = lineIcon('receipt');

  // Keep the real select as the form value and progressive fallback. The note
  // theme uses a select-only combobox so its menu also matches the page.
  const styledCategoryMenus = getComputedStyle(document.documentElement).getPropertyValue('--category-menu-style').trim() === 'custom';
  const categoryPickers = new WeakMap();
  let categoryPickerId = 0;
  let openedCategory = null;
  const menuChevron = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>';
  const menuCheck = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3.5 8 3 3 6-6"/></svg>';

  function placeCategoryMenu(picker) {
    const { trigger, menu, topLayer } = picker;
    const rect = trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const width = viewport?.width || document.documentElement.clientWidth;
    const height = viewport?.height || document.documentElement.clientHeight;
    if (!trigger.isConnected || !rect.width || rect.bottom <= top || rect.top >= top + height) {
      closeCategoryMenu();
      return;
    }
    const gap = 6, edge = 8;
    const menuWidth = Math.min(Math.max(rect.width, 132), width - 2 * edge);
    menu.style.width = menuWidth + 'px';
    const below = Math.max(0, top + height - rect.bottom - gap - edge);
    const above = Math.max(0, rect.top - top - gap - edge);
    const opensUp = below < menu.scrollHeight && above > below;
    const space = opensUp ? above : below;
    menu.style.maxHeight = Math.min(menu.scrollHeight, Math.max(0, space)) + 'px';
    if (space < 44) { closeCategoryMenu(); return; }
    const menuLeft = Math.max(left + edge, Math.min(rect.left, left + width - menuWidth - edge));
    const menuTop = opensUp ? rect.top - gap - menu.getBoundingClientRect().height : rect.bottom + gap;
    const origin = topLayer ? {left:0, top:0} : picker.wrapper.getBoundingClientRect();
    menu.style.left = (menuLeft - origin.left) + 'px';
    menu.style.top = (menuTop - origin.top) + 'px';
    menu.dataset.direction = opensUp ? 'up' : 'down';
  }

  function highlightCategory(picker, index) {
    picker.activeIndex = Math.max(0, Math.min(index, picker.options.length - 1));
    picker.options.forEach((option, i) => option.toggleAttribute('data-active', i === picker.activeIndex));
    const option = picker.options[picker.activeIndex];
    picker.trigger.setAttribute('aria-activedescendant', option.id);
    const menuRect = picker.menu.getBoundingClientRect(), optionRect = option.getBoundingClientRect();
    if (optionRect.bottom > menuRect.bottom) picker.menu.scrollTop += optionRect.bottom - menuRect.bottom;
    if (optionRect.top < menuRect.top) picker.menu.scrollTop -= menuRect.top - optionRect.top;
  }

  function closeCategoryMenu() {
    if (!openedCategory) return;
    const picker = openedCategory;
    openedCategory = null;
    if (picker.topLayer && picker.menu.isConnected && picker.menu.matches(':popover-open')) picker.menu.hidePopover();
    picker.menu.hidden = true;
    picker.trigger.setAttribute('aria-expanded', 'false');
    picker.trigger.removeAttribute('aria-activedescendant');
    picker.wrapper.classList.remove('is-open');
    picker.owners.forEach(owner => owner.classList.remove('category-menu-owner'));
  }

  function openCategoryMenu(picker) {
    if (picker.select.disabled) return;
    if (openedCategory === picker) { closeCategoryMenu(); return; }
    closeCategoryMenu();
    picker.sync();
    openedCategory = picker;
    picker.wrapper.classList.add('is-open');
    picker.owners.forEach(owner => owner.classList.add('category-menu-owner'));
    picker.menu.hidden = false;
    if (picker.topLayer) picker.menu.showPopover();
    picker.trigger.setAttribute('aria-expanded', 'true');
    placeCategoryMenu(picker);
    if (openedCategory === picker) highlightCategory(picker, picker.select.selectedIndex);
  }

  function chooseCategory(picker, index, restoreFocus = true) {
    const option = picker.select.options[index];
    if (!option || option.disabled) return;
    const changed = picker.select.selectedIndex !== index;
    picker.select.selectedIndex = index;
    picker.sync();
    closeCategoryMenu();
    if (changed) {
      picker.select.dispatchEvent(new Event('input', { bubbles: true }));
      picker.select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (restoreFocus && picker.trigger.isConnected) picker.trigger.focus({ preventScroll: true });
  }

  function enhanceCategoryPickers(scope) {
    if (!styledCategoryMenus) return;
    for (const select of scope.querySelectorAll('select')) {
      const existing = categoryPickers.get(select);
      if (existing) { existing.sync(); continue; }
      const wrapper = document.createElement('div');
      wrapper.className = 'category-picker';
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'category-picker-trigger' + (select.classList.contains('expense-input') ? ' expense-input' : '');
      trigger.setAttribute('role', 'combobox');
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.innerHTML = '<span class="category-picker-label"></span>' + menuChevron;
      const label = trigger.querySelector('.category-picker-label');
      const menu = document.createElement('div');
      menu.className = 'category-picker-menu';
      menu.id = 'category-menu-' + (++categoryPickerId);
      menu.setAttribute('role', 'listbox');
      menu.setAttribute('aria-label', '费用分类');
      menu.hidden = true;
      const topLayer = typeof menu.showPopover === 'function';
      if (topLayer) menu.setAttribute('popover', 'manual');
      else menu.classList.add('category-picker-fallback');
      trigger.setAttribute('aria-controls', menu.id);
      const options = Array.from(select.options, (nativeOption, index) => {
        const option = document.createElement('div');
        option.className = 'category-picker-option';
        option.id = menu.id + '-option-' + index;
        option.setAttribute('role', 'option');
        const text = document.createElement('span');
        text.textContent = nativeOption.text;
        const check = document.createElement('span');
        check.className = 'category-picker-check';
        check.innerHTML = menuCheck;
        option.append(text, check);
        option.addEventListener('mousedown', event => event.preventDefault());
        option.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          chooseCategory(picker, index);
        });
        menu.append(option);
        return option;
      });
      const picker = {
        select, wrapper, trigger, menu, options, topLayer,
        owners: [select.closest('.expense-day-card'), select.closest('.gallery-tile')].filter(Boolean),
        activeIndex: select.selectedIndex,
        sync() {
          const chosen = select.options[select.selectedIndex];
          label.textContent = chosen?.text || '';
          trigger.setAttribute('aria-label', '分类：' + (chosen?.text || '请选择'));
          trigger.disabled = select.disabled;
          options.forEach((option, index) => option.setAttribute('aria-selected', String(index === select.selectedIndex)));
        }
      };
      select.before(wrapper);
      wrapper.append(select, trigger, menu);
      select.hidden = true;
      select.tabIndex = -1;
      categoryPickers.set(select, picker);
      picker.sync();
      select.addEventListener('change', () => picker.sync());
      select.form?.addEventListener('reset', () => setTimeout(() => picker.sync(), 0));
      trigger.addEventListener('click', () => openCategoryMenu(picker));
      trigger.addEventListener('keydown', event => {
        const isOpen = openedCategory === picker;
        const key = event.key;
        if (key === 'Escape' && isOpen) { event.preventDefault(); event.stopPropagation(); closeCategoryMenu(); return; }
        if (key === 'Tab' && isOpen) { chooseCategory(picker, picker.activeIndex, false); return; }
        if (['Enter', ' '].includes(key)) {
          event.preventDefault();
          if (isOpen) chooseCategory(picker, picker.activeIndex);
          else if (!event.repeat) openCategoryMenu(picker);
          return;
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
          event.preventDefault();
          if (!isOpen) openCategoryMenu(picker);
          if (openedCategory !== picker) return;
          if (key === 'Home') highlightCategory(picker, 0);
          else if (key === 'End') highlightCategory(picker, options.length - 1);
          else if (isOpen) highlightCategory(picker, picker.activeIndex + (key === 'ArrowDown' ? 1 : -1));
          return;
        }
        if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const index = Array.from(select.options).findIndex(option => option.text.toLowerCase().startsWith(key.toLowerCase()));
          if (index !== -1) {
            event.preventDefault();
            if (!isOpen) openCategoryMenu(picker);
            if (openedCategory === picker) highlightCategory(picker, index);
          }
        }
      });
    }
  }

  if (styledCategoryMenus) {
    const dismissOutside = event => {
      if (openedCategory && !openedCategory.wrapper.contains(event.target)) closeCategoryMenu();
    };
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('focusin', dismissOutside);
    const reposition = event => {
      if (openedCategory && event?.target !== openedCategory.menu) placeCategoryMenu(openedCategory);
    };
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    window.visualViewport?.addEventListener('resize', reposition);
    window.visualViewport?.addEventListener('scroll', reposition);
  }

  function money(cents) {
    return moneyFormat.format(cents / 100);
  }

  function sum(rows) {
    return rows.reduce((total, row) => total + row.cents, 0);
  }

  function toast(message, action) {
    const el = byId('expenseToast');
    el.textContent = message;
    el.classList.toggle('has-action', Boolean(action));
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', () => { el.classList.remove('show'); action.run(); }, { once: true });
      el.append(button);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), action ? 5000 : 3100);
  }

  function activeDay() {
    return days[activeIndex];
  }

  function currentLedger() {
    return ledger[activeDay().id] || { revision: 0, rows: [] };
  }

  function navigationTarget(day, label) {
    const text = label.toLowerCase();
    const matching = Object.entries(day.navigation).filter(([name]) => text.includes(name.toLowerCase()));
    matching.sort(([first], [second]) => second.length - first.length);
    return matching[0]?.[1];
  }

  function navigationUrl(day, target, app = mapApp || mapApps[0]) {
    const city = data.trip.maps?.city || '';
    if (app === 'apple') {
      const flag = { driving: 'd', walking: 'w', transit: 'r', bicycling: 'w' }[day.travelMode] || 'd';
      return 'https://maps.apple.com/?' + new URLSearchParams({ daddr: target, dirflg: flag });
    }
    // Amap and Baidu open a search with the place already filled in; tap the result, then 路线.
    if (app === 'amap') {
      return 'https://uri.amap.com/search?' + new URLSearchParams({ keyword: target, ...(city ? { city } : {}), view: 'map', src: 'travel-guide', callnative: '1' });
    }
    if (app === 'baidu') {
      return 'https://api.map.baidu.com/place/search?' + new URLSearchParams({ query: target, region: city || '全国', output: 'html', src: 'webapp.travelguide.guide' });
    }
    return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', destination: target, travelmode: day.travelMode });
  }

  function navAttributes(day, target) {
    return `href="${html(navigationUrl(day, target))}" data-nav-day="${html(day.id)}" data-nav-target="${html(target)}" target="_blank" rel="noopener"`;
  }

  function renderMapPref() {
    const pref = byId('mapPref');
    if (!pref) return;
    byId('mapPrefText').textContent = mapApp ? `导航使用${mapNames[mapApp]} ·` : '第一次点「导航」时可以选择地图 ·';
    byId('mapPrefChange').textContent = mapApp ? '更换' : '现在选';
  }

  let mapPending = null;
  function openMapPicker(pending = null) {
    mapPending = pending;
    byId('mapOptions').innerHTML = mapApps.map(app => `<button type="button" data-map="${app}" class="${app === mapApp ? 'is-current' : ''}">
      <span>${html(mapNames[app])}</span>${app === mapApp ? '<small>当前</small>' : ''}</button>`).join('');
    modal(byId('mapPicker'), true, byId('mapOptions').querySelector('.is-current') || byId('mapOptions').querySelector('button'));
  }

  function navigationLink(day, label, context = '') {
    const target = navigationTarget(day, label) || navigationTarget(day, context);
    if (!target) return html(label);
    return `<a class="navlink" ${navAttributes(day, target)}><span>${html(label)}</span><span class="navpin">↗</span></a>`;
  }

  function flightDateKey(label) {
    const parts = /^(?:\d{4}[-/])?(\d{1,2})[-/](\d{1,2})(?:\s|$)/.exec(label);
    return parts ? `${Number(parts[1])}/${Number(parts[2])}` : label.replace(/\s+/g, '');
  }

  function renderFlight(day) {
    const flight = day.flight;
    const card = byId('flightCard');
    const transport = transportModes[flight?.mode] ? flight.mode : 'flight';
    card.classList.toggle('is-hidden', !flight);
    if (!flight) {
      card.replaceChildren();
      return;
    }

    const departureDate = flight.depart.date || flight.date;
    const departureKey = flightDateKey(departureDate || day.date);
    const departLabel = departureKey !== flightDateKey(day.date) ? departureDate : '';
    const arriveLabel = flightDateKey(flight.arrive.date) !== departureKey ? flight.arrive.date : '';
    const showDates = Boolean(departLabel || arriveLabel);
    const filler = ['时间仅作演示', '以实际航班为准', '待确认'];
    const arrivalTime = filler.includes(flight.airportTime) ? '' : flight.airportTime;
    const notes = [...new Set([flight.transport, flight.meta])].filter(value =>
      value && !filler.includes(value) && !(arriveLabel && value === '跨日抵达')
    );
    const badges = [
      arrivalTime ? `<span class="priority">建议 ${html(arrivalTime)} 到${transportModes[transport].place}</span>` : '',
      ...notes.map(note => `<span>${html(note)}</span>`),
    ].filter(Boolean);

    function flightPoint(point, date, className = '') {
      return `<div class="flight-point ${className}">
        ${showDates ? `<div class="flight-date">${html(date)}</div>` : ''}
        <div class="flight-clock">${html(point.time)}</div><div class="flight-code">${html(point.code)}</div>
        <div class="flight-airport">${html(point.airport)}</div></div>`;
    }

    card.innerHTML = `<div class="flight-body"><div class="flight-leg">${flightPoint(flight.depart, departLabel)}
      <div class="flight-mid${showDates ? ' has-date' : ''}"><div class="flight-track">
        <span class="flight-line" aria-hidden="true"></span>
        <span class="flight-plane" aria-hidden="true">${transportIcon(transport)}</span></div>${flight.duration ? `<b>${html(flight.duration)}</b>` : ''}
      </div>${flightPoint(flight.arrive, arriveLabel, 'arr')}</div></div>
      ${badges.length ? `<div class="flight-meta"><div class="flight-notes">${badges.join('')}</div></div>` : ''}`;
  }

  function lodgingTiming(day) {
    const { checkIn, checkOut } = day.lodging;
    const summary = [];
    if (checkIn && (!checkIn.dateId || checkIn.dateId >= day.id)) {
      const upcomingDate = checkIn.dateId > day.id ? checkIn.date.split(' ')[0] : '';
      const when = [upcomingDate, checkIn.time].filter(Boolean).join(' ') || '今天';
      summary.push(when + '入住');
    }
    if (checkOut && (!checkOut.dateId || checkOut.dateId >= day.id)) {
      if (!checkOut.dateId || checkOut.dateId === day.id) {
        summary.push((checkOut.time || '今天') + '退房');
      } else if (Date.parse(checkOut.dateId) - Date.parse(day.id) === 86400000) {
        const hour = /^(\d{1,2}):/.exec(checkOut.time)?.[1];
        const nextDay = hour && Number(hour) < 12 ? '明早' : '明天';
        summary.push(nextDay + (checkOut.time ? ' ' + checkOut.time : '') + '退房');
      } else {
        summary.push('连住至 ' + checkOut.date.split(' ')[0]);
      }
    }
    return summary.join(' · ');
  }

  function renderLodging(day) {
    const lodging = day.lodging;
    const target = lodging.destination || (lodging.legacy ? navigationTarget(day, lodging.name) : '');
    const status = { booked: '已预订', pending: '待确认' }[lodging.status];
    const timing = lodgingTiming(day);
    byId('stay').innerHTML = `<div class="stay-top">
      <div class="stay-label"><span class="stay-icon" aria-hidden="true">${lineIcon('hotel')}</span>住宿</div>
      ${status ? `<span class="stay-status" data-status="${lodging.status}">${status}</span>` : ''}</div>
      <div class="stay-main"><div class="stay-details"><h3 id="stayName">${html(lodging.name)}</h3>
      ${lodging.address ? `<p>${html(lodging.address)}</p>` : ''}</div>
      ${target ? `<a class="stay-nav" ${navAttributes(day, target)} aria-label="导航至 ${html(lodging.name)}"><span>导航 <b aria-hidden="true">↗</b></span></a>` : ''}</div>
      ${timing ? `<p class="stay-timing">${html(timing)}</p>` : ''}`;
  }

  // —— Itinerary editing (online only: the local file has no server) ——
  // Each day starts as built. Days changed on the web come from /api/itinerary, which anyone can read, and are kept
  // on this device too, so the page still shows them offline. Writing needs the trip passphrase.
  const itineraryEditable = data.mode === 'online';
  const itineraryKey = 'travel-guide-itinerary-v1:' + data.trip.id;
  const unlockedKey = 'travel-guide-unlocked-v1:' + data.trip.id;
  let webItinerary = itineraryEditable ? cachedItinerary() : {};
  // 排序 (chosen from an item's sheet): every item gets a drag handle until 完成.
  let itinerarySorting = false;
  // In 排序: the day, its item IDs in the order shown and the revision they were read at. `dragging` while a row moves.
  let ordering = null;
  let dragging = false;
  function cachedItinerary() {
    try {
      const saved = JSON.parse(readStore(itineraryKey) || '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  }
  function builtItems(day) {
    return day.items.map(([time, title, note, place], index) => ({ id: 'd' + index, v: 1, time, title, ...(note ? { note } : {}), ...(place || place === false ? { place } : {}) }));
  }
  function dayItems(day) {
    return Array.isArray(webItinerary[day.id]?.items) ? webItinerary[day.id].items : builtItems(day);
  }
  function storeItineraryDay(dayId, day) {
    const conflict = webItinerary[dayId]?.conflict;
    webItinerary = { ...webItinerary, [dayId]: { revision: day.revision, items: day.items, ...(conflict ? { conflict } : {}) } };
    writeStore(itineraryKey, JSON.stringify(webItinerary));
  }
  async function refreshItinerary() {
    if (!itineraryEditable || itinerarySheetOpen() || dragging || itinBusy) return;
    try {
      const result = await api('/api/itinerary');
      if (itinerarySheetOpen() || dragging || itinBusy) return;
      webItinerary = result.days && typeof result.days === 'object' ? result.days : {};
      writeStore(itineraryKey, JSON.stringify(webItinerary));
      renderItinerary();
    } catch { /* offline or not set up: keep what this device has */ }
  }
  // Whether this device has entered the passphrase (the session cookie itself is HttpOnly). A 401 clears it.
  const isUnlocked = () => readStore(unlockedKey) === '1';
  function setUnlocked(value) {
    try {
      if (value) localStorage.setItem(unlockedKey, '1');
      else localStorage.removeItem(unlockedKey);
    } catch { /* private mode: ask again next time */ }
  }

  // The day's order is the list itself, shown in parts of the day: 凌晨 (00–06), 上午 (06–12), 下午 (12–18), 晚间 (18–24).
  // A clock time (15:30, 14:00–16:00, 11:00 前, counted by its first time) belongs by the hour and shows as a chip; a
  // time that only names a part (上午, 傍晚) puts the item in that part and shows no chip; anything else (抵达后, empty)
  // stays in the part of the item before it.
  const partNames = ['凌晨', '上午', '下午', '晚间'];
  const partWords = { 凌晨: 0, 清晨: 1, 早上: 1, 早晨: 1, 上午: 1, 中午: 2, 下午: 2, 午后: 2, 傍晚: 3, 晚上: 3, 晚间: 3, 夜间: 3, 深夜: 3 };
  const partOnly = text => Object.hasOwn(partWords, (text || '').trim());
  function timeKey(text) {
    const clock = /(\d{1,2})[:：](\d{2})/.exec(text || '');
    return clock && Number(clock[1]) < 24 && Number(clock[2]) < 60 ? Number(clock[1]) * 60 + Number(clock[2]) : null;
  }
  function timePart(text) {
    const key = timeKey(text);
    if (key !== null) return key < 360 ? 0 : key < 720 ? 1 : key < 1080 ? 2 : 3;
    return partOnly(text) ? partWords[text.trim()] : null;
  }
  function dayPartsOf(items) {
    let current = null;
    return items.map(item => (current = timePart(item.time) ?? current));
  }
  // Where a new or re-timed item goes. With a clock time: in its part, after the last item there whose time is not
  // later, or before the first one that is later. With only a part: last in that part. A part with nothing in it yet
  // starts after the parts before it. In a day without parts only clock times place an item. Otherwise (no time, or
  // 午饭后) the item goes last, to be moved with 排序. Only this item moves; hand-made order elsewhere stays.
  function autoPlace(items, time) {
    const part = timePart(time), key = timeKey(time);
    if (part === null) return undefined;
    const parts = dayPartsOf(items), keys = items.map(item => timeKey(item.time));
    const where = test => parts.map((other, at) => [other, at]).filter(([other]) => test(other)).map(([, at]) => at);
    const timedBefore = indexes => {
      const timed = indexes.filter(at => keys[at] !== null);
      const before = timed.filter(at => keys[at] <= key).at(-1);
      return before !== undefined ? before : timed.length ? timed[0] - 1 : undefined;
    };
    let index;
    if (parts.every(other => other === null)) {
      if (key === null) return undefined;
      index = timedBefore(items.map((_, at) => at));
      if (index === undefined) return undefined;
    } else {
      const inPart = where(other => other === part);
      if (!inPart.length) index = where(other => (other ?? -1) < part).at(-1) ?? -1;
      else index = (key === null ? undefined : timedBefore(inPart)) ?? inPart.at(-1);
    }
    return { after: index >= 0 ? items[index].id : null, prev: items[index], next: items[index + 1], part };
  }
  // Where 导航 searches for an item: its own place, else the day's keywords; false means no 导航 button.
  function itemTarget(day, item) {
    if (item.place === false) return '';
    return item.place || navigationTarget(day, item.title) || '';
  }
  const timeChip = item => item.time && !partOnly(item.time) ? `<span class="time-chip">${html(item.time)}</span>` : '';
  // The place in an item name, for the map search: 「A 餐厅吃午饭」→ A 餐厅,「去外滩看夜景」→ 外滩,「Lunch at Joe's」→ Joe's.
  // Drops a leading 去 / 前往 / 参观…, a trailing meal or activity and anything in brackets; keeps the whole name when
  // nothing is left, so a name that is already a place (Solvang 小镇) is searched as it is.
  function placeName(title) {
    const name = title.replace(/[（(][^）)]*[）)]/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/^(?:(?:lunch|dinner|breakfast|brunch|coffee|drinks)\s+(?:at|@)\s+|(?:visit|go to)\s+)/i, '')
      .replace(/^(?:先去|再去|去|前往|到|在|逛逛|逛|参观|游览|打卡|探访)\s*/, '')
      .replace(/\s*(?:(?:吃|享用|品尝|来顿)?(?:早饭|早餐|午饭|午餐|晚饭|晚餐|下午茶|宵夜|夜宵)|吃饭|喝咖啡|喝茶|(?:看|赏)(?:日落|日出|夜景|海景|风景|表演|演出|展览|烟花)|逛街|购物|散步|拍照|打卡|休息|观光|游览|参观|闲逛|泡温泉|徒步)$/, '')
      .replace(/\s*(?:吃|喝|看|逛|买)$/, '').trim();
    return name.length >= 2 ? name : title;
  }
  // 「排在下午，「A」之后、「B」之前」; callers put the reason in front (按时间 / 按时段).
  function placeHint(place) {
    const name = item => `「${item.title}」`;
    const part = place.part === null || place.part === undefined ? '' : partNames[place.part] + '，';
    if (!place.prev && !place.next) return '';
    if (!place.prev) return `排在${part}${name(place.next)}之前，是当天第一条`;
    if (!place.next) return `排在${part}${name(place.prev)}之后，是当天最后一条`;
    return `排在${part}${name(place.prev)}之后、${name(place.next)}之前`;
  }
  const gripIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';

  // Online, tapping an item opens its sheet (修改 · 新增行程 · 排序 · 删除). 排序: each item is a card with a drag handle,
  // and can also be dragged into another part of the day.
  function renderTimeline(day) {
    const items = dayItems(day);
    const sorting = itineraryEditable && itinerarySorting;
    if (!sorting) ordering = null;
    else if (!dragging) ordering = { dayId: day.id, ids: items.map(item => item.id), revision: webItinerary[day.id]?.revision ?? 0 };
    const list = sorting ? ordering.ids.map(id => items.find(item => item.id === id)).filter(Boolean) : items;
    const tappable = itineraryEditable && !sorting;
    const timeline = byId('timeline');
    timeline.classList.toggle('is-ordering', sorting);
    const row = item => {
      const target = sorting ? '' : itemTarget(day, item);
      const nav = target ? `<a class="navlink event-nav" ${navAttributes(day, target)} aria-label="导航至 ${html(item.title)}"><span class="navpin">↗</span></a>` : '';
      const handle = sorting ? `<button class="event-handle" type="button" aria-label="移动 ${html(item.title)}：按住拖动，或用上下方向键">${gripIcon}</button>` : '';
      return `<div class="event${tappable ? ' is-tappable' : ''}" data-item="${html(item.id)}"${tappable ? ` role="button" tabindex="0" aria-label="查看 ${html(item.title)}"` : ''}>
      <div class="activity"><span class="event-title">${html(item.title)}</span>${nav}${handle}</div>
      ${timeChip(item) || item.note ? `<div class="note">${timeChip(item)}${html(item.note || '')}</div>` : ''}</div>`;
    };
    const head = part => `<div class="part-head" data-part="${part}">${partNames[part]}</div>`;
    const parts = dayPartsOf(list);
    if (sorting && parts.some(part => part !== null)) {
      // Every part a row can move into has its heading (凌晨 only when used), with its rows under it.
      const shown = [0, 1, 2, 3].filter(part => part > 0 || parts.includes(0));
      timeline.innerHTML = list.filter((_, at) => parts[at] === null).map(row).join('')
        + shown.map(part => head(part) + list.filter((_, at) => parts[at] === part).map(row).join('')).join('');
      ordering.ids = [...timeline.querySelectorAll('.event')].map(element => element.dataset.item);
    } else {
      timeline.innerHTML = list.map((item, at) => (parts[at] !== null && parts[at] !== parts[at - 1] ? head(parts[at]) : '') + row(item)).join('');
    }
    // A day with nothing yet has no item to start from, so it alone shows ＋ 新增行程.
    byId('itineraryActions').hidden = !(itineraryEditable && !sorting && !items.length);
    byId('itineraryOrderBar').hidden = !sorting;
    byId('itineraryConflict').hidden = !(itineraryEditable && isUnlocked() && webItinerary[day.id]?.conflict);
  }

  function renderItinerary() {
    renderMapPref();
    const day = activeDay();
    document.documentElement.style.setProperty('--day-accent', day.accent);
    strip.querySelectorAll('.dbtn').forEach((button, index) => {
      button.classList.toggle('active', index === activeIndex);
      button.setAttribute('aria-current', index === activeIndex ? 'date' : 'false');
    });
    byId('dayLabel').textContent = day.label;
    byId('dateTitle').textContent = day.date;
    byId('city').textContent = day.city;
    renderFlight(day);

    renderLodging(day);
    const photo = byId('dayPhoto');
    photo.hidden = !day.photo;
    photo.innerHTML = day.photo ? `<img src="${html(day.photo.src)}" alt="${html(day.photo.alt)}" decoding="async">${day.photo.caption ? `<figcaption>${html(day.photo.caption)}</figcaption>` : ''}` : '';

    const stops = day.route.length ? day.route : dayItems(day).map(item => item.title)
      .map(label => label.replace(/^→\s*/, '').replace(/（.*?）/g, '').trim())
      .filter(label => label && !/酒店|午饭|午餐|晚餐|休息|自由活动|入住|退房/.test(label)).slice(0, 7);
    byId('route').innerHTML = stops.map(stop => `<span class="stop">${html(stop)}</span>`).join('<span class="arrow">→</span>');
    renderTimeline(day);
    const notesCard = byId('dayNotes');
    notesCard.hidden = day.notes.length === 0;
    notesCard.parentElement.classList.toggle('no-notes', notesCard.hidden);
    // 官方订票 floats on the right of the tip's first line, where 导航 sits on a timeline item; the text below keeps the full width.
    byId('dayNotesList').innerHTML = day.notes.map(([label, detail, icon, booking]) => `<li${booking ? ' class="has-booking"' : ''}>
      <span class="day-note-icon" aria-hidden="true">${lineIcon(icon)}</span>
      <div class="day-note-copy">${booking ? `<a class="note-booking" href="${html(booking)}" target="_blank" rel="noopener noreferrer"><span>官方订票 <b aria-hidden="true">↗</b></span></a>` : ''}${label ? `<strong>${html(label)}</strong>` : ''}<div>${html(detail)}</div></div></li>`).join('');
  }

  function personalLedger() {
    try {
      const all = JSON.parse(readStore(personalKey) || '{}');
      const mine = all && typeof all === 'object' ? all[me] : null;
      return mine && typeof mine === 'object' ? mine : {};
    } catch {
      return {};
    }
  }

  function writePersonal(next) {
    let all = {};
    try { all = JSON.parse(readStore(personalKey) || '{}') || {}; } catch { all = {}; }
    if (!writeStore(personalKey, JSON.stringify({ ...all, [me]: next }))) throw new Error('这台设备无法保存个人账目。');
  }

  // Rows shown for a day: the shared ledger plus, on multi-person trips, my personal rows from this device.
  function visibleRows(day) {
    const shared = ledger[day.id]?.rows || [];
    if (!multi || !me) return shared;
    const personal = (personalLedger()[day.id] || []).map(row => ({ ...row, personal: true }));
    return [...shared, ...personal];
  }

  // Bills and exports name the payer; the row chip says 我 for my own shared rows so 全员/个人 reads as the
  // split, not as two different people.
  function ownerLabel(row) {
    if (!multi) return '';
    if (row.personal) return '个人';
    if (!splitOn) return members.includes(row.by) ? `${row.by} 记` : '';
    return members.includes(row.by) ? `全员 · ${row.by} 付` : '全员 · 未指定';
  }
  function ownerChip(row) {
    if (row.personal) return '个人';
    if (!splitOn) return members.includes(row.by) ? (row.by === me ? '我记' : `${row.by} 记`) : '';
    if (!members.includes(row.by)) return '全员 · 未指定';
    return row.by === me ? '全员 · 我付' : `全员 · ${row.by} 付`;
  }

  function groupedRows() {
    return days.flatMap(day => visibleRows(day).map(row => ({ ...row, day, ...(multi ? { owner: ownerLabel(row) } : {}) })));
  }

  // Equal split of all shared rows, then the fewest transfers that settle it. Cents left over go to the first members.
  function settlement(rows) {
    const shared = rows.filter(row => !row.personal);
    const total = sum(shared);
    const base = Math.floor(total / members.length);
    const people = members.map((name, index) => {
      const share = base + (index < total - base * members.length ? 1 : 0);
      const paid = sum(shared.filter(row => row.by === name));
      return { name, share, paid, net: paid - share };
    });
    const unassigned = shared.filter(row => !members.includes(row.by));
    const debtors = people.filter(p => p.net < 0).map(p => ({ name: p.name, left: -p.net })).sort((a, b) => b.left - a.left);
    const creditors = people.filter(p => p.net > 0).map(p => ({ name: p.name, left: p.net })).sort((a, b) => b.left - a.left);
    const transfers = [];
    for (const debtor of debtors) {
      for (const creditor of creditors) {
        if (!debtor.left) break;
        const amount = Math.min(debtor.left, creditor.left);
        if (!amount) continue;
        transfers.push({ from: debtor.name, to: creditor.name, cents: amount });
        debtor.left -= amount;
        creditor.left -= amount;
      }
    }
    return { total, count: shared.length, people, transfers, unassigned: unassigned.length };
  }

  function renderTotals() {
    byId('expenseDayTotal').textContent = money(sum(visibleRows(activeDay())));
  }

  function billSection(group) {
    const lines = group.rows.map(row => `<div class="bill-line"><div class="bill-line-main">
      <div class="bill-line-name">${html(row.name)}</div><div class="bill-line-meta">${html(group.meta(row))}</div></div>
      <div class="bill-line-cost">${html(money(row.cents))}</div></div>`).join('');
    return `<section class="bill-section"><div class="bill-section-title"><span>${html(group.title)}${group.subtitle ? ' · ' + html(group.subtitle) : ''}</span>
      <strong>${html(money(sum(group.rows)))}</strong></div>${lines}</section>`;
  }

  // Who a row belongs to, as a bill line notes it. Under 全员账单 / 个人账单 the part already says whose it is,
  // so a shared line only names the payer and a personal line needs nothing.
  function payerNote(row) {
    if (!multi || row.personal) return '';
    if (!splitOn) return members.includes(row.by) ? ` · ${row.by} 记` : '';
    return ' · ' + (members.includes(row.by) ? `${row.by} 付` : '未指定');
  }
  // Part one of the bill, the line items: on a multi-person trip 全员账单 then 个人账单, otherwise one list. Both parts
  // are grouped the same way, so one 按日期 / 按分类 switch sorts the whole bill.
  function billParts(rows) {
    const parts = multi
      ? [{ title: '全员账单', rows: rows.filter(row => !row.personal) }, { title: '个人账单', rows: rows.filter(row => row.personal) }]
      : [{ title: '', rows }];
    const note = row => payerNote(row) + (isForeign(row) ? ' · ' + moneyIn(row.currency, row.original) : '');
    return parts.filter(part => part.rows.length).map(part => ({ ...part, groups: (billMode === 'day'
      ? days.map(day => ({ title: day.date, subtitle: day.city, rows: part.rows.filter(row => row.day.id === day.id),
          meta: row => `${row.day.label} · ${row.category}${note(row)}` }))
      : billCategories(part.rows).map(category => ({ title: category, subtitle: '', rows: part.rows.filter(row => row.category === category),
          meta: row => `${row.day.date} · ${row.day.label} · ${row.day.city}${note(row)}` })))
      .filter(group => group.rows.length) }));
  }
  // Presets first, then this device's custom categories, then any other name a row still carries (a deleted custom
  // category), so sorting by category never drops a row.
  function billCategories(rows) {
    return [...new Set([...categories, ...customCategories().map(item => item.name), ...rows.map(row => row.category)])];
  }
  // The totals at the top. A multi-person trip shows the shared total and my personal total apart: added together
  // they are nobody's real spending, and each member would see a different sum.
  function billTotals(rows) {
    if (!multi) return [{ label: '全程总金额', cents: sum(rows) }];
    const totals = [{ label: '全员账单', cents: sum(rows.filter(row => !row.personal)) }];
    if (me) totals.push({ label: '个人账单', cents: sum(rows.filter(row => row.personal)) });
    return totals;
  }
  // Part two, folded until someone opens it: the AA settlement, or on one shared book how much each person logged
  // into 全员账单 (personal rows are nobody else's business and stay out of it).
  function billSettle(rows) {
    const shared = rows.filter(row => !row.personal);
    if (!multi || !shared.length) return null;
    if (splitOn) return { title: `全员结算 · ${members.length} 人均摊`, ...settlementLines(rows) };
    return { title: '各人记账合计 · 不分摊', lines: loggerLines(shared), transfers: [] };
  }

  function renderBill() {
    const rows = groupedRows();
    const totals = billTotals(rows);
    const totalsEl = byId('billTotals');
    totalsEl.classList.toggle('is-split', totals.length > 1);
    totalsEl.innerHTML = totals.map(total => `<div class="bill-total-line"><span>${html(total.label)}</span><strong>${html(money(total.cents))}</strong></div>`).join('');
    byId('billByDayBtn').classList.toggle('active', billMode === 'day');
    byId('billByCategoryBtn').classList.toggle('active', billMode === 'category');
    byId('billRate').hidden = !dualCurrency;
    byId('billRate').textContent = rateNote();
    byId('billContent').innerHTML = billParts(rows).map(part => `<div class="bill-part">${part.title
      ? `<div class="bill-part-title"><span>${html(part.title)}</span><strong>${html(money(sum(part.rows)))}</strong></div>` : ''}
      ${part.groups.map(billSection).join('')}</div>`).join('') || '<div class="bill-empty">当前还没有费用记录</div>';
    byId('billSettle').innerHTML = settleHtml(billSettle(rows));
  }

  function settlementLines(rows) {
    const result = settlement(rows);
    const lines = result.people.map(p => ({
      name: p.name + (p.name === me ? '（我）' : ''),
      meta: `垫付 ${money(p.paid)} · 应摊 ${money(p.share)}`,
      cost: p.net === 0 ? '已结清' : (p.net > 0 ? '应收 ' : '应付 ') + money(Math.abs(p.net)),
      tone: p.net > 0 ? 'is-plus' : p.net < 0 ? 'is-minus' : '',
    }));
    const transfers = result.transfers.map(t => ({ name: `${t.from} → ${t.to}`, meta: '', cost: money(t.cents), tone: '' }));
    const self = me ? result.people.find(p => p.name === me) : null;
    const personal = sum(rows.filter(row => row.personal));
    const mine = self ? { name: `应摊 ${money(self.share)} + 个人 ${money(personal)}`, meta: '', cost: money(self.share + personal), tone: '' } : null;
    return { result, lines, transfers, mine };
  }

  // One shared book without splitting: just how much each person logged.
  function loggerLines(rows) {
    const lines = members.map(name => ({ name: name + (name === me ? '（我）' : ''), meta: '', cost: money(sum(rows.filter(row => row.by === name))), tone: '' }));
    const unknown = sum(rows.filter(row => !members.includes(row.by)));
    return unknown ? [...lines, { name: '未指定', meta: '', cost: money(unknown), tone: '' }] : lines;
  }

  function settleHtml(settle) {
    if (!settle) return '';
    const line = item => `<div class="bill-line"><div class="bill-line-main"><div class="bill-line-name">${html(item.name)}</div>
      ${item.meta ? `<div class="bill-line-meta">${html(item.meta)}</div>` : ''}</div><div class="bill-line-cost ${item.tone}">${html(item.cost)}</div></div>`;
    const subtitle = text => `<div class="bill-section-title bill-settle-sub"><span>${html(text)}</span></div>`;
    const body = settle.lines.map(line).join('')
      + (settle.transfers.length ? subtitle('转账建议') + settle.transfers.map(line).join('') : '')
      + (settle.result?.unassigned ? `<p class="bill-settle-note">有 ${settle.result.unassigned} 笔全员账目没有记账人，结算还不准确，可在编辑里补记或重新记一笔。</p>` : '')
      + (settle.mine ? subtitle('我的花费') + line(settle.mine) : '');
    return `<section class="bill-settle${settleOpen ? ' is-open' : ''}"><button class="bill-settle-toggle" type="button" aria-expanded="${settleOpen}">
      <span>${html(settle.title)}</span><span class="bill-settle-more">${settleOpen ? '收起' : '展开'}</span></button>
      <div class="bill-settle-body"${settleOpen ? '' : ' hidden'}>${body}</div></section>`;
  }
  // Kept across re-renders (the online bill refreshes every few seconds) so an open settlement stays open.
  function toggleSettle(section) {
    settleOpen = !section.classList.contains('is-open');
    section.classList.toggle('is-open', settleOpen);
    section.querySelector('.bill-settle-toggle').setAttribute('aria-expanded', String(settleOpen));
    section.querySelector('.bill-settle-more').textContent = settleOpen ? '收起' : '展开';
    section.querySelector('.bill-settle-body').hidden = !settleOpen;
  }

  function showBill(open, scroll = true) {
    expensesView.classList.toggle('bill-open', open);
    bill.classList.toggle('is-hidden', !open);
    strip.classList.toggle('is-hidden', open || mode === 'packing');
    if (open) renderBill();
    if (!open) closeExportMenu();
    // Replay the print-out each time the bill opens.
    bill.classList.remove('is-printing');
    if (open) { void bill.offsetWidth; bill.classList.add('is-printing'); }
    // Land with the printer slot just under the pinned tabs.
    if (open && scroll) {
      const top = bill.getBoundingClientRect().top + window.scrollY - (dayNav?.offsetHeight || 0) - 8;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }

  // ---- Bill export: PNG long image drawn on a canvas, or an .xlsx built in the browser. ----
  const exportMenu = byId('billExportMenu');
  const exportButton = byId('billExportBtn');
  function closeExportMenu() {
    if (!exportMenu) return;
    exportMenu.hidden = true;
    exportButton.setAttribute('aria-expanded', 'false');
  }
  function billFileName(ext) {
    const name = (data.trip.title || '旅行').replace(/[\\/:*?"<>|]+/g, ' ').trim();
    return `${name}-账单.${ext}`;
  }
  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  // The long image follows the page: totals, part one by the current sort, then part two in full even if folded.
  function billGroups() {
    const rows = groupedRows();
    const blocks = [];
    for (const part of billParts(rows)) {
      if (part.title) blocks.push({ part: part.title, cents: sum(part.rows) });
      for (const group of part.groups) {
        blocks.push({ title: group.title + (group.subtitle ? ' · ' + group.subtitle : ''), totalText: money(sum(group.rows)), rows: group.rows, meta: group.meta });
      }
    }
    const settle = billSettle(rows);
    if (settle) {
      const asRows = items => items.map(item => ({ name: item.name, metaText: item.meta, costText: item.cost }));
      const meta = row => row.metaText;
      blocks.push({ title: settle.title, totalText: money(settle.result ? settle.result.total : sum(rows)), rows: asRows(settle.lines), meta });
      if (settle.transfers.length) blocks.push({ title: '转账建议', totalText: '', rows: asRows(settle.transfers), meta });
      if (settle.mine) blocks.push({ title: `我的花费 · ${settle.mine.name}`, totalText: settle.mine.cost, rows: [], meta });
    }
    return { totals: billTotals(rows), blocks };
  }

  async function billPng() {
    await document.fonts?.ready;
    const { totals, blocks } = billGroups();
    const css = getComputedStyle(document.documentElement);
    const color = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const ink = color('--ink', '#2e2926'), muted = color('--muted', '#8a8580');
    const paper = color('--paper', '#fff'), bg = color('--bg', '#f4f1ec'), line = color('--receipt-line', '#dcdcd9');
    const body = getComputedStyle(document.body).fontFamily;
    const heading = css.getPropertyValue('--font-heading').trim() || body;
    const W = 420, pad = 26, inner = W - pad * 2 - 24, scale = 3;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = (size, weight = 400, family = body) => { ctx.font = `${weight} ${size}px ${family}`; };
    const wrap = (text, width) => {
      const out = []; let lineText = '';
      for (const ch of String(text)) {
        if (ctx.measureText(lineText + ch).width > width && lineText) { out.push(lineText); lineText = ch; } else lineText += ch;
      }
      return out.concat(lineText ? [lineText] : []);
    };
    // Lay out once to measure the height, then draw.
    const ops = [];
    let y = 0;
    const text = (value, x, size, opts = {}) => ops.push({ type: 'text', value, x, y: y + size, size, ...opts });
    const dash = () => { ops.push({ type: 'dash', y }); };
    const badge = document.querySelector('.bill-top h2')?.textContent.trim() || data.trip.title || '';
    const footer = [...document.querySelectorAll('.bill-footer')].at(-1)?.innerText.split('\n').map(t => t.trim()).filter(Boolean) || [];
    if (dualCurrency) footer.push(`1 ${localCurrency} = ${tripRate} ${settleCurrency}${data.trip.rateDate ? `（${data.trip.rateDate} 参考）` : '（参考汇率）'}`);
    y += 34;
    font(22, 500, heading);
    for (const part of wrap(badge, inner)) { text(part, W / 2, 22, { weight: 500, family: heading, align: 'center' }); y += 30; }
    text('完整账单', W / 2, 12, { color: muted, align: 'center' }); y += 30;
    dash(); y += 20;
    const big = totals.length > 1 ? 24 : 30;
    for (const total of totals) {
      text(total.label, pad + 12, 12, { color: muted, weight: 600, y: y + big - 6 });
      text(money(total.cents), W - pad - 12, big, { weight: 600, align: 'right', y: y + big - 4 });
      y += big + 10;
    }
    dash(); y += 4;
    if (!blocks.length) { y += 22; text('当前还没有费用记录', W / 2, 13, { color: muted, align: 'center' }); y += 30; }
    for (const group of blocks) {
      if (group.part) {
        y += 20;
        text(group.part, pad + 12, 15, { weight: 800 });
        text(money(group.cents), W - pad - 12, 15, { weight: 800, align: 'right' });
        y += 18;
        continue;
      }
      y += 16;
      text(group.title, pad + 12, 13, { weight: 700 });
      if (group.totalText) text(group.totalText, W - pad - 12, 13, { weight: 700, align: 'right' });
      y += 30;
      for (const row of group.rows) {
        font(13);
        const cost = row.costText ?? money(row.cents);
        const costWidth = ctx.measureText(cost).width;
        const names = wrap(row.name, inner - costWidth - 14);
        text(cost, W - pad - 12, 13, { align: 'right' });
        for (const part of names) { text(part, pad + 12, 13); y += 19; }
        font(11);
        for (const part of wrap(group.meta(row), inner)) { text(part, pad + 12, 11, { color: muted }); y += 16; }
        y += 14;
      }
      dash();
    }
    y += 16;
    for (const part of footer) { text(part, W / 2, 11, { color: muted, align: 'center' }); y += 18; }
    y += 22;
    const H = Math.ceil(y + 40);
    canvas.width = W * scale; canvas.height = H * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Printer slot first, then the paper over its lower lip, starting at the slit.
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(pad - 14, 4, W - pad * 2 + 28, 20, 10) : ctx.rect(pad - 14, 4, W - pad * 2 + 28, 20); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(pad, 12, W - pad * 2, 4);
    const top = 16, bottom = H - 20, left = pad - 2, right = W - pad + 2;
    ctx.save();
    ctx.shadowColor = 'rgba(46,41,38,.12)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(right, top); ctx.lineTo(right, bottom);
    for (let x = right, up = true; x > left; x -= 9, up = !up) ctx.lineTo(Math.max(left, x - 9), up ? bottom - 9 : bottom);
    ctx.lineTo(left, top); ctx.closePath(); ctx.fillStyle = paper; ctx.fill();
    ctx.restore();
    const lip = ctx.createLinearGradient(0, top, 0, top + 10);
    lip.addColorStop(0, 'rgba(0,0,0,.14)'); lip.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lip; ctx.fillRect(left, top, right - left, 10);
    ctx.textBaseline = 'alphabetic';
    for (const op of ops) {
      if (op.type === 'dash') {
        ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(pad + 12, op.y + 14 + .5); ctx.lineTo(W - pad - 12, op.y + 14 + .5); ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      font(op.size, op.weight || 400, op.family || body);
      ctx.fillStyle = op.color || ink;
      ctx.textAlign = op.align || 'left';
      ctx.fillText(op.value, op.x, op.y + 14);
    }
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (const b of bytes) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  // Minimal uncompressed zip, enough for an .xlsx package.
  function zip(files) {
    const encoder = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    for (const [name, content] of Object.entries(files)) {
      const nameBytes = encoder.encode(name), body = encoder.encode(content), crc = crc32(body);
      const header = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, body.length, 4], [22, body.length, 4], [26, nameBytes.length, 2], [28, 0, 2]]
        .forEach(([at, value, size]) => size === 4 ? header.setUint32(at, value, true) : header.setUint16(at, value, true));
      const entry = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, body.length, 4], [24, body.length, 4], [28, nameBytes.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]
        .forEach(([at, value, size]) => size === 4 ? entry.setUint32(at, value, true) : entry.setUint16(at, value, true));
      chunks.push(header, nameBytes, body);
      central.push(entry, nameBytes);
      offset += 30 + nameBytes.length + body.length;
    }
    const size = central.reduce((total, part) => total + part.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [8, central.length / 2, 2], [10, central.length / 2, 2], [12, size, 4], [16, offset, 4]]
      .forEach(([at, value, bytes]) => bytes === 4 ? end.setUint32(at, value, true) : end.setUint16(at, value, true));
    return new Blob([...chunks, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function billXlsx() {
    const rows = groupedRows();
    const xml = value => String(value).replace(/[<>&"]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[ch]);
    const col = index => String.fromCharCode(65 + index);
    const cell = (value, r, c, style = 0) => typeof value === 'number'
      ? `<c r="${col(c)}${r}" s="${style || 2}"><v>${value}</v></c>`
      : `<c r="${col(c)}${r}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t>${xml(value)}</t></is></c>`;
    // Multi-person trips add who the row belongs to before the amount.
    const owned = rows.some(row => row.owner);
    // Rows paid in another currency add the original currency and amount before the settled amount.
    const foreign = rows.some(row => row.currency && Number.isFinite(row.original));
    const original = row => row.currency && Number.isFinite(row.original) ? [row.currency, row.original / 100] : ['', ''];
    const table = [['日期', '第几天', '城市', '分类', '项目', ...(owned ? ['归属'] : []), ...(foreign ? ['原币种', '原金额'] : []), `金额（${data.trip.currency}）`]]
      .concat(rows.map(row => [row.day.date, row.day.label, row.day.city || '', row.category, row.name, ...(owned ? [row.owner || ''] : []), ...(foreign ? original(row) : []), row.cents / 100]))
      .concat([['合计', '', '', '', '', ...(owned ? [''] : []), ...(foreign ? ['', ''] : []), sum(rows) / 100]]);
    const sheetRows = table.map((values, i) => {
      const style = i === 0 || i === table.length - 1 ? 1 : 0;
      return `<row r="${i + 1}">${values.map((value, c) => cell(value, i + 1, c, style && typeof value === 'number' ? 3 : style)).join('')}</row>`;
    }).join('');
    const ns = 'http://schemas.openxmlformats.org';
    return zip({
      '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="账单" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${ns}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${ns}/spreadsheetml/2006/main"><cols><col min="1" max="1" width="16" customWidth="1"/><col min="2" max="4" width="10" customWidth="1"/><col min="5" max="5" width="32" customWidth="1"/><col min="6" max="9" width="14" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData></worksheet>`,
    });
  }
  async function exportBill(kind) {
    closeExportMenu();
    try {
      if (kind === 'xlsx') {
        downloadBlob(billXlsx(), billFileName('xlsx'));
        toast('已导出 Excel 表格');
        return;
      }
      const blob = await billPng();
      if (!blob) throw new Error('png');
      const preview = byId('billPreview');
      const url = URL.createObjectURL(blob);
      const old = byId('billPreviewImg').src;
      if (old.startsWith('blob:')) URL.revokeObjectURL(old);
      byId('billPreviewImg').src = url;
      const save = byId('billPreviewSave');
      save.href = url;
      save.download = billFileName('png');
      preview.classList.remove('is-hidden');
      byId('billPreviewClose').focus();
    } catch {
      toast('导出没有成功，请再试一次');
    }
  }

  function renderExpenses() {
    const day = activeDay();
    const rows = visibleRows(day);
    byId('expenseMe').hidden = !(multi && me);
    byId('expenseMeName').textContent = me;
    byId('expenseDayLabel').textContent = day.label;
    byId('expenseDateTitle').textContent = day.date;
    byId('expenseCity').textContent = day.city;
    if (openedCategory && rowsEl.contains(openedCategory.trigger)) closeCategoryMenu();
    addButton.disabled = busy;

    if (!rows.length) {
      rowsEl.innerHTML = '<div class="expense-empty">当天还没有费用记录</div>';
    } else {
      // Tap a row to edit it in the 记一笔 sheet; swipe it left to reveal delete.
      rowsEl.innerHTML = rows.map(row => `<div class="expense-row${row.id === swipedId ? ' is-open' : ''}" data-id="${html(row.id)}"${row.personal ? ' data-personal="1"' : ''}>
        <div class="expense-row-main" role="button" tabindex="0" aria-label="编辑 ${html(row.name)}"><div class="expense-name-wrap"><div class="expense-name">${html(row.name)}</div>
        ${row.name === row.category ? '' : `<span class="expense-category" data-category="${html(row.category)}">${html(row.category)}</span>`}${multi
          ? `<span class="expense-owner${row.personal ? ' is-personal' : ''}">${html(ownerChip(row))}</span>` : ''}</div>
        <div class="expense-cost">${isForeign(row) ? `${html(moneyIn(row.currency, row.original))}<small>≈ ${html(money(row.cents))}</small>` : html(money(row.cents))}</div></div>
        <button class="expense-row-delete" type="button" aria-label="删除 ${html(row.name)}"${row.id === swipedId ? '' : ' tabindex="-1"'}>${lineIcon('trash')}</button></div>`).join('');
    }
    renderTotals();
    if (!bill.classList.contains('is-hidden')) renderBill();
  }

  function parseAmount(text) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) && cents <= 999999999 ? cents : null;
  }

  // Kept as the guard every tab and day switch calls; there is no unsaved table edit any more.
  function abandonDraft() {
    return !busy;
  }

  function keepExpenseFieldVisible() {
    const field = document.activeElement;
    const fields = field?.closest(':is(#expenseModalBackdrop,#itineraryBackdrop) .expense-form-fields');
    if (!fields || fields.scrollHeight <= fields.clientHeight) return;
    const bounds = fields.getBoundingClientRect();
    const input = field.getBoundingClientRect();
    if (input.top < bounds.top + 4) fields.scrollTop += input.top - bounds.top - 4;
    else if (input.bottom > bounds.bottom - 4) fields.scrollTop += input.bottom - bounds.bottom + 4;
  }

  // iOS can shrink and pan the visual viewport when an input opens the keyboard.
  function liftSheets() {
    const viewport = window.visualViewport;
    const height = viewport?.height ?? window.innerHeight;
    const top = viewport?.offsetTop ?? 0;
    const covered = Math.max(0, window.innerHeight - height - top);
    const style = document.documentElement.style;
    style.setProperty('--kb', covered + 'px');
    style.setProperty('--sheet-viewport-top', top + 'px');
    style.setProperty('--sheet-viewport-height', height + 'px');
    document.documentElement.classList.toggle('expense-sheet-compact', height <= 390);
    requestAnimationFrame(keepExpenseFieldVisible);
  }
  window.addEventListener('resize', liftSheets);
  window.visualViewport?.addEventListener('resize', liftSheets);
  window.visualViewport?.addEventListener('scroll', liftSheets);
  document.addEventListener('focusin', event => {
    if (event.target.closest(':is(#expenseModalBackdrop,#itineraryBackdrop) .expense-form-fields')) requestAnimationFrame(keepExpenseFieldVisible);
  });

  function modal(element, open, focusTarget) {
    closeCategoryMenu();
    element.classList.toggle('is-hidden', !open);
    if (element.classList.contains('sheet')) liftSheets();
    if (open) enhanceCategoryPickers(element);
    if (open) focusTarget?.focus({ preventScroll: element.id === 'expenseModalBackdrop' });
  }

  function showStatus(message) {
    status.hidden = !message;
    status.textContent = message;
    if (data.mode === 'online') renderStorage(message ? 'offline' : 'cloud');
  }

  function updateModeTabs(tabs, selected) {
    tabs.dataset.active = selected;
    for (const button of tabs.querySelectorAll('.mode-tab')) {
      const active = button.dataset.mode === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  function setMode(next) {
    switchKeepingNav(() => applyMode(next));
  }

  function applyMode(next) {
    mode = next;
    updateModeTabs(modeTabs, next);
    itineraryView.classList.toggle('is-hidden', next !== 'trip');
    if (next !== 'trip' && itinerarySorting) {
      itinerarySorting = false;
      renderItinerary();
    }
    expensesView.classList.toggle('is-hidden', next !== 'expenses');
    packingView.classList.toggle('is-hidden', next !== 'packing');
    showBill(false);
    if (next === 'expenses') renderExpenses();
  }

  function localLedger() {
    try {
      return JSON.parse(localStorage.getItem(localKey) || '{}');
    } catch {
      return {};
    }
  }

  function writeLocal(next) {
    localStorage.setItem(localKey, JSON.stringify(next));
    ledger = next;
  }

  async function api(path, method = 'GET', payload) {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      headers: payload ? { 'Content-Type': 'application/json' } : {},
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(result.error || '暂时无法连接，请稍后再试');
      error.status = response.status;
      if (result.day) error.day = result.day;
      throw error;
    }
    return result;
  }

  async function refresh() {
    if (busy || refreshing || mode !== 'expenses') return;
    refreshing = true;
    const epoch = ledgerEpoch;
    try {
      const next = data.mode === 'local' ? localLedger() : (await api('/api/expenses')).ledger;
      if (epoch !== ledgerEpoch || busy || mode !== 'expenses') return;
      ledger = next;
      showStatus('');
      renderExpenses();
    } catch (error) {
      if (epoch !== ledgerEpoch || mode !== 'expenses') return;
      if (error.status === 401) {
        ledger = {};
        setMode('trip');
        setUnlocked(false);
        openLock('expenses');
      } else {
        showStatus('暂时无法读取共享账单，联网后会重试。');
      }
    } finally {
      refreshing = false;
    }
  }

  async function openExpenses() {
    if (opening || busy) return;
    if (mode === 'expenses') {
      await refresh();
      return;
    }
    opening = true;
    try {
      ledger = data.mode === 'local' ? localLedger() : (await api('/api/expenses')).ledger;
      showStatus('');
      if (multi && !me) askWho(true);
      else setMode('expenses');
    } catch (error) {
      if (error.status === 401) {
        setUnlocked(false);
        openLock('expenses');
      } else {
        toast(error.message);
      }
    } finally {
      opening = false;
    }
  }

  function makeId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
  }

  function mountPacking(view, storageKey) {
    const groups = { essentials: '必备事项', suggested: '其他' };
    const defaults = Object.keys(groups).flatMap(group => data.trip.packing[group].map(name => ({
      id: 'default:' + group + ':' + name, group, name,
    })));
    const emptyState = () => ({ checked: [], removed: [], added: [], renamed: {} });
    const drafts = new Map();
    let canStore = Boolean(storageKey);

    function loadState() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (!saved || typeof saved !== 'object') return emptyState();
        const ids = value => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];
        const renamed = Object.fromEntries(Object.entries(saved.renamed ?? {}).filter(([id, name]) =>
          (id.startsWith('default:') || id.startsWith('added:')) &&
          typeof name === 'string' && name.trim() && name.length <= 60
        ));
        return {
          checked: ids(saved.checked),
          removed: ids(saved.removed),
          added: Array.isArray(saved.added) ? saved.added.filter(item => item &&
            typeof item.id === 'string' && item.id.startsWith('added:') &&
            Object.hasOwn(groups, item.group) && typeof item.name === 'string' &&
            item.name.trim() && item.name.length <= 60) : [],
          renamed,
        };
      } catch {
        return null;
      }
    }

    let state = (canStore && loadState()) || emptyState();
    view.innerHTML = `<p class="packing-status" role="status" hidden></p>
      <div class="packing-grid">${Object.entries(groups).map(([group, title]) => `
        <section class="card packing-group" data-packing-group="${group}" aria-label="${title}">
          <div class="packing-head"><h2>${title}</h2><div class="packing-head-actions">
            <button class="packing-edit" type="button" aria-label="编辑${title}">编辑</button>
            <button class="packing-cancel" type="button" hidden>取消</button>
            <button class="packing-save" type="button" hidden>保存</button>
          </div></div>
          <p class="packing-edit-error" role="alert" hidden></p>
          <ul class="packing-items"></ul>
          <details class="packing-add">
            <summary>＋ 新增事项</summary>
            <form class="packing-form">
              <input name="item" maxlength="60" required aria-label="${title}名称" placeholder="例如：换汇、订餐厅">
              <button type="submit">添加</button>
            </form>
          </details>
        </section>`).join('')}</div>`;
    const sections = [...view.querySelectorAll('[data-packing-group]')];
    const status = view.querySelector('.packing-status');

    function entries(saved) {
      return [...defaults.filter(item => !saved.removed.includes(item.id)), ...saved.added]
        .map(item => ({ ...item, name: saved.renamed[item.id] ?? item.name }));
    }

    function render() {
      const items = entries(state);
      for (const section of sections) {
        const group = section.dataset.packingGroup;
        const draft = drafts.get(group);
        const entriesInGroup = items.filter(item => item.group === group);
        for (const selector of ['.packing-edit', '.packing-add']) {
          section.querySelector(selector).hidden = Boolean(draft);
        }
        section.querySelector('.packing-cancel').hidden = !draft;
        section.querySelector('.packing-save').hidden = !draft;
        // Not done yet comes first; each part keeps the list's own order. Editing shows the same order.
        const listed = draft ? [...draft.items].map(([id, name]) => ({ id, name })) : entriesInGroup;
        const rows = [...listed.filter(item => !state.checked.includes(item.id)), ...listed.filter(item => state.checked.includes(item.id))];
        section.querySelector('.packing-items').innerHTML = rows.length ? rows.map(item => `
          <li class="packing-item" data-packing-item="${html(item.id)}">${draft ? `
            <input class="packing-rename" type="text" maxlength="60" aria-label="事项名称" value="${html(item.name)}">
            <button class="packing-delete" type="button" aria-label="删除 ${html(item.name)}">${lineIcon('trash')}</button>` : `
            <label><input class="packing-check" type="checkbox" ${state.checked.includes(item.id) ? 'checked' : ''}>
              <span class="packing-check-mark" aria-hidden="true"></span><span class="packing-name">${html(item.name)}</span></label>`}
          </li>`).join('') : '<li class="packing-empty">暂无事项</li>';
      }
    }

    function update(change) {
      const latest = (canStore && loadState()) || state;
      if (change(latest) === false) return false;
      state = latest;
      if (canStore) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(state));
        } catch {
          canStore = false;
          status.textContent = '当前浏览器无法保存清单，修改仅在本次打开期间保留。';
          status.hidden = false;
        }
      }
      render();
      return true;
    }

    function editError(section, message = '') {
      const notice = section.querySelector('.packing-edit-error');
      notice.textContent = message;
      notice.hidden = !message;
    }

    function saveGroup(section) {
      const group = section.dataset.packingGroup;
      const draft = drafts.get(group);
      if (!draft) return;
      const removed = new Set([...draft.original.keys()].filter(id => !draft.items.has(id)));
      const renamed = new Map([...draft.items].map(([id, name]) => [id, name.trim()])
        .filter(([id, name]) => name !== draft.original.get(id)));
      if ([...renamed.values()].includes('')) {
        editError(section, '请填写事项名称');
        [...section.querySelectorAll('.packing-rename')].find(input => !input.value.trim())?.focus();
        return;
      }
      const saved = update(next => {
        const items = entries(next).filter(item => item.group === group && !removed.has(item.id));
        const names = items.map(item => renamed.get(item.id) ?? item.name);
        if (new Set(names).size !== names.length) return false;

        next.checked = next.checked.filter(id => !removed.has(id));
        next.added = next.added.filter(item => !removed.has(item.id));
        for (const id of removed) {
          if (id.startsWith('default:') && !next.removed.includes(id)) next.removed.push(id);
          delete next.renamed[id];
        }
        for (const item of items) {
          if (renamed.has(item.id)) next.renamed[item.id] = renamed.get(item.id);
        }
        drafts.delete(group);
      });
      if (!saved) {
        editError(section, '这一类已有同名事项，请换个名称');
        return;
      }
      editError(section);
      section.querySelector('.packing-edit').focus({ preventScroll: true });
    }

    // A ticked item moves below the open ones: rows slide from where they were, so the jump is easy to follow.
    function rowPositions() {
      return new Map([...view.querySelectorAll('[data-packing-item]')].map(row => [row.dataset.packingItem, row.getBoundingClientRect().top]));
    }
    function slideRows(before) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const row of view.querySelectorAll('[data-packing-item]')) {
        const from = before.get(row.dataset.packingItem);
        const shift = from === undefined ? 0 : from - row.getBoundingClientRect().top;
        if (shift && row.animate) row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }

    view.addEventListener('change', event => {
      const checkbox = event.target;
      if (!checkbox.matches('.packing-check')) return;
      const id = checkbox.closest('[data-packing-item]').dataset.packingItem;
      const restoreFocus = document.activeElement === checkbox;
      const before = rowPositions();
      update(next => {
        next.checked = next.checked.filter(value => value !== id);
        if (checkbox.checked) next.checked.push(id);
      });
      slideRows(before);
      if (restoreFocus) {
        const row = [...view.querySelectorAll('[data-packing-item]')].find(item => item.dataset.packingItem === id);
        row?.querySelector('input')?.focus({ preventScroll: true });
      }
    });

    view.addEventListener('click', event => {
      const button = event.target.closest('button');
      const section = button?.closest('[data-packing-group]');
      if (!section) return;
      const group = section.dataset.packingGroup;
      if (button.matches('.packing-edit')) {
        state = (canStore && loadState()) || state;
        const original = new Map(entries(state).filter(item => item.group === group).map(item => [item.id, item.name]));
        drafts.set(group, { original, items: new Map(original) });
        editError(section);
        render();
        section.querySelector('.packing-save').focus({ preventScroll: true });
      } else if (button.matches('.packing-cancel')) {
        drafts.delete(group);
        editError(section);
        render();
        section.querySelector('.packing-edit').focus({ preventScroll: true });
      } else if (button.matches('.packing-save')) {
        saveGroup(section);
      } else if (button.matches('.packing-delete')) {
        const id = button.closest('[data-packing-item]').dataset.packingItem;
        drafts.get(group).items.delete(id);
        editError(section);
        render();
        section.querySelector('.packing-save').focus({ preventScroll: true });
      }
    });

    view.addEventListener('input', event => {
      const input = event.target;
      if (input.name === 'item') input.setCustomValidity('');
      if (!input.matches('.packing-rename')) return;
      const section = input.closest('[data-packing-group]');
      const row = input.closest('[data-packing-item]');
      drafts.get(section.dataset.packingGroup).items.set(row.dataset.packingItem, input.value);
      row.querySelector('.packing-delete').setAttribute('aria-label', '删除 ' + input.value);
      editError(section);
    });
    view.addEventListener('keydown', event => {
      if (event.isComposing || !event.target.matches('.packing-rename') || event.key !== 'Enter') return;
      event.preventDefault();
      saveGroup(event.target.closest('[data-packing-group]'));
    });
    view.addEventListener('submit', event => {
      event.preventDefault();
      const form = event.target;
      const input = form.elements.namedItem('item');
      const name = input.value.trim();
      const group = form.closest('[data-packing-group]').dataset.packingGroup;
      if (!name) {
        input.setCustomValidity('请输入事项名称');
        input.reportValidity();
        return;
      }
      const added = update(next => {
        if (entries(next).some(item => item.group === group && item.name === name)) return false;
        next.added.push({ id: 'added:' + makeId(), group, name });
      });
      if (added) {
        form.reset();
      } else {
        input.setCustomValidity('这一类已经有这个事项');
        input.reportValidity();
      }
    });

    if (storageKey) window.addEventListener('storage', event => {
      if (canStore && (event.key === storageKey || event.key === null)) {
        state = loadState() || state;
        render();
      }
    });
    render();
  }

  function rowPayload(row) {
    const payload = { id: row.id, name: row.name.trim(), category: row.category, cents: row.cents };
    if (!categories.includes(row.category)) payload.icon = customIconFor(row.category, row.icon);
    if (row.by && !row.personal) payload.by = row.by;
    if (isForeign(row)) Object.assign(payload, { currency: row.currency, original: row.original, rate: row.rate });
    return payload;
  }

  days.forEach((day, index) => {
    const button = document.createElement('button');
    button.className = 'dbtn';
    button.type = 'button';
    button.innerHTML = `<strong>${html(day.date)}</strong><span>${html(day.label)}</span>`;
    button.addEventListener('click', () => {
      if (index === activeIndex || !abandonDraft()) return;
      switchKeepingNav(() => {
        activeIndex = index;
        renderItinerary();
        if (mode === 'expenses') renderExpenses();
      });
      button.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    strip.append(button);
  });

  byId('tripModeTab').addEventListener('click', () => {
    if (!opening && abandonDraft()) setMode('trip');
  });
  byId('expenseModeTab')?.addEventListener('click', openExpenses);
  byId('packingModeTab').addEventListener('click', () => {
    if (!opening && abandonDraft()) setMode('packing');
  });
  byId('expenseLockCancel').addEventListener('click', () => {
    if (opening) return;
    passphrase.value = '';
    lockThen = null;
    modal(lockDialog, false);
  });
  // One passphrase dialog for both jobs. From 旅行费用 it also asks 你是谁 on a multi-person trip and opens the
  // ledger; from the itinerary it only unlocks, then goes back to what the person was doing (`then`).
  let lockPurpose = 'expenses';
  let lockThen = null;
  function openLock(purpose, then = null) {
    lockPurpose = purpose;
    lockThen = then;
    byId('expenseLockError').textContent = '';
    if (purpose === 'itinerary') byId('expenseLockWho').hidden = true;
    else prepareLockWho();
    byId('expenseLockText').textContent = ledgerOn ? '输入旅行口令后可以记账和修改行程。' : '输入旅行口令后可以修改行程。';
    byId('expenseLockSubmit').textContent = purpose === 'itinerary' ? '解锁' : '打开账单';
    modal(lockDialog, true, passphrase);
  }
  byId('expenseLockForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (opening) return;
    const button = event.currentTarget.querySelector('[type="submit"]');
    const forLedger = lockPurpose === 'expenses';
    button.disabled = true;
    opening = true;
    const errorEl = byId('expenseLockError');
    errorEl.textContent = '';
    const chosen = multi && forLedger ? event.currentTarget.querySelector('#expenseLockWho input:checked')?.value : '';
    if (multi && forLedger && !chosen) {
      errorEl.textContent = '请选择你是谁';
      button.disabled = false;
      opening = false;
      return;
    }
    try {
      await api('/api/unlock', 'POST', { passphrase: passphrase.value });
      setUnlocked(true);
      if (forLedger) {
        ledger = (await api('/api/expenses')).ledger;
        if (multi) setMe(chosen);
      }
      modal(lockDialog, false);
      if (forLedger) {
        showStatus('');
        setMode('expenses');
      } else {
        const then = lockThen;
        lockThen = null;
        renderItinerary();
        then?.();
      }
    } catch (error) {
      errorEl.textContent = error.message;
    } finally {
      passphrase.value = '';
      button.disabled = false;
      opening = false;
    }
  });

  // —— The itinerary sheet: an item's details with 修改 · 新增行程 · 排序 · 删除, then the form for 修改 or 新增行程 ——
  const itinBackdrop = byId('itineraryBackdrop');
  const itinSheet = itinBackdrop.querySelector('.itin-sheet');
  const itinFields = { title: byId('itinWhat'), time: byId('itinWhen'), note: byId('itinMemo') };
  const itinNav = () => itinSheet.querySelector('input[name="itinNav"]:checked')?.value || 'search';
  const itinDelete = byId('itinActDelete');
  let itinEditing = null;
  let itinBusy = false;
  function itinerarySheetOpen() {
    return !itinBackdrop.classList.contains('is-hidden');
  }
  function itineraryDay() {
    return days.find(day => day.id === itinEditing?.dayId) || activeDay();
  }
  // Writing needs the trip passphrase: asked once on this device, then the chosen action goes on.
  function withPassphrase(then) {
    if (isUnlocked()) then();
    else openLock('itinerary', then);
  }
  // Viewing needs nothing; the actions ask for the passphrase when chosen.
  function showItineraryDetail(item) {
    const day = activeDay();
    itinEditing = { dayId: day.id, id: item.id, v: item.v, original: item, isNew: false, detail: true };
    itinSheet.classList.add('is-detail');
    itinSheet.classList.remove('is-editing');
    byId('itineraryTitle').textContent = '行程详情';
    byId('itineraryDate').textContent = day.date + ' · ' + day.city;
    const target = itemTarget(day, item);
    byId('itineraryView').innerHTML = `<div class="v-head"><div class="v-title">${html(item.title)}</div>${target ? `<a class="navlink event-nav" ${navAttributes(day, target)} aria-label="导航至 ${html(item.title)}"><span class="navpin">↗</span></a>` : ''}</div>
      ${timeChip(item) || item.note ? `<div class="v-note">${timeChip(item)}${html(item.note || '')}</div>` : ''}`;
    itinDelete.classList.remove('is-confirming');
    byId('itinActDeleteText').textContent = '删除';
    // Focus the sheet itself, so no action button looks chosen when it opens.
    modal(itinBackdrop, true, itinSheet);
  }
  // `item` is an existing item (修改), or null for a new one; `anchor` is the item 新增行程 was chosen on. The ID of a
  // new item is fixed when the form opens, so a retry after a failed save cannot add it twice. `focus` is the field
  // to start in, e.g. 时间 after 改时间.
  function openItinerary(item, focus = null, anchor = null) {
    const day = activeDay();
    itinEditing = { dayId: day.id, id: item?.id || makeId(), v: item?.v || 0, original: item, isNew: !item, anchor };
    showItineraryCard(focus);
  }
  function showItineraryCard(focus = null) {
    const day = itineraryDay();
    const item = itinEditing.original;
    itinSheet.classList.remove('is-detail');
    itinSheet.classList.toggle('is-editing', Boolean(item));
    byId('itineraryTitle').textContent = '新增行程';
    byId('itineraryDate').textContent = day.date + ' · ' + day.city;
    itinFields.title.value = item?.title || '';
    itinFields.time.value = item?.time || '';
    itinFields.note.value = item?.note || '';
    // New items search their name; an existing one keeps what its 导航 button does now.
    const nav = !item || itemTarget(day, item) ? 'search' : 'none';
    itinSheet.querySelector(`input[name="itinNav"][value="${nav}"]`).checked = true;
    const firstShow = !itinerarySheetOpen();
    modal(itinBackdrop, true, focus || (item ? null : itinFields.title));
    if (item && !focus) itinSheet.querySelector('.expense-modal-back')?.focus({ preventScroll: true });
    else if (!firstShow && !focus && !item) itinFields.title.focus({ preventScroll: true });
  }
  function closeItinerary() {
    if (itinBusy) return;
    modal(itinBackdrop, false);
    itinEditing = null;
  }
  // Where a new item goes. Without a clock time it goes right below the item 新增行程 was chosen on (a part word
  // only moves it when that part differs); with one, by its time. A day's first item, or one without any place, last.
  function newPlace(others, time, anchor) {
    const auto = autoPlace(others, time);
    const index = anchor ? others.findIndex(other => other.id === anchor.id) : -1;
    if (index < 0 || timeKey(time) !== null) return auto;
    const part = timePart(time);
    if (part !== null && auto && part !== dayPartsOf(others)[index]) return auto;
    return { after: anchor.id, prev: others[index], next: others[index + 1], below: true };
  }
  // What 导航 will search: the item's own place while its name is unchanged, else the day's keywords, else the place
  // taken out of the name.
  function navSearchTarget() {
    const day = itineraryDay(), original = itinEditing.original, title = itinFields.title.value.trim();
    if (original && title === original.title && typeof original.place === 'string' && original.place) return original.place;
    return navigationTarget(day, title) || placeName(title);
  }
  // A failed save keeps the card and what was typed. 401: ask for the passphrase on top, then the person saves
  // again. 409: the day changed elsewhere; show it and save again on purpose to overwrite.
  async function sendItinerary(method, path, body, done) {
    if (itinBusy) return;
    itinBusy = true;
    byId('itinerarySave').disabled = true;
    itinDelete.disabled = true;
    try {
      const result = await api(path, method, body);
      setUnlocked(true);
      storeItineraryDay(body.dayId, result.day);
      itinBusy = false;
      done(result);
    } catch (error) {
      if (error.status === 401) {
        setUnlocked(false);
        openLock('itinerary');
      } else if (error.status === 409 && error.day) {
        storeItineraryDay(body.dayId, error.day);
        renderItinerary();
        const latest = error.day.items.find(item => item.id === itinEditing?.id);
        if (latest && itinEditing) {
          itinEditing.v = latest.v;
          itinEditing.original = latest;
        }
        toast(error.message + (latest ? '你填的内容还在，确认后再保存一次。' : ''));
      } else {
        toast(error.status ? error.message : '网络不通，没有保存。你填的内容还在，联网后再点保存。');
      }
    } finally {
      itinBusy = false;
      byId('itinerarySave').disabled = false;
      itinDelete.disabled = false;
    }
  }
  byId('itineraryForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!itinEditing || itinBusy) return;
    const item = Object.fromEntries(Object.entries(itinFields).map(([key, input]) => [key, input.value.trim()]));
    if (!item.title) {
      toast('请填写事项');
      itinFields.title.focus();
      return;
    }
    item.place = itinNav() === 'none' ? false : navSearchTarget();
    const dayId = itinEditing.dayId;
    const others = dayItems(itineraryDay()).filter(other => other.id !== itinEditing.id);
    const place = itinEditing.isNew ? newPlace(others, item.time, itinEditing.anchor) : autoPlace(others, item.time);
    let body;
    if (itinEditing.isNew) {
      body = { dayId, item: { id: itinEditing.id, ...item }, after: place ? place.after : others.at(-1)?.id ?? null };
    } else {
      body = { dayId, id: itinEditing.id, v: itinEditing.v, item };
      if (place && item.time !== itinEditing.original.time) body.after = place.after;
    }
    // Where it went, said once the save is done: below the item it was added from, by its time, or last.
    const moved = itinEditing.isNew || (place && item.time !== itinEditing.original.time);
    const reason = timeKey(item.time) !== null ? '已按时间' : '已按时段';
    const message = itinEditing.isNew && !place && others.length ? '已加到当天最后，可以用「排序」移动'
      : place?.below ? `已加在「${place.prev.title}」下面` : moved && place ? reason + placeHint(place) : '已保存';
    sendItinerary(itinEditing.isNew ? 'POST' : 'PUT', '/api/itinerary', body, () => {
      closeItinerary();
      renderItinerary();
      toast(message);
    });
  });
  for (const input of Object.values(itinFields)) {
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      const order = Object.values(itinFields);
      const next = order[order.indexOf(input) + 1];
      if (next) next.focus();
      else byId('itineraryForm').requestSubmit();
    });
  }
  byId('itinActEdit').addEventListener('click', () => {
    const item = itinEditing?.original;
    if (item && !itinBusy) withPassphrase(() => openItinerary(item));
  });
  byId('itinActAdd').addEventListener('click', () => {
    const item = itinEditing?.original;
    if (item && !itinBusy) withPassphrase(() => openItinerary(null, null, item));
  });
  byId('itinActSort').addEventListener('click', () => {
    if (!itinEditing || itinBusy) return;
    withPassphrase(() => {
      closeItinerary();
      setItinerarySorting(true);
    });
  });
  // 删除 asks once more: the first tap turns it into 确认删除.
  itinDelete.addEventListener('click', () => {
    if (!itinEditing?.detail || itinBusy) return;
    if (!itinDelete.classList.contains('is-confirming')) {
      withPassphrase(() => {
        itinDelete.classList.add('is-confirming');
        byId('itinActDeleteText').textContent = '确认删除';
      });
      return;
    }
    sendItinerary('PUT', '/api/itinerary', { dayId: itinEditing.dayId, id: itinEditing.id, v: itinEditing.v, delete: true }, () => {
      closeItinerary();
      renderItinerary();
      toast('已删除');
    });
  });
  byId('itineraryClose').addEventListener('click', closeItinerary);
  // ‹ in 修改 goes back to the item's details without saving.
  byId('itineraryBack').addEventListener('click', () => {
    const item = itinEditing?.original;
    if (itinBusy) return;
    const latest = item && dayItems(itineraryDay()).find(other => other.id === item.id);
    if (latest) showItineraryDetail(latest);
    else closeItinerary();
  });
  function setItinerarySorting(on) {
    itinerarySorting = on;
    renderItinerary();
    if (on) byId('timeline').querySelector('.event-handle')?.focus({ preventScroll: true });
  }
  byId('itineraryOrderDone').addEventListener('click', () => setItinerarySorting(false));
  byId('itineraryAdd').addEventListener('click', () => {
    if (!dragging) withPassphrase(() => openItinerary(null));
  });
  const timelineEl = byId('timeline');
  timelineEl.addEventListener('click', event => {
    const row = event.target.closest('.event.is-tappable');
    if (!row || event.target.closest('a, button')) return;
    const item = dayItems(activeDay()).find(other => other.id === row.dataset.item);
    if (item) showItineraryDetail(item);
  });
  timelineEl.addEventListener('keydown', event => {
    const row = event.target.closest?.('.event.is-tappable');
    if (row && event.target === row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      row.click();
    }
  });

  // —— 排序: drag a row by its handle (or move it with the arrow keys); each drop saves the day's order ——
  // A row without a clock time takes the part it was moved under, saved as that word (上午, 下午…).
  function orderTimes(day) {
    const items = dayItems(day), times = {};
    const first = timelineEl.querySelector('.part-head');
    let part = null, current = null;
    for (const element of timelineEl.children) {
      if (element.classList.contains('part-head')) {
        part = Number(element.dataset.part);
        continue;
      }
      const item = items.find(other => other.id === element.dataset.item);
      if (!item) continue;
      const text = (item.time || '').trim(), own = timePart(text);
      if (part === null) {
        // Above the first heading: a row that names a part joins the first one; rows without one stay as they are.
        if (first && own !== null && timeKey(text) === null && own !== Number(first.dataset.part)) times[item.id] = partNames[first.dataset.part];
        continue;
      }
      if (timeKey(text) !== null || (text && own === null)) {
        current = own ?? current;
        continue;
      }
      if (own !== part && !(own === null && current === part)) times[item.id] = partNames[part];
      current = part;
    }
    return times;
  }
  // Saves the order (and parts) after a drop: 'same' when nothing moved, true when saved, false when it failed (the
  // day is then shown as saved before).
  async function saveOrder() {
    const day = days.find(item => item.id === ordering.dayId);
    const times = orderTimes(day);
    const moved = JSON.stringify(ordering.ids) !== JSON.stringify(dayItems(day).map(item => item.id));
    if (!moved && !Object.keys(times).length) return 'same';
    itinBusy = true;
    try {
      const body = { dayId: ordering.dayId, revision: ordering.revision, order: ordering.ids, ...(Object.keys(times).length ? { times } : {}) };
      const result = await api('/api/itinerary/order', 'PUT', body);
      setUnlocked(true);
      storeItineraryDay(ordering.dayId, result.day);
      return true;
    } catch (error) {
      if (error.status === 401) {
        setUnlocked(false);
        openLock('itinerary');
      } else if (error.status === 409 && error.day) {
        storeItineraryDay(ordering.dayId, error.day);
        toast(error.message);
      } else {
        toast(error.status ? error.message : '网络不通，顺序没有保存。联网后再拖一次。');
      }
      return false;
    } finally {
      itinBusy = false;
    }
  }
  async function dropped(row, home) {
    syncOrder();
    checkDrop(row, home);
    const saved = await saveOrder();
    renderItinerary();
    if (saved === true) toast('顺序已保存');
  }
  // 改时间 from a row sent back: open the row with 时间 ready; saving re-places it.
  function retime(id) {
    if (!ordering || itinBusy) return;
    const item = dayItems(days.find(day => day.id === ordering.dayId)).find(other => other.id === id);
    if (item) openItinerary(item, itinFields.time);
  }
  // A row with a clock time stays where its time puts it. Dropped in another part or past an earlier or later timed
  // row, it goes back there, and the toast offers 改时间.
  function rowItem(element) {
    return ordering && dayItems(days.find(day => day.id === ordering.dayId)).find(item => item.id === element?.dataset.item);
  }
  function rowPart(element) {
    for (let at = element.previousElementSibling; at; at = at.previousElementSibling) {
      if (at.classList.contains('part-head')) return Number(at.dataset.part);
    }
    return null;
  }
  function timedNeighbour(element, step) {
    for (let at = element[step]; at; at = at[step]) {
      const key = at.classList.contains('event') ? timeKey(rowItem(at)?.time) : null;
      if (key !== null) return key;
    }
    return null;
  }
  function fitsTime(row, key, part) {
    const headed = Boolean(timelineEl.querySelector('.part-head'));
    const before = timedNeighbour(row, 'previousElementSibling'), after = timedNeighbour(row, 'nextElementSibling');
    return (!headed || rowPart(row) === part) && (before === null || before <= key) && (after === null || after >= key);
  }
  // `home` is the row before it when the move started (null: it was first).
  function checkDrop(row, home) {
    const item = rowItem(row), key = timeKey(item?.time);
    if (key === null) return;
    const part = timePart(item.time), headed = Boolean(timelineEl.querySelector('.part-head'));
    if (fitsTime(row, key, part)) return;
    // Back where it was when that fits; otherwise among the rows of its part, after the last timed one not later,
    // else before the first later one, else last in the part.
    if (home === null) timelineEl.prepend(row);
    else if (home?.isConnected) home.after(row);
    if (home !== undefined && fitsTime(row, key, part)) {
      syncOrder();
      toast(`这一条是 ${item.time}，已放回原位`, { label: '改时间', run: () => retime(item.id) });
      return;
    }
    const others = [...timelineEl.children].filter(element => element !== row);
    let current = null;
    const inPart = others.filter(element => {
      if (element.classList.contains('part-head')) current = Number(element.dataset.part);
      return !headed || current === part;
    });
    const timed = inPart.filter(element => element.classList.contains('event') && timeKey(rowItem(element)?.time) !== null);
    const earlier = timed.filter(element => timeKey(rowItem(element).time) <= key).at(-1);
    const spot = earlier || (timed.length ? others[others.indexOf(timed[0]) - 1] : inPart.at(-1));
    if (spot) spot.after(row);
    else timelineEl.prepend(row);
    syncOrder();
    toast(`这一条是 ${item.time}，已按时间放回`, { label: '改时间', run: () => retime(item.id) });
  }
  function syncOrder() {
    if (ordering) ordering.ids = [...timelineEl.querySelectorAll('.event')].map(row => row.dataset.item);
  }
  timelineEl.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.event-handle');
    if (!handle || !ordering || itinBusy) return;
    event.preventDefault();
    const row = handle.closest('.event');
    try { handle.setPointerCapture(event.pointerId); } catch { /* window listeners below still follow the pointer */ }
    let origin = event.clientY;
    const home = row.previousElementSibling;
    dragging = true;
    row.classList.add('is-dragging');
    // Listen on the window: the release may land outside the handle. The order is recorded at every swap.
    const move = moved => {
      if (moved.pointerId !== event.pointerId) return;
      const prev = row.previousElementSibling, next = row.nextElementSibling;
      const offset = moved.clientY - origin, top = row.offsetTop;
      if (next && offset > next.offsetHeight / 2) {
        next.after(row);
        origin += row.offsetTop - top;
        syncOrder();
      } else if (prev && offset < -prev.offsetHeight / 2) {
        prev.before(row);
        origin += row.offsetTop - top;
        syncOrder();
      }
      row.style.transform = `translateY(${moved.clientY - origin}px)`;
    };
    const end = ended => {
      if (ended.pointerId !== event.pointerId) return;
      row.classList.remove('is-dragging');
      row.style.transform = '';
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      dragging = false;
      dropped(row, home);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
  timelineEl.addEventListener('keydown', event => {
    const handle = event.target.closest?.('.event-handle');
    if (!handle || !ordering || itinBusy || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const row = handle.closest('.event');
    const home = row.previousElementSibling;
    if (event.key === 'ArrowUp') row.previousElementSibling?.before(row);
    else row.nextElementSibling?.after(row);
    const id = row.dataset.item;
    dropped(row, home).then(() => timelineEl.querySelector(`.event[data-item="${CSS.escape(id)}"] .event-handle`)?.focus());
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && itinerarySheetOpen() && lockDialog.classList.contains('is-hidden')) closeItinerary();
  });

  // First 导航 tap without a chosen map asks which app to use, then opens the place in it.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-nav-target]');
    if (!link || mapApp || data.mode === 'gallery') return;
    event.preventDefault();
    openMapPicker({ day: days.find(day => day.id === link.dataset.navDay), target: link.dataset.navTarget });
  });
  byId('mapPrefChange').addEventListener('click', () => openMapPicker());
  byId('mapPickerCancel').addEventListener('click', () => modal(byId('mapPicker'), false));
  byId('mapPicker').addEventListener('click', event => {
    if (event.target === event.currentTarget) modal(byId('mapPicker'), false);
  });
  byId('mapOptions').addEventListener('click', event => {
    const choice = event.target.closest('[data-map]');
    if (!choice) return;
    mapApp = choice.dataset.map;
    writeStore(mapKey, mapApp);
    modal(byId('mapPicker'), false);
    renderItinerary();
    if (mapPending?.day) window.open(navigationUrl(mapPending.day, mapPending.target), '_blank', 'noopener');
    mapPending = null;
  });

  // "Who am I" on multi-person trips: asked once per device, in the passphrase dialog or on its own.
  function whoChips(container, selected) {
    container.innerHTML = members.map(name => `<label><input type="radio" name="${container.closest('form').id}Who" value="${html(name)}"${name === selected ? ' checked' : ''}><span>${html(name)}</span></label>`).join('');
  }
  function prepareLockWho() {
    const field = byId('expenseLockWho');
    field.hidden = !multi;
    if (multi) whoChips(field.querySelector('.who-seg'), me);
  }
  function setMe(name) {
    me = name;
    writeStore(meKey, name);
  }
  let whoOpensExpenses = false;
  function askWho(opensExpenses = false) {
    whoOpensExpenses = opensExpenses;
    byId('expenseWhoError').textContent = '';
    whoChips(byId('expenseWhoForm').querySelector('.who-seg'), me);
    modal(byId('expenseWho'), true, byId('expenseWhoForm').querySelector('input:checked') || byId('expenseWhoForm').querySelector('input'));
  }
  byId('expenseMeSwitch').addEventListener('click', () => {
    if (!busy && abandonDraft()) askWho(false);
  });
  byId('expenseWhoCancel').addEventListener('click', () => modal(byId('expenseWho'), false));
  byId('expenseWhoForm').addEventListener('submit', event => {
    event.preventDefault();
    const chosen = event.currentTarget.querySelector('input:checked')?.value;
    if (!chosen) {
      byId('expenseWhoError').textContent = '请选择你是谁';
      return;
    }
    setMe(chosen);
    modal(byId('expenseWho'), false);
    if (whoOpensExpenses) setMode('expenses');
    else renderExpenses();
  });

  addButton.addEventListener('click', () => {
    if (busy) return;
    byId('expenseAddForm').reset();
    editing = null;
    addSheet.classList.remove('is-editing');
    byId('expenseAddForm').querySelectorAll('input[name="expenseOwner"]').forEach(input => { input.disabled = false; });
    pendingAdd = null;
    byId('expenseModalDate').textContent = activeDay().date + ' · ' + activeDay().city;
    const ownerField = byId('expenseOwnerField');
    ownerField.hidden = !(multi && me);
    if (multi && me) {
      const owner = readStore(ownerKey) === 'me' ? 'me' : 'shared';
      byId('expenseAddForm').elements.expenseOwner.value = owner;
    }
    renderCustomTiles();
    amountExpr = '';
    const lastCurrency = readStore(currencyKey);
    entryCurrency = dualCurrency ? ([localCurrency, settleCurrency].includes(lastCurrency) ? lastCurrency : localCurrency) : settleCurrency;
    renderAmount();
    // No category is picked in advance: the person chooses one. Focus the first, not a text field, so the system
    // keyboard stays down; the keypad enters the amount.
    modal(addDialog, true, byId('expenseAddForm').querySelector('input[name="expenseNewCategory"]'));
  });

  // ---- 记一笔 keypad: the amount is typed on the sheet's own keys (digits, ".", "+", delete), never the system keyboard. ----
  let amountExpr = '';
  const categoryIcons = { 住宿: 'hotel', 交通: 'bus', 餐饮: 'food', 玩乐: 'ticket', 购物: 'shopping', 其他: 'more' };
  document.querySelectorAll('[data-category-icon]').forEach(el => { el.innerHTML = lineIcon(categoryIcons[el.dataset.categoryIcon] || 'pin'); });
  function amountTotal(expr) {
    const parts = expr.split('+').filter(Boolean);
    let total = 0;
    for (const part of parts) {
      const cents = parseAmount(part.endsWith('.') ? part.slice(0, -1) : part);
      if (cents === null) return null;
      total += cents;
    }
    return total <= 999999999 ? total : null;
  }
  // Currency the amount is typed in; a toggle between the local and settlement currencies when they differ.
  let entryCurrency = settleCurrency;
  function entryRate() {
    return editing?.currency === entryCurrency && editing.rate ? editing.rate : tripRate;
  }
  function settled(cents) {
    return entryCurrency === settleCurrency ? cents : Math.round(cents * entryRate());
  }
  function renderAmount() {
    const cents = amountTotal(amountExpr);
    const currencyButton = byId('expenseCurrency');
    currencyButton.textContent = entryCurrency;
    currencyButton.disabled = !dualCurrency;
    currencyButton.setAttribute('aria-label', dualCurrency ? `币种 ${entryCurrency}，点按切换` : `币种 ${entryCurrency}`);
    byId('expenseAmountDisplay').textContent = moneyIn(entryCurrency, cents ?? 0);
    byId('expenseAmountExpr').textContent = amountExpr.includes('+') ? amountExpr : '';
    byId('expenseAmountSettled').textContent = entryCurrency !== settleCurrency && cents ? '≈ ' + money(settled(cents)) : '';
    byId('expenseNewCost').value = cents === null ? '' : String(cents / 100);
    const shared = splitOn && me && byId('expenseAddForm').elements.expenseOwner.value === 'shared';
    byId('expenseShareEach').textContent = shared && cents ? ' · 每人 ' + money(Math.round(settled(cents) / members.length)) : '';
  }
  byId('expenseCurrency').addEventListener('click', () => {
    if (!dualCurrency || busy) return;
    entryCurrency = entryCurrency === localCurrency ? settleCurrency : localCurrency;
    renderAmount();
  });
  // The row to save for an amount typed in the entry currency.
  function amountFields(cents) {
    if (entryCurrency === settleCurrency) return { cents };
    return { cents: settled(cents), currency: entryCurrency, original: cents, rate: entryRate() };
  }
  function pressKey(key) {
    const current = amountExpr.split('+').pop();
    if (key === 'back') amountExpr = amountExpr.slice(0, -1);
    else if (key === '+') {
      if (current && !current.endsWith('.')) amountExpr += '+';
    } else if (key === '.') {
      if (!current.includes('.')) amountExpr += current ? '.' : '0.';
    } else {
      if (current.includes('.') && current.split('.')[1].length >= 2) return;
      if (current.replace('.', '').length >= 9) return;
      amountExpr = current === '0' ? amountExpr.slice(0, -1) + key : amountExpr + key;
    }
    renderAmount();
  }
  addDialog.querySelector('.keypad').addEventListener('click', event => {
    const key = event.target.closest('[data-key]')?.dataset.key;
    if (key && !busy) pressKey(key);
  });
  byId('expenseOwnerField').addEventListener('change', () => { renderAmount(); syncCustomTiles(); });
  // A physical keyboard works too; inside the item field keys type text and Enter just closes the keyboard.
  addDialog.addEventListener('keydown', event => {
    if (event.isComposing || busy) return;
    if (event.target === byId('expenseItem')) {
      if (event.key === 'Enter') { event.preventDefault(); event.target.blur(); }
      return;
    }
    const key = /^[0-9.+]$/.test(event.key) ? event.key : event.key === 'Backspace' ? 'back' : '';
    if (!key || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    pressKey(key);
  });
  // While the item field has the system keyboard, hide the keypad so the sheet stays short.
  // Its id avoids "name": iOS Safari reads that as a person's name and offers contact autofill above the keyboard.
  const addSheet = addDialog.querySelector('.expense-modal');
  byId('expenseItem').addEventListener('focus', () => addSheet.classList.add('is-typing'));
  byId('expenseItem').addEventListener('blur', () => addSheet.classList.remove('is-typing'));
  byId('expenseCancelBtn').addEventListener('click', () => {
    if (!busy) modal(addDialog, false);
  });
  byId('expenseAddForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (editing) {
      await saveEdit(event.currentTarget);
      return;
    }
    const buttons = [...event.currentTarget.querySelectorAll('[type="submit"]')];
    const more = event.submitter?.value === 'more';
    const category = event.currentTarget.elements.expenseNewCategory.value;
    if (!category) {
      askCategory();
      return;
    }
    if (!categories.includes(category) && !customAllowed()) {
      toast('自定义分类只能记个人开销');
      return;
    }
    // The item name is optional; left empty it takes the category's name.
    const name = byId('expenseItem').value.trim() || category;
    const cents = amountTotal(amountExpr);
    if (!cents) {
      toast('请先输入金额');
      return;
    }
    const dayId = activeDay().id;
    const key = JSON.stringify({ dayId, name, category, cents, entryCurrency });
    if (pendingAdd?.key !== key) pendingAdd = { id: makeId(), key };
    const icon = customIconFor(category);
    const row = { id: pendingAdd.id, name, category, ...(icon ? { icon } : {}), ...amountFields(cents) };
    if (dualCurrency) writeStore(currencyKey, entryCurrency);
    const personal = multi && me && event.currentTarget.elements.expenseOwner.value === 'me';
    if (multi && me) {
      row.by = me;
      writeStore(ownerKey, personal ? 'me' : 'shared');
    }
    buttons.forEach(item => { item.disabled = true; });
    busy = true;
    ledgerEpoch++;
    try {
      if (personal) {
        const { by, ...own } = row;
        const saved = personalLedger();
        writePersonal({ ...saved, [dayId]: [...(saved[dayId] || []).filter(item => item.id !== own.id), own] });
      } else if (data.mode === 'local') {
        const saved = localLedger();
        const day = saved[dayId] || { revision: 0, rows: [] };
        writeLocal({ ...saved, [dayId]: { revision: day.revision + 1, rows: [...day.rows, row] } });
      } else {
        const result = await api('/api/expenses', 'POST', { dayId, row });
        ledger = { ...ledger, [dayId]: result.day };
      }
      pendingAdd = null;
      if (more) {
        // Keep the sheet open with the same owner; the next entry picks its own category.
        event.currentTarget.querySelectorAll('input[name="expenseNewCategory"]').forEach(input => { input.checked = false; });
        byId('expenseItem').value = '';
        amountExpr = '';
        renderAmount();
        toast('已记录，接着记下一笔');
      } else {
        modal(addDialog, false);
        toast('已记录费用');
      }
    } catch (error) {
      toast(data.mode === 'local' ? '这台设备无法保存费用。' : error.message);
    } finally {
      busy = false;
      buttons.forEach(item => { item.disabled = false; });
      renderExpenses();
      if (!pendingAdd) void refresh();
    }
  });

  // ---- Rows: tap to edit in the 记一笔 sheet, swipe left to reveal delete; deleting offers 撤销 for a few seconds. ----
  // Shared rows are written to the shared ledger (revision-checked), personal rows to this device.
  async function writeSharedDay(dayId, change) {
    if (data.mode === 'local') {
      const saved = localLedger();
      const day = saved[dayId] || { revision: 0, rows: [] };
      writeLocal({ ...saved, [dayId]: { revision: day.revision + 1, rows: change(day.rows).map(rowPayload) } });
      return;
    }
    const day = ledger[dayId] || { revision: 0, rows: [] };
    try {
      const result = await api('/api/expenses', 'PUT', { dayId, revision: day.revision, rows: change(day.rows).map(rowPayload) });
      ledger = { ...ledger, [dayId]: result.day };
    } catch (error) {
      if (error.status !== 409) throw error;
      ledger = (await api('/api/expenses')).ledger;
      throw new Error('账单刚被同行人改过，已刷新，请再试一次。');
    }
  }
  function writePersonalDay(dayId, change) {
    const saved = personalLedger();
    writePersonal({ ...saved, [dayId]: change(saved[dayId] || []).map(({ by, personal, ...row }) => row) });
  }
  async function runLedgerChange(work) {
    busy = true;
    ledgerEpoch++;
    try {
      return await work();
    } catch (error) {
      toast(data.mode === 'local' && !error.message ? '这台设备无法保存费用。' : error.message);
      return false;
    } finally {
      busy = false;
      renderExpenses();
    }
  }

  async function deleteRow(id) {
    const dayId = activeDay().id;
    const row = visibleRows(activeDay()).find(item => item.id === id);
    if (!row || busy) return;
    const list = row.personal ? personalLedger()[dayId] || [] : (data.mode === 'local' ? localLedger() : ledger)[dayId]?.rows || [];
    const index = list.findIndex(item => item.id === id);
    swipedId = '';
    const done = await runLedgerChange(async () => {
      if (row.personal) writePersonalDay(dayId, rows => rows.filter(item => item.id !== id));
      else await writeSharedDay(dayId, rows => rows.filter(item => item.id !== id));
      return true;
    });
    if (done) toast(`已删除「${row.name}」`, { label: '撤销', run: () => restoreRow(dayId, row, index) });
  }
  async function restoreRow(dayId, row, index) {
    const put = rows => {
      if (rows.some(item => item.id === row.id)) return rows;
      const next = [...rows];
      next.splice(Math.max(0, Math.min(index, next.length)), 0, row);
      return next;
    };
    const done = await runLedgerChange(async () => {
      if (row.personal) writePersonalDay(dayId, put);
      else await writeSharedDay(dayId, put);
      return true;
    });
    if (done) toast('已恢复');
  }

  function openEditor(id) {
    const row = visibleRows(activeDay()).find(item => item.id === id);
    if (!row || busy) return;
    const form = byId('expenseAddForm');
    form.reset();
    pendingAdd = null;
    editing = { id: row.id, personal: Boolean(row.personal), by: row.by || '', icon: row.icon || '', currency: isForeign(row) ? row.currency : '', rate: row.rate };
    byId('expenseItem').value = row.name === row.category ? '' : row.name;
    const ownerField = byId('expenseOwnerField');
    ownerField.hidden = !(multi && me);
    // Someone else's shared row can be corrected but not moved into my personal rows.
    const othersShared = !row.personal && row.by && row.by !== me;
    form.querySelectorAll('input[name="expenseOwner"]').forEach(input => { input.disabled = Boolean(othersShared); });
    if (multi && me) form.elements.expenseOwner.value = row.personal ? 'me' : 'shared';
    renderCustomTiles(row.category, row.icon);
    const pick = [...form.querySelectorAll('input[name="expenseNewCategory"]')].find(input => input.value === row.category);
    if (pick) pick.checked = true;
    entryCurrency = isForeign(row) ? row.currency : settleCurrency;
    amountExpr = String((isForeign(row) ? row.original : row.cents) / 100);
    addSheet.classList.add('is-editing');
    resetDeleteConfirm();
    renderAmount();
    modal(addDialog, true, form.querySelector('input[name="expenseNewCategory"]:checked'));
  }
  function resetDeleteConfirm() {
    const button = byId('expenseDeleteBtn');
    button.classList.remove('is-confirming');
    button.setAttribute('aria-label', '删除这一笔');
    byId('expenseDeleteText').textContent = '';
  }
  byId('expenseBackBtn').addEventListener('click', () => { if (!busy) modal(addDialog, false); });
  byId('expenseDeleteBtn').addEventListener('click', () => {
    if (busy || !editing) return;
    const button = byId('expenseDeleteBtn');
    if (!button.classList.contains('is-confirming')) {
      button.classList.add('is-confirming');
      button.setAttribute('aria-label', '确认删除');
      byId('expenseDeleteText').textContent = '确认删除';
      return;
    }
    const id = editing.id;
    modal(addDialog, false);
    void deleteRow(id);
  });

  // ---- Custom categories: up to two of the person's own after the six presets, for rows kept on this device. ----
  const categoryGrid = byId('expenseNewCategory');
  const customDialog = byId('customCategoryDialog');
  const customInput = byId('customCategoryText');
  const plusIcon = '<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>';
  let renaming = '';
  // On a multi-person trip the rule matters at the moment of naming, so it sits by the title as a red tag. One
  // person's ledger has no 全员 rows, so it needs no tag.
  byId('customCategoryTag').hidden = !multi;
  // 多人一本账 does not split, so its 全员 choice reads 全员账本 rather than 全员均摊.
  if (multi && !splitOn) byId('expenseShareEach').previousSibling.nodeValue = '全员账本';
  // Whether the row in the sheet may take a custom category: any row of one person's ledger, or a personal row.
  function customAllowed() {
    if (!multi) return true;
    return Boolean(me && byId('expenseAddForm').elements.expenseOwner.value === 'me');
  }
  // The icon a custom category row carries: this device's choice, else what the row had, else what its name suggests.
  function customIconFor(category, fallback = '') {
    if (categories.includes(category)) return '';
    const own = customCategories().find(item => item.name === category)?.icon;
    return own || (customIcons.includes(fallback) ? fallback : '') || suggestIcon(category) || 'pin';
  }
  // Custom tiles follow the presets, then a dashed 添加 tile until there are eight. `keep` is a category a row being
  // edited still carries after its custom category was deleted, so the row can be saved unchanged.
  function renderCustomTiles(keep = '', keepIcon = '') {
    categoryGrid.querySelectorAll('.is-custom, .cat-add').forEach(el => el.remove());
    const list = customCategories();
    const extra = keep && !categories.includes(keep) && !list.some(item => item.name === keep) ? [{ name: keep, icon: customIconFor(keep, keepIcon) }] : [];
    categoryGrid.insertAdjacentHTML('beforeend', [...list, ...extra].map(item => `<label class="is-custom"><input type="radio" name="expenseNewCategory" value="${html(item.name)}"><span class="cat-tile"><span class="cat-icon" aria-hidden="true">${lineIcon(item.icon)}</span>${html(item.name)}</span></label>`).join('')
      + (list.length < maxCustom ? `<button class="cat-add" type="button"><span class="cat-icon">${plusIcon}</span>添加</button>` : ''));
    syncCustomTiles(false);
  }
  // The icon choices in the 添加分类 card. Until the person taps one, the icon follows what the name suggests.
  const iconGrid = byId('customCategoryIcons');
  let iconChosen = false;
  iconGrid.innerHTML = customIcons.map(icon => `<label><input type="radio" name="customCategoryIcon" value="${icon}"><span class="cat-icon">${lineIcon(icon)}</span></label>`).join('');
  const setIcon = icon => iconGrid.querySelectorAll('input').forEach(input => { input.checked = input.value === icon; });
  iconGrid.addEventListener('change', () => { iconChosen = true; });
  // A shared row cannot take a custom category: fade those tiles and drop one that was picked.
  function syncCustomTiles(explain = true) {
    const allowed = customAllowed();
    let cleared = false;
    categoryGrid.querySelectorAll('.is-custom input').forEach(input => {
      if (!allowed && input.checked) {
        input.checked = false;
        cleared = true;
      }
      input.disabled = !allowed;
    });
    if (cleared && explain) toast('自定义分类只能记个人开销，请重新选择分类');
  }
  function pickCategory(name) {
    const input = [...categoryGrid.querySelectorAll('input')].find(item => item.value === name);
    if (input && !input.disabled) input.checked = true;
  }
  function openCustomDialog(name = '') {
    if (!customDialog.classList.contains('is-hidden')) return;
    renaming = name;
    byId('customCategoryTitle').textContent = name ? '修改分类' : '添加分类';
    customInput.value = name;
    const current = customCategories().find(item => item.name === name);
    iconChosen = Boolean(current);
    setIcon(current ? current.icon : '');
    const remove = byId('customCategoryDelete');
    remove.hidden = !name;
    remove.classList.remove('is-confirming');
    remove.textContent = '删除';
    modal(customDialog, true, customInput);
  }
  function closeCustomDialog() {
    modal(customDialog, false);
    (categoryGrid.querySelector('input:checked') || categoryGrid.querySelector('.cat-add'))?.focus({ preventScroll: true });
  }
  // Renaming (or changing the icon) carries the rows that used the category along: every row of one person's
  // ledger — on the server too, one day at a time — or this device's personal rows. Other members' rows never
  // carry a custom category, so there is nothing of theirs to touch.
  async function renameCategoryRows(from, to, icon) {
    const move = rows => rows.map(row => row.category === from ? { ...row, category: to, icon, ...(row.name === from ? { name: to } : {}) } : row);
    if (data.mode === 'local') {
      writeLocal(Object.fromEntries(Object.entries(localLedger()).map(([day, value]) => [day, { ...value, rows: move(value?.rows || []) }])));
    } else if (multi) {
      if (me) writePersonal(Object.fromEntries(Object.entries(personalLedger()).map(([day, rows]) => [day, move(Array.isArray(rows) ? rows : [])])));
    } else {
      for (const dayId of Object.keys(ledger)) {
        if (ledger[dayId]?.rows?.some(row => row.category === from)) await writeSharedDay(dayId, move);
      }
    }
  }
  let pressTimer = 0;
  let longPressed = false;
  // Long-press (or right-click) a custom tile to rename or delete it; the click that ends the press does not pick it.
  categoryGrid.addEventListener('pointerdown', event => {
    longPressed = false;
    const custom = event.target.closest('.is-custom');
    if (!custom || event.button > 0) return;
    const start = { x: event.clientX, y: event.clientY };
    const cancel = moved => {
      if (moved.type === 'pointermove' && Math.hypot(moved.clientX - start.x, moved.clientY - start.y) < 10) return;
      clearTimeout(pressTimer);
      ['pointerup', 'pointercancel', 'pointermove'].forEach(type => categoryGrid.removeEventListener(type, cancel));
    };
    ['pointerup', 'pointercancel', 'pointermove'].forEach(type => categoryGrid.addEventListener(type, cancel));
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      longPressed = true;
      openCustomDialog(custom.querySelector('input').value);
    }, 550);
  });
  categoryGrid.addEventListener('contextmenu', event => {
    const custom = event.target.closest('.is-custom');
    if (!custom) return;
    event.preventDefault();
    clearTimeout(pressTimer);
    openCustomDialog(custom.querySelector('input').value);
  });
  categoryGrid.addEventListener('click', event => {
    if (longPressed) {
      event.preventDefault();
      event.stopPropagation();
      longPressed = false;
      return;
    }
    if (event.target.closest('.cat-add')) {
      openCustomDialog();
      return;
    }
    if (event.target.closest('.is-custom')?.querySelector('input').disabled) toast('自定义分类只能记个人开销');
  }, true);
  byId('customCategoryCancel').addEventListener('click', closeCustomDialog);
  customInput.addEventListener('input', () => { if (!iconChosen) setIcon(suggestIcon(customInput.value)); });
  byId('customCategoryForm').addEventListener('submit', event => {
    event.preventDefault();
    const name = customInput.value.trim();
    const icon = iconGrid.querySelector('input:checked')?.value || '';
    const list = customCategories();
    if (!name) return toast('请输入分类名称');
    if ([...name].length > 4) return toast('分类名称最多 4 个字');
    if (categories.includes(name) || (name !== renaming && list.some(item => item.name === name))) return toast('已经有这个分类了');
    if (!icon) return toast('请选一个图标');
    const checked = categoryGrid.querySelector('input:checked')?.value || '';
    const next = renaming ? list.map(item => item.name === renaming ? { name, icon } : item) : [...list, { name, icon }].slice(0, maxCustom);
    const before = list.find(item => item.name === renaming);
    if (renaming && busy && (renaming !== name || before?.icon !== icon)) return toast('正在保存账单，请稍后再改');
    if (!writeStore(customKey, JSON.stringify(next))) return toast('这台设备无法保存自定义分类。');
    if (renaming && (renaming !== name || before?.icon !== icon)) {
      runLedgerChange(() => renameCategoryRows(renaming, name, icon))
        .then(done => { if (done === false) toast('分类已改名，但已记的账没能一起改'); });
    }
    const select = renaming ? (checked === renaming ? name : checked) : (customAllowed() ? name : checked);
    renderCustomTiles(select);
    pickCategory(select);
    modal(customDialog, false);
    if (!renaming && !customAllowed()) toast('已添加。自定义分类只能记个人开销');
    renderExpenses();
  });
  byId('customCategoryDelete').addEventListener('click', () => {
    const button = byId('customCategoryDelete');
    if (!button.classList.contains('is-confirming')) {
      button.classList.add('is-confirming');
      button.textContent = '确认删除';
      return;
    }
    const checked = categoryGrid.querySelector('input:checked')?.value || '';
    writeStore(customKey, JSON.stringify(customCategories().filter(item => item.name !== renaming)));
    // A row being edited keeps its category; a new row loses the deleted pick.
    const keep = editing && checked === renaming ? renaming : '';
    renderCustomTiles(keep);
    if (keep) pickCategory(keep);
    modal(customDialog, false);
    toast('已删除分类，已记的账保留原来的分类名');
  });
  renderCustomTiles();

  // Category is required and has no default: say so and flash the tiles.
  function askCategory() {
    toast('请先选择分类');
    const grid = byId('expenseNewCategory');
    grid.classList.remove('is-missing');
    void grid.offsetWidth;
    grid.classList.add('is-missing');
    setTimeout(() => grid.classList.remove('is-missing'), 1200);
  }

  async function saveEdit(form) {
    const category = form.elements.expenseNewCategory.value;
    if (!category) {
      askCategory();
      return;
    }
    if (!categories.includes(category) && !customAllowed()) {
      toast('自定义分类只能记个人开销');
      return;
    }
    const name = byId('expenseItem').value.trim() || category;
    const cents = amountTotal(amountExpr);
    if (!cents) {
      toast('请先输入金额');
      return;
    }
    const dayId = activeDay().id;
    const { id, personal: wasPersonal, by } = editing;
    const toPersonal = Boolean(multi && me && form.elements.expenseOwner.value === 'me');
    const icon = customIconFor(category, editing.icon);
    const row = { id, name, category, ...(icon ? { icon } : {}), ...amountFields(cents), ...(by ? { by } : multi && me ? { by: me } : {}) };
    const replace = rows => rows.map(item => item.id === id ? { ...row } : item);
    const done = await runLedgerChange(async () => {
      if (wasPersonal && toPersonal) writePersonalDay(dayId, replace);
      else if (!wasPersonal && !toPersonal) await writeSharedDay(dayId, replace);
      else if (!wasPersonal && toPersonal) {
        await writeSharedDay(dayId, rows => rows.filter(item => item.id !== id));
        writePersonalDay(dayId, rows => [...rows, row]);
      } else {
        const result = await api('/api/expenses', 'POST', { dayId, row: rowPayload({ ...row, by: me }) });
        ledger = { ...ledger, [dayId]: result.day };
        writePersonalDay(dayId, rows => rows.filter(item => item.id !== id));
      }
      return true;
    });
    if (done) {
      modal(addDialog, false);
      toast('已保存');
    }
  }

  const SWIPE = 72;
  let swipe = null;
  let swallowClick = false;
  function setSwiped(id) {
    swipedId = id;
    rowsEl.querySelectorAll('.expense-row').forEach(row => {
      const open = row.dataset.id === id;
      row.classList.toggle('is-open', open);
      row.querySelector('.expense-row-delete').tabIndex = open ? 0 : -1;
    });
  }
  rowsEl.addEventListener('pointerdown', event => {
    const main = event.target.closest('.expense-row-main');
    if (!main || busy || event.button > 0) return;
    const row = main.parentElement;
    swipe = { row, main, x: event.clientX, y: event.clientY, dx: 0, moved: false, base: row.classList.contains('is-open') ? -SWIPE : 0 };
  });
  rowsEl.addEventListener('pointermove', event => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.moved) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }
      swipe.moved = true;
      swipe.row.classList.add('is-swiping');
      swipe.main.setPointerCapture?.(event.pointerId);
      swipe.main.style.transition = 'none';
    }
    swipe.dx = Math.max(-SWIPE, Math.min(0, swipe.base + dx));
    swipe.main.style.transform = `translateX(${swipe.dx}px)`;
  });
  const endSwipe = () => {
    if (!swipe) return;
    const { main, row, moved, dx } = swipe;
    swipe = null;
    if (!moved) return;
    main.style.transition = '';
    main.style.transform = '';
    swallowClick = true;
    setTimeout(() => row.classList.remove('is-swiping'), 240);
    setSwiped(dx < -SWIPE / 2 ? row.dataset.id : '');
  };
  rowsEl.addEventListener('pointerup', endSwipe);
  rowsEl.addEventListener('pointercancel', endSwipe);
  rowsEl.addEventListener('click', event => {
    if (swallowClick) { swallowClick = false; return; }
    const row = event.target.closest('.expense-row');
    if (!row || busy) return;
    if (event.target.closest('.expense-row-delete')) { void deleteRow(row.dataset.id); return; }
    if (swipedId) { setSwiped(''); return; }
    openEditor(row.dataset.id);
  });
  rowsEl.addEventListener('keydown', event => {
    const main = event.target.closest('.expense-row-main');
    if (!main || busy) return;
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openEditor(main.parentElement.dataset.id); }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); void deleteRow(main.parentElement.dataset.id); }
  });
  document.addEventListener('pointerdown', event => {
    if (swipedId && !event.target.closest('.expense-row.is-open')) setSwiped('');
  });
  byId('expenseBillOpenBtn').addEventListener('click', () => {
    if (abandonDraft()) {
      renderExpenses();
      showBill(true);
    }
  });
  byId('billBackBtn').addEventListener('click', () => showBill(false));
  exportButton.addEventListener('click', event => {
    event.stopPropagation();
    exportMenu.hidden = !exportMenu.hidden;
    exportButton.setAttribute('aria-expanded', String(!exportMenu.hidden));
    if (!exportMenu.hidden) exportMenu.querySelector('button').focus();
  });
  exportMenu.addEventListener('click', event => {
    const choice = event.target.closest('[data-export]');
    if (choice) exportBill(choice.dataset.export);
  });
  document.addEventListener('click', event => { if (!event.target.closest('.bill-fab')) closeExportMenu(); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!byId('billPreview').classList.contains('is-hidden')) byId('billPreview').classList.add('is-hidden');
    else if (!exportMenu.hidden) { closeExportMenu(); exportButton.focus(); }
  });
  byId('billPreviewClose').addEventListener('click', () => byId('billPreview').classList.add('is-hidden'));
  byId('billByDayBtn').addEventListener('click', () => { billMode = 'day'; renderBill(); });
  byId('billByCategoryBtn').addEventListener('click', () => { billMode = 'category'; renderBill(); });
  document.addEventListener('click', event => {
    const toggle = event.target.closest('.bill-settle-toggle');
    if (toggle) toggleSettle(toggle.closest('.bill-settle'));
  });
  window.addEventListener('online', refresh);
  window.addEventListener('online', refreshItinerary);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshItinerary(); });
  window.addEventListener('focus', refresh);
  if (data.mode === 'online') setInterval(refresh, 12000);
  renderItinerary();
  if (activeIndex > 0) {
    const button = strip.children[activeIndex];
    const offset = button.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollLeft += offset - (strip.clientWidth - button.offsetWidth) / 2;
  }
  refreshItinerary();
  if (data.mode === 'gallery') {
    window.renderTravelGallery({
      days, updateModeTabs, billPng, renderFlight,
      samplePacking(view) { mountPacking(view); },
      selectDay(index) { activeIndex = index; renderItinerary(); },
      sampleExpenses(index, swiped = false) {
        activeIndex = index;
        ledger = { [days[index].id]: { revision: 0, rows: [
          { id: 'demo-1', name: '海边午餐', category: '餐饮', cents: 12800 },
          { id: 'demo-2', name: '停车费', category: '交通', cents: 2400 }
        ] } };
        swipedId = swiped ? 'demo-1' : '';
        renderExpenses();
      },
      sampleBill(category = false) { billMode = category ? 'category' : 'day'; renderBill(); },
      // Demo of a four-person trip: shared rows with who logged them, one personal row, and the settlement.
      sampleMulti() {
        members = ['Alice', 'Ron', 'Jack', 'Phill'];
        me = 'Ron';
        const day = days[0];
        const rows = [
          { name: '晚餐', category: '餐饮', cents: 36000, by: 'Ron' },
          { name: '包车', category: '交通', cents: 48000, by: 'Alice' },
          { name: '门票', category: '其他', cents: 20000, by: 'Jack' },
          { name: '按摩', category: '其他', cents: 8000, personal: true },
        ].map(row => ({ ...row, day }));
        // Same markup as the real day list; the chip follows the demo's book (AA: 全员 · X 付, one shared book: X 记).
        const chip = (row, split) => row.personal ? '个人' : split ? (row.by === me ? '全员 · 我付' : `全员 · ${row.by} 付`) : (row.by === me ? '我记' : `${row.by} 记`);
        const listOf = split => rows.map(row => `<div class="expense-row"><div class="expense-row-main"><div class="expense-name-wrap"><div class="expense-name">${html(row.name)}</div>
          <span class="expense-category" data-category="${html(row.category)}">${html(row.category)}</span><span class="expense-owner${row.personal ? ' is-personal' : ''}">${html(chip(row, split))}</span></div>
          <div class="expense-cost">${html(money(row.cents))}</div></div></div>`).join('');
        const list = listOf(true), bookList = listOf(false);
        const open = settleOpen;
        settleOpen = true;
        const settle = settleHtml({ title: `全员结算 · ${members.length} 人均摊`, ...settlementLines(rows) });
        const loggerRows = rows.filter(row => !row.personal);
        const logger = settleHtml({ title: '各人记账合计 · 不分摊', lines: loggerLines(loggerRows), transfers: [] });
        settleOpen = open;
        return { list, bookList, settle, logger };
      }
    });
  } else {
    mountPacking(packingView, 'travel-guide-packing-v1:' + data.trip.id);
  }
  enhanceCategoryPickers(document);
})();
