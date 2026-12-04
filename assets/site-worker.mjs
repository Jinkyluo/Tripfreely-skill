const expenseCategories = new Set(['住宿', '交通', '餐饮', '玩乐', '购物', '其他']);
// A one-person ledger (tripSolo, written in by the build) may use the logger's own custom categories: a name of
// 1–4 characters plus one of these icons, kept on the row. Multi-person shared rows stay on the six presets.
const customIcons = new Set(['flight', 'train', 'ferry', 'car', 'fuel', 'passport', 'mobile', 'luggage', 'coffee', 'cash', 'card', 'dress']);
const isCustomCategory = row => typeof tripSolo !== 'undefined' && tripSolo === true && typeof row.category === 'string'
  && row.category.trim() === row.category && [...row.category].length >= 1 && [...row.category].length <= 4
  && !expenseCategories.has(row.category) && customIcons.has(row.icon);
const cookieName = 'travel_ledger';
// One passphrase entry per device: the session lasts 90 days and slides forward whenever the ledger is used
// (renewed at most once a day). Changing EXPENSE_PASSPHRASE or EXPENSE_SESSION_KEY still signs everyone out.
const sessionSeconds = 90 * 24 * 60 * 60;
const renewAfterSeconds = 24 * 60 * 60;
const maxRowsPerDay = 200;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

function failure(status, message) {
  return json({ error: message }, status);
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decode(text) {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), ch => ch.charCodeAt(0));
}

async function signatureKey(env) {
  const context = JSON.stringify([env.EXPENSE_SESSION_KEY, env.EXPENSE_PASSPHRASE]);
  return crypto.subtle.importKey('raw', encoder.encode(context), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signingProof(key, message) {
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

async function issueCookie(request, env, payload) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  const key = await signatureKey(env);
  const token = encode(encoder.encode(payload)) + '.' + encode(await signingProof(key, payload));
  return `${cookieName}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${sessionSeconds}${secure}`;
}

async function isAuthorized(request, env) {
  const cookies = request.headers.get('cookie') || '';
  const raw = cookies.split(';').map(cookie => cookie.trim()).find(cookie => cookie.startsWith(cookieName + '='));
  if (!raw) return false;
  const token = raw.slice(cookieName.length + 1);
  if (!/^[\w-]{10,40}\.[\w-]{43}$/.test(token)) return false;
  const [body, proof] = token.split('.');
  try {
    const payload = decoder.decode(decode(body));
    const match = /^expense:(\d+)$/.exec(payload);
    const expiry = Number(match?.[1]);
    if (!match || expiry <= Math.floor(Date.now() / 1000)) return false;
    return await crypto.subtle.verify('HMAC', await signatureKey(env), decode(proof), encoder.encode(payload)) ? expiry : false;
  } catch {
    return false;
  }
}

async function readJson(request) {
  if (request.headers.get('content-type')?.split(';', 1)[0] !== 'application/json') return null;
  try {
    const reader = request.body?.getReader();
    if (!reader) return null;
    const fragments = [];
    const bodyDecoder = new TextDecoder();
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 96000) {
        await reader.cancel();
        return null;
      }
      fragments.push(bodyDecoder.decode(value, { stream: true }));
    }
    fragments.push(bodyDecoder.decode());
    return JSON.parse(fragments.join(''));
  } catch {
    return null;
  }
}

function readDay(result) {
  return result ? { revision: result.revision, rows: JSON.parse(result.rows_json) } : { revision: 0, rows: [] };
}

function cleanRow(row) {
  if (
    typeof row?.id !== 'string' || !/^[\da-f]{32}$/.test(row.id) ||
    typeof row.name !== 'string' || !row.name.trim() || row.name.length > 60 ||
    !(expenseCategories.has(row.category) || isCustomCategory(row)) ||
    !Number.isSafeInteger(row.cents) || row.cents < 0 || row.cents > 999999999
  ) return null;
  const clean = { id: row.id, name: row.name.trim(), category: row.category, cents: row.cents };
  if (!expenseCategories.has(row.category)) clean.icon = row.icon;
  // Multi-person trips: the member who logged (and paid) a shared expense.
  if (typeof row.by === 'string' && row.by.trim() && row.by.length <= 16) clean.by = row.by.trim();
  // Paid in another currency: the original amount (in 1/100 units) and the rate used; cents stays the settled value.
  if (/^[A-Z]{3}$/.test(row.currency) && Number.isSafeInteger(row.original) && row.original >= 0 && row.original <= 999999999
      && Number.isFinite(row.rate) && row.rate > 0 && row.rate < 1e6) Object.assign(clean, { currency: row.currency, original: row.original, rate: row.rate });
  return clean;
}

async function loadLedger(db) {
  const { results } = await db.prepare('SELECT day_key, revision, rows_json FROM expense_days').all();
  const ledger = Object.fromEntries(results.filter(row => tripDayIds.has(row.day_key))
    .map(row => [row.day_key, readDay(row)]));
  return json({ ledger });
}

async function getDay(db, id) {
  return readDay(await db.prepare('SELECT revision, rows_json FROM expense_days WHERE day_key = ?').bind(id).first());
}

async function addExpense(db, body) {
  const row = cleanRow(body.row);
  if (!row) return failure(400, '请检查项目、分类和费用金额。');
  const result = await db.prepare(`
    INSERT INTO expense_days (day_key, revision, rows_json)
    VALUES (?1, 1, json_array(json(?2)))
    ON CONFLICT(day_key) DO UPDATE SET
      revision = expense_days.revision + 1,
      rows_json = json_insert(expense_days.rows_json, '$[#]', json(?2))
    WHERE json_array_length(expense_days.rows_json) < ?3
      AND NOT EXISTS (
        SELECT 1 FROM json_each(expense_days.rows_json) WHERE json_extract(value, '$.id') = ?4
      )
    RETURNING revision, rows_json
  `).bind(body.dayId, JSON.stringify(row), maxRowsPerDay, row.id).first();
  if (result) return json({ day: readDay(result) }, 201);

  const day = await getDay(db, body.dayId);
  const existing = day.rows.find(item => item.id === row.id);
  if (existing) {
    return JSON.stringify(existing) === JSON.stringify(row)
      ? json({ day }) : failure(409, '这笔费用已经修改过，请重新查看账单。');
  }
  return failure(409, '当天费用已达到记录上限。');
}

async function saveExpenses(db, body) {
  if (!Array.isArray(body.rows) || body.rows.length > maxRowsPerDay ||
      !Number.isSafeInteger(body.revision) || body.revision < 1) {
    return failure(400, '账单版本无效，请重新打开账单。');
  }
  const rows = body.rows.map(cleanRow);
  if (rows.some(row => !row) || new Set(rows.map(row => row.id)).size !== rows.length) {
    return failure(400, '账单项目无效，请检查后重试。');
  }
  const serialized = JSON.stringify(rows);
  const result = await db.prepare(`
    UPDATE expense_days SET revision = revision + 1, rows_json = ?
    WHERE day_key = ? AND revision = ?
    RETURNING revision, rows_json
  `).bind(serialized, body.dayId, body.revision).first();
  if (result) return json({ day: readDay(result) });

  const day = await getDay(db, body.dayId);
  if (day.revision >= body.revision + 1 && JSON.stringify(day.rows) === serialized) return json({ day });
  return failure(409, '这一天的账单已经被更新，请重新打开账单后再编辑。');
}

// —— Itinerary editing ——
// Each day starts as built (tripItinerary, written in by the build). The first edit stores the whole day in
// itinerary_days with the built fingerprint; later rebuilds compare fingerprints to spot a day changed both in the
// trip file and on the web. Reading is public like the page; writing needs the trip passphrase session.
const itinerarySchema = `CREATE TABLE IF NOT EXISTS itinerary_days (
  day_key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  base_hash TEXT NOT NULL,
  items_json TEXT NOT NULL CHECK (json_valid(items_json) AND json_type(items_json) = 'array')
)`;
const maxItemsPerDay = 40;
const dayParts = ['凌晨', '上午', '下午', '晚间'];
let itineraryReady;
// The migration creates the table; this covers a site whose migrations were not applied after an upgrade.
function ensureItinerary(db) {
  itineraryReady ??= db.prepare(itinerarySchema).run().catch(error => { itineraryReady = undefined; throw error; });
  return itineraryReady;
}

async function itineraryHash(items) {
  const text = JSON.stringify(items.map(item => [item.time, item.title, item.note || '', item.place === false ? false : item.place || '']));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

function plainText(value, max, required) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const text = value.trim();
  if (required && !text) return null;
  return text.length <= max ? text : null;
}

// 时间 is optional (shown as a chip). `place` is where 导航 searches, or false for no 导航 button.
function cleanItem(item) {
  if (!item || typeof item !== 'object') return null;
  const time = plainText(item.time, 45, false), title = plainText(item.title, 125, true);
  const note = plainText(item.note, 240, false), place = item.place === false ? false : plainText(item.place, 220, false);
  if (time === null || title === null || note === null || place === null) return null;
  return { time, title, ...(note ? { note } : {}), ...(place || place === false ? { place } : {}) };
}

// A stored day newer than the revision the trip file last pulled in is the web's version; otherwise the built day is
// current (the trip file already took in that version and may have changed it since), and keeps counting revisions.
async function readItinerary(db, dayId) {
  const row = await db.prepare('SELECT revision, base_hash, items_json FROM itinerary_days WHERE day_key = ?').bind(dayId).first();
  if (row && row.revision > (tripItinerary[dayId].pulled || 0)) return { revision: row.revision, base: row.base_hash, items: JSON.parse(row.items_json), stored: true };
  return { revision: row?.revision ?? 0, base: tripItinerary[dayId].hash, items: tripItinerary[dayId].items, stored: Boolean(row) };
}

function writeItinerary(db, dayId, day, items) {
  const text = JSON.stringify(items);
  return day.stored
    ? db.prepare('UPDATE itinerary_days SET revision = revision + 1, base_hash = ?, items_json = ? WHERE day_key = ? AND revision = ? RETURNING revision, items_json')
      .bind(day.base, text, dayId, day.revision).first()
    : db.prepare('INSERT INTO itinerary_days (day_key, revision, base_hash, items_json) VALUES (?, 1, ?, ?) ON CONFLICT(day_key) DO NOTHING RETURNING revision, items_json')
      .bind(dayId, day.base, text).first();
}

function itineraryConflict(message, day) {
  return json({ error: message, day: { revision: day.revision, items: day.items } }, 409);
}

// Read the day, apply the change, write it back only if nobody wrote in between; otherwise read again (3 tries).
// `change` returns { items, status } to write, { unchanged: true } when the request was already applied, or a Response.
async function changeItinerary(db, dayId, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const day = await readItinerary(db, dayId);
    const result = change(day);
    if (result instanceof Response) return result;
    if (result.unchanged) return json({ day: { revision: day.revision, items: day.items } });
    const saved = await writeItinerary(db, dayId, day, result.items);
    if (saved) return json({ day: { revision: saved.revision, items: JSON.parse(saved.items_json) } }, result.status || 200);
  }
  return failure(409, '这一天刚被别人改过，请稍后再试。');
}

// Where an item goes: after `after` (an item ID), first when `after` is null, last when that item is gone.
function placeItem(items, item, after) {
  const index = after === null ? 0 : items.findIndex(other => other.id === after) + 1 || items.length;
  return [...items.slice(0, index), item, ...items.slice(index)];
}

async function loadItinerary(db) {
  const { results } = await db.prepare('SELECT day_key, revision, base_hash, items_json FROM itinerary_days').all();
  const days = {};
  for (const row of results) {
    if (!tripDayIds.has(row.day_key)) continue;
    const builtDay = tripItinerary[row.day_key];
    if (row.revision <= (builtDay.pulled || 0)) {
      days[row.day_key] = { revision: row.revision, items: builtDay.items };
      continue;
    }
    const items = JSON.parse(row.items_json);
    const conflict = row.base_hash !== builtDay.hash && await itineraryHash(items) !== builtDay.hash;
    days[row.day_key] = { revision: row.revision, items, ...(conflict ? { conflict: true } : {}) };
  }
  return json({ days });
}

async function handleItinerary(request, env, url, method) {
  const body = await readJson(request);
  if (!tripDayIds.has(body?.dayId)) return failure(400, '行程日期不存在。');
  if (url.pathname === '/api/itinerary/order') {
    // `times`: rows moved into another part of the day take that part as their time (only 凌晨/上午/下午/晚间).
    const times = body.times ?? {};
    if (method !== 'PUT' || !Number.isSafeInteger(body.revision) || !Array.isArray(body.order)
        || !times || typeof times !== 'object' || Array.isArray(times) || Object.values(times).some(word => !dayParts.includes(word))) return failure(400, '顺序无效，请刷新后再试。');
    return changeItinerary(env.DB, body.dayId, day => {
      const byId = new Map(day.items.map(item => [item.id, item]));
      if (day.revision !== body.revision || body.order.length !== byId.size || new Set(body.order).size !== byId.size
          || body.order.some(id => !byId.has(id)) || Object.keys(times).some(id => !byId.has(id))) return itineraryConflict('这一天刚被别人改过，已刷新，请重新排序。', day);
      return { items: body.order.map(id => {
        const item = byId.get(id);
        return Object.hasOwn(times, id) && times[id] !== item.time ? { ...item, v: item.v + 1, time: times[id] } : item;
      }) };
    });
  }
  if (method === 'POST') {
    const id = body.item?.id, item = cleanItem(body.item);
    if (typeof id !== 'string' || !/^[\da-f]{32}$/.test(id)) return failure(400, '行程无效，请重试。');
    if (!item) return failure(400, '请填写事项，内容不要太长。');
    if (body.after !== null && typeof body.after !== 'string') return failure(400, '行程位置无效，请重试。');
    return changeItinerary(env.DB, body.dayId, day => {
      const existing = day.items.find(other => other.id === id);
      if (existing) {
        const { id: _, v, ...saved } = existing;
        return JSON.stringify(saved) === JSON.stringify(item) ? { unchanged: true } : itineraryConflict('这条行程已经被改过，请查看最新内容。', day);
      }
      if (day.items.length >= maxItemsPerDay) return failure(409, '这一天的行程已经满了。');
      return { items: placeItem(day.items, { id, v: 1, ...item }, body.after), status: 201 };
    });
  }
  if (method !== 'PUT') return failure(405, '请求方式不受支持。');
  if (typeof body.id !== 'string' || !Number.isSafeInteger(body.v)) return failure(400, '行程无效，请重试。');
  const item = body.delete === true ? null : cleanItem(body.item);
  if (body.delete !== true && !item) return failure(400, '请填写事项，内容不要太长。');
  if ('after' in body && body.after !== null && typeof body.after !== 'string') return failure(400, '行程位置无效，请重试。');
  return changeItinerary(env.DB, body.dayId, day => {
    const current = day.items.find(other => other.id === body.id);
    if (!current) return body.delete === true ? { unchanged: true } : itineraryConflict('这条行程已经被删除。', day);
    if (current.v !== body.v) return itineraryConflict('这条行程刚被别人改过，已显示最新内容。', day);
    const rest = day.items.filter(other => other.id !== body.id);
    if (body.delete === true) return { items: rest };
    const next = { id: body.id, v: current.v + 1, ...item };
    if ('after' in body) return { items: placeItem(rest, next, body.after) };
    return { items: day.items.map(other => other.id === body.id ? next : other) };
  });
}

async function unlock(request, env) {
  const input = (await readJson(request))?.passphrase;
  if (typeof input !== 'string' || input.length > 200 || !input.length) return failure(400, '请输入旅行口令。');
  const key = await signatureKey(env);
  const expected = await signingProof(key, 'unlock:' + env.EXPENSE_PASSPHRASE);
  if (!await crypto.subtle.verify('HMAC', key, expected, encoder.encode('unlock:' + input))) {
    return failure(401, '口令不正确，请重试。');
  }
  const expiry = Math.floor(Date.now() / 1000) + sessionSeconds;
  return json({ ok: true }, 200, { 'Set-Cookie': await issueCookie(request, env, 'expense:' + expiry) });
}

async function handleApi(request, env, url) {
  if (typeof env.EXPENSE_SESSION_KEY !== 'string' || env.EXPENSE_SESSION_KEY.length < 32 ||
      typeof env.EXPENSE_PASSPHRASE !== 'string' || env.EXPENSE_PASSPHRASE.length < 12 || !env.DB) {
    return failure(503, '旅行口令还没有设置，暂时不能记账和修改行程。');
  }

  const { method } = request;
  if (method !== 'GET') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site') {
      return failure(403, '请从攻略网页提交账单。');
    }
  }

  if (url.pathname === '/api/unlock') {
    return method === 'POST' ? unlock(request, env) : failure(405, '请求方式不受支持。');
  }
  const itinerary = url.pathname === '/api/itinerary' || url.pathname === '/api/itinerary/order';
  if (!itinerary && url.pathname !== '/api/expenses') return failure(404, '页面不存在。');
  if (itinerary) {
    await ensureItinerary(env.DB);
    if (method === 'GET' && url.pathname === '/api/itinerary') return loadItinerary(env.DB);
  }
  const expiry = await isAuthorized(request, env);
  if (!expiry) return failure(401, '请输入本次旅行的口令。');
  const response = itinerary ? await handleItinerary(request, env, url, method) : await handleLedger(request, env, method);
  const now = Math.floor(Date.now() / 1000);
  if (response.ok && expiry - now < sessionSeconds - renewAfterSeconds) {
    response.headers.append('Set-Cookie', await issueCookie(request, env, 'expense:' + (now + sessionSeconds)));
  }
  return response;
}

async function handleLedger(request, env, method) {
  if (method === 'GET') return loadLedger(env.DB);
  if (method !== 'POST' && method !== 'PUT') return failure(405, '请求方式不受支持。');
  const body = await readJson(request);
  if (!tripDayIds.has(body?.dayId)) return failure(400, '行程日期不存在。');
  return method === 'POST' ? addExpense(env.DB, body) : saveExpenses(env.DB, body);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (error) {
        console.error('Travel guide request failed', error.name);
        return failure(500, '暂时无法保存，请重试。');
      }
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 404 });
    const image = [homeScreenIcon, homeScreenGuide].find(asset => asset.path === url.pathname);
    if (image) {
      const body = request.method === 'HEAD' ? null : decode(image.base64);
      return new Response(body, { headers: {
        'Content-Type': image.type,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      } });
    }
    if (url.pathname !== '/') return new Response(null, { status: 404 });
    return new Response(request.method === 'HEAD' ? null : page, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  },
};
