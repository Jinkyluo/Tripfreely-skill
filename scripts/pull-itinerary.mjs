// 把在线攻略网页上改过的行程拉回 trip.json。修改行程资料并重新发布前先运行，网页上的改动才不会被盖住。
// 用法：node pull-itinerary.mjs <攻略链接> <trip.json>
// 读取 <攻略链接>/api/itinerary（公开，不用口令），把网页上改过的那几天写回 trip.json 的 items，并在 itineraryPulled
// 记下拉回的是网页上的第几版（在线构建会检查它，没拉回最新的就不让发布）。原文件先备份成 trip.json.bak-<时间>。每一天打印一行结果；标了「冲突」的天，表示发布后资料和网页都改过，
// 已改用网页版本，要和用户核对资料里那次修改是否还需要。
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export class PullError extends Error {}

// [时间, 项目, 备注, 导航地点]; 导航地点 false means no 导航 button.
const asItem = item => {
  const row = [(item.time || '').trim(), item.title, item.note || '', item.place === false ? false : item.place || ''];
  while (row.length > 2 && row[row.length - 1] === '') row.pop();
  return row;
};
const same = (a, b) => JSON.stringify((a || []).map(row => asItem({ time: row[0], title: row[1], note: row[2], place: row[3] }))) === JSON.stringify(b);

export async function pullItinerary({ url, tripPath, fetch: fetchImpl = globalThis.fetch, now = new Date() }) {
  let base;
  try {
    base = new URL(url);
  } catch {
    throw new PullError('攻略链接无效：' + url);
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname);
  if (base.protocol !== 'https:' && !(local && base.protocol === 'http:')) throw new PullError('攻略链接要以 https:// 开头');
  const response = await fetchImpl(new URL('/api/itinerary', base), { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new PullError(`读取网页上的行程失败（${response.status}）。确认链接是这趟旅行的在线攻略。`);
  const { days } = await response.json();
  if (!days || typeof days !== 'object') throw new PullError('网页返回的行程格式不对');

  const path = resolve(tripPath);
  const trip = JSON.parse(await readFile(path, 'utf8'));
  const report = [];
  let changed = false;
  // itineraryPulled records which web revision of each day the file now holds; the build checks it before an online
  // publish, and the Worker lets a rebuilt day replace a web version that is not newer.
  const pulled = { ...(trip.itineraryPulled || {}) };
  for (const day of trip.days || []) {
    const web = days[day.id];
    if (!web) continue;
    if (pulled[day.id] !== web.revision) {
      pulled[day.id] = web.revision;
      changed = true;
    }
    const items = web.items.map(asItem);
    if (same(day.items, items)) {
      report.push({ day: day.id, status: 'same' });
      continue;
    }
    report.push({ day: day.id, status: web.conflict ? 'conflict' : 'updated', before: (day.items || []).length, after: items.length });
    day.items = items;
    changed = true;
  }
  const unknown = Object.keys(days).filter(id => !(trip.days || []).some(day => day.id === id));
  let backup = '';
  trip.itineraryPulled = pulled;
  // The link too, so later online builds know where to check.
  if (!trip.url) {
    trip.url = base.origin + '/';
    changed = true;
  }
  if (changed) {
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
    backup = `${path}.bak-${stamp}`;
    await copyFile(path, backup);
    await writeFile(path, JSON.stringify(trip, null, 2) + '\n');
  }
  return { changed, backup, report, unknown };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [url, tripPath] = process.argv.slice(2);
  if (!url || !tripPath) {
    console.error('用法：node pull-itinerary.mjs <攻略链接> <trip.json>');
    process.exit(2);
  }
  try {
    const result = await pullItinerary({ url, tripPath });
    for (const line of result.report) {
      if (line.status === 'same') console.log(`${line.day}：和资料一致`);
      else console.log(`${line.day}：已改用网页版本（资料 ${line.before} 条 → 网页 ${line.after} 条）${line.status === 'conflict' ? '【冲突：发布后资料和网页都改过这一天，请和用户核对】' : ''}`);
    }
    for (const id of result.unknown) console.log(`${id}：网页上改过，但资料里已经没有这一天，没有写回`);
    console.log(result.changed ? `已写回 ${tripPath}，原文件备份为 ${result.backup}` : '网页上没有需要拉回的改动');
  } catch (error) {
    console.error(error instanceof PullError ? error.message : '拉回失败：' + error.message);
    process.exit(1);
  }
}
