import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
// Claude Artifact 共享账单适配层（assets/claude-ledger.js）的单元测试。运行：node tests/claude-ledger.test.mjs
const here = name => new URL(name, import.meta.url);
const [mock, adapter] = await Promise.all([readFile(here('./mock-artifact-db.js'), 'utf8'), readFile(here('../assets/claude-ledger.js'), 'utf8')]);
const trip = { days: [{ id: '2026-03-01' }, { id: '2026-03-02' }] };
const shared = { store: new Map(), leases: new Map(), inside: 0 };
function viewer() { const c = { setTimeout, clearTimeout, Math, JSON, Date, Promise, Number, Array, Set, Map, Object, Error, console,
  document: { getElementById: () => ({ textContent: JSON.stringify({ trip }) }) } };
c.window = c; c.__shared = shared; vm.createContext(c); vm.runInContext(mock, c); vm.runInContext(adapter, c); return c; }
const ctx = viewer(); const viewers = Array.from({ length: 10 }, viewer);
const api = ctx.travelClaudeLedger; const hex = n => n.toString(16).padStart(32, '0');
let ok = 0; const check = (c, m) => { if (!c) throw new Error('FAIL ' + m); ok++; console.log('ok', m); };
const row = (n, cents = 100) => ({ id: hex(n), name: '项目' + n, category: '餐饮', cents });
check(JSON.stringify((await api('/api/expenses')).ledger) === '{}', '空账本读取');
let r = await api('/api/expenses', 'POST', { dayId: '2026-03-01', row: row(1) });
check(r.day.revision === 1 && r.day.rows.length === 1, '新增一笔');
r = await api('/api/expenses', 'POST', { dayId: '2026-03-01', row: row(1) });
check(r.day.revision === 1, '重复提交同一笔幂等');
await Promise.all(viewers.map((v, i) => v.travelClaudeLedger('/api/expenses', 'POST', { dayId: '2026-03-01', row: row(100 + i) })));
r = await api('/api/expenses');
check(r.ledger['2026-03-01'].rows.length === 11 && r.ledger['2026-03-01'].revision === 11, '10 位同行人同时新增不丢记录');
await Promise.all([1,2,3].map(i => api('/api/expenses', 'POST', { dayId: '2026-03-02', row: row(200 + i) })));
check((await api('/api/expenses')).ledger['2026-03-02'].rows.length === 3, '同一页面连点三次也不丢');
const cur = r.ledger['2026-03-01'];
r = await api('/api/expenses', 'PUT', { dayId: '2026-03-01', revision: cur.revision, rows: cur.rows.slice(1) });
check(r.day.revision === 12 && r.day.rows.length === 10, '编辑保存');
try { await api('/api/expenses', 'PUT', { dayId: '2026-03-01', revision: cur.revision, rows: [] }); check(false, '旧版本'); }
catch (e) { check(e.status === 409, '旧版本编辑被拒 409'); }
try { await api('/api/expenses', 'POST', { dayId: '2099-01-01', row: row(2) }); check(false, 'x'); } catch (e) { check(e.status === 400, '非行程日期被拒'); }
try { await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(3), category: '黑' } }); check(false, 'x'); } catch (e) { check(e.status === 400, '非法分类被拒'); }
check((await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(41), category: '玩乐' } })).day.rows.some(r => r.category === '玩乐'), '玩乐分类可以保存');
r = await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(5), by: ' Ron ' } });
check(r.day.rows.at(-1).by === 'Ron' && (await api('/api/expenses')).ledger['2026-03-02'].rows.at(-1).by === 'Ron', '全员账目保留记账人');
r = await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(6), by: 'x'.repeat(17) } });
check(!('by' in r.day.rows.at(-1)), '过长的记账人名字不保存');
r = await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(7, 2400), currency: 'THB', original: 12000, rate: 0.2 } });
check(JSON.stringify(r.day.rows.at(-1)).includes('"currency":"THB","original":12000,"rate":0.2') && r.day.rows.at(-1).cents === 2400, '外币账目保留原币种、原金额和汇率');
r = await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: { ...row(8), currency: 'thb', original: 100, rate: 0.2 } });
check(!('currency' in r.day.rows.at(-1)), '不合规的币种不保存');
ctx.__deny = true;
try { await api('/api/expenses', 'POST', { dayId: '2026-03-02', row: row(4) }); check(false, 'x'); } catch (e) { check(e.status === 403 && /Contributor/.test(e.message), '只读成员写入给出权限提示'); }
console.log(ok + ' checks passed');
