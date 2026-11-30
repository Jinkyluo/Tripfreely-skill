// Claude Artifact 共享账单适配层：把 client.js 的 /api/expenses 请求映射到 Artifact db。
// 每天一份文档 expenses/<dayId> = { revision, rows }，与 Sites 版 D1 表结构一致。
// 访问控制交给 claude.ai 的分享设置：Contributor 及以上可记账，Viewer 只读。
(() => {
  'use strict';
  const trip = JSON.parse(document.getElementById('trip-data').textContent).trip;
  const dayIds = new Set(trip.days.map(day => day.id));
  const categories = new Set(['住宿', '交通', '餐饮', '玩乐', '购物', '其他']);
  const maxRowsPerDay = 200;
  const holder = 'tab-' + Math.random().toString(36).slice(2);
  let dbPromise;

  function fail(status, message) {
    return Object.assign(new Error(message), { status });
  }

  function database() {
    dbPromise ??= (async () => {
      const db = await window.claude?.use?.('db').catch(() => null);
      if (!db) throw fail(503, '共享账单需要登录 claude.ai 后在攻略页面中打开。');
      return db;
    })();
    return dbPromise;
  }

  function withTimeout(promise) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(fail(503, '账单暂时无法连接，请稍后重试。')), 12000); }),
    ]).finally(() => clearTimeout(timer));
  }

  function translate(error) {
    if (error?.status) return error;
    const code = error?.code;
    if (code === 'invalid_argument') return fail(403, '你当前只有查看权限。请让攻略创建者把你的分享权限设为 Contributor 后再记账。');
    if (code === 'quota_exceeded') return fail(507, '账单存储已满，请删除部分记录后再试。');
    if (code === 'resource_exhausted') return fail(429, '操作太频繁，请稍后再试。');
    if (code === 'revoked' || code === 'not_granted') return fail(403, '账单访问权限已变更，请重新打开页面。');
    return fail(503, '账单暂时无法读写，请重试。');
  }

  function cleanRow(row) {
    if (
      typeof row?.id !== 'string' || !/^[\da-f]{32}$/.test(row.id) ||
      typeof row.name !== 'string' || !row.name.trim() || row.name.length > 60 ||
      !categories.has(row.category) ||
      !Number.isSafeInteger(row.cents) || row.cents < 0 || row.cents > 999999999
    ) return null;
    const clean = { id: row.id, name: row.name.trim(), category: row.category, cents: row.cents };
    // Multi-person trips: the member who logged (and paid) a shared expense.
    if (typeof row.by === 'string' && row.by.trim() && row.by.length <= 16) clean.by = row.by.trim();
    // Paid in another currency: the original amount (in 1/100 units) and the rate used; cents stays the settled value.
    if (/^[A-Z]{3}$/.test(row.currency) && Number.isSafeInteger(row.original) && row.original >= 0 && row.original <= 999999999
        && Number.isFinite(row.rate) && row.rate > 0 && row.rate < 1e6) Object.assign(clean, { currency: row.currency, original: row.original, rate: row.rate });
    return clean;
  }

  function readDay(snapshot) {
    const body = snapshot?.exists ? snapshot.data() : null;
    const rows = Array.isArray(body?.rows) ? body.rows.map(cleanRow).filter(Boolean) : [];
    return { revision: Number.isSafeInteger(body?.revision) ? body.revision : 0, rows };
  }

  // 写入前取得短租约，让同时记账的几个人依次读改写，避免互相覆盖。
  // 本页内的写入先排队，再跨设备抢租约；租约没有释放接口，写完把它缩到最短。
  let queue = Promise.resolve();
  function locked(ref, work) {
    const run = queue.then(() => withLease(ref, work));
    queue = run.catch(() => {});
    return run;
  }

  async function withLease(ref, work) {
    const deadline = Date.now() + 9000;
    while (true) {
      const lease = await ref.acquire({ holder, ttlMs: 4000 });
      if (lease.acquired) break;
      if (Date.now() > deadline) throw fail(409, '其他人正在记账，请稍后再试。');
      const until = Date.parse(lease.expiresAt || '') - Date.now();
      const wait = Math.min(Math.max(Number.isFinite(until) ? until : 300, 120), 1500);
      await new Promise(resolve => setTimeout(resolve, wait + Math.random() * 150));
    }
    try {
      return await work();
    } finally {
      ref.acquire({ holder, ttlMs: 1000 }).catch(() => {});
    }
  }

  async function loadLedger(db) {
    const snapshot = await db.collection('expenses').get();
    const ledger = {};
    for (const doc of snapshot.docs) if (dayIds.has(doc.id)) ledger[doc.id] = readDay(doc);
    return { ledger };
  }

  async function addExpense(db, body) {
    const row = cleanRow(body.row);
    if (!row) throw fail(400, '请检查项目、分类和费用金额。');
    const ref = db.doc('expenses/' + body.dayId);
    return locked(ref, async () => {
      const day = readDay(await ref.get());
      const existing = day.rows.find(item => item.id === row.id);
      if (existing) {
        if (JSON.stringify(existing) === JSON.stringify(row)) return { day };
        throw fail(409, '这笔费用已经修改过，请重新查看账单。');
      }
      if (day.rows.length >= maxRowsPerDay) throw fail(409, '当天费用已达到记录上限。');
      const next = { revision: day.revision + 1, rows: [...day.rows, row] };
      await ref.set(next);
      return { day: next };
    });
  }

  async function saveExpenses(db, body) {
    if (!Array.isArray(body.rows) || body.rows.length > maxRowsPerDay ||
        !Number.isSafeInteger(body.revision) || body.revision < 0) {
      throw fail(400, '账单版本无效，请重新打开账单。');
    }
    const rows = body.rows.map(cleanRow);
    if (rows.some(row => !row) || new Set(rows.map(row => row.id)).size !== rows.length) {
      throw fail(400, '账单项目无效，请检查后重试。');
    }
    const ref = db.doc('expenses/' + body.dayId);
    return locked(ref, async () => {
      const day = readDay(await ref.get());
      if (day.revision !== body.revision) {
        if (day.revision === body.revision + 1 && JSON.stringify(day.rows) === JSON.stringify(rows)) return { day };
        throw fail(409, '这一天的账单已经被更新，请重新打开账单后再编辑。');
      }
      const next = { revision: day.revision + 1, rows };
      await ref.set(next);
      return { day: next };
    });
  }

  window.travelClaudeLedger = async (path, method = 'GET', payload) => {
    try {
      const db = await database();
      if (path !== '/api/expenses') throw fail(404, '页面不存在。');
      if (method === 'GET') return await withTimeout(loadLedger(db));
      if (!dayIds.has(payload?.dayId)) throw fail(400, '行程日期不存在。');
      return await withTimeout(method === 'POST' ? addExpense(db, payload) : saveExpenses(db, payload));
    } catch (error) {
      throw translate(error);
    }
  };
})();
