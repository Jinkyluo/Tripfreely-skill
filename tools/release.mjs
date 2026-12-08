// 发版脚本（只给开发用，不进用户版）。
// 用法：node tools/release.mjs v1.0 --agent "Claude Code"      正式发版
//       node tools/release.mjs v1.0 --agent "Claude Code" --dry-run   只检查，不改任何东西
//       平台要求提交署名时加 --trailer "Co-Authored-By: ..."（可重复）
// 做的事：检查工作区干净 → 跑测试 → 预打包并在解压副本上试构建 → 改 CHANGELOG 与 VERSION.txt →
//         提交并打标签 → 用 git archive 按白名单打出 Tripfreely-vX.Y.zip 放在上一级目录，
//         确认无误后删掉上一级目录里旧版本的用户版 zip，只留最新一个。
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm, readdir, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// 用户版白名单：只有这些进 zip。新增运行时文件放进这些目录即可；放在别处的不会被发出去。
const SHIP = ['SKILL.md', 'VERSION.txt', 'assets', 'references', 'scripts'];
const PREFIX = 'travel-guide/';

const root = fileURLToPath(new URL('../', import.meta.url));
// 命名规则：用户版 zip 叫 Tripfreely-vX.Y.zip（v2.3 之前叫 travel-guide-release-vX.Y.zip，清理旧版时一并删除）；开发版文件夹固定叫 travel-guide-dev，不带版本号。全部用英文，避免命令行转义问题。
const parent = resolve(root, '..');
const zipName = version => `Tripfreely-${version}.zip`;
// 也认旧命名（travel-guide-skill.zip 等），发版时一并清理。
const isUserZip = name => /^Tripfreely-v[\d.]+\.zip$|^travel-guide-release-v[\d.]+\.zip$|^travel-guide-skill(（用户版 v[\d.]+）)?\.zip$/.test(name);
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { agent: { type: 'string' }, trailer: { type: 'string', multiple: true, default: [] }, 'dry-run': { type: 'boolean', default: false } },
});

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
const git = (...args) => run('git', args).trim();
const step = message => console.log('▸ ' + message);
const fail = message => { console.error('✗ ' + message); process.exit(1); };

const version = positionals[0];
if (!/^v\d+\.\d+(\.\d+)?$/.test(version || '')) fail('版本号格式应为 v1.0 或 v1.0.1');
const output = join(parent, zipName(version));
if (!values.agent) fail('请用 --agent 写明是谁在发版，例如 --agent "Codex"');
const dryRun = values['dry-run'];

async function listFiles(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => entry.isDirectory()
    ? listFiles(join(dir, entry.name), base) : [relative(base, join(dir, entry.name))]));
  return files.flat();
}

// 解压 zip，确认只含白名单文件，并用包里自带的示例行程试构建一次本地版。
async function verify(zipPath) {
  const dir = await mkdtemp(join(tmpdir(), 'travel-guide-release-'));
  try {
    run('unzip', ['-q', zipPath, '-d', dir]);
    const skill = join(dir, PREFIX);
    const files = await listFiles(skill);
    const stray = files.filter(file => !SHIP.some(item => file === item || file.startsWith(item + '/')));
    if (stray.length) throw new Error('用户版混入了非必要文件：' + stray.join('、'));
    if (!/^---\nname: travel-guide\n/.test(await readFile(join(skill, 'SKILL.md'), 'utf8'))) throw new Error('SKILL.md 头部缺少 name');
    run(process.execPath, [join(skill, 'scripts/build.mjs'), join(skill, 'references/example.json'), '--local', join(dir, 'smoke.html')]);
    return files.length;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

step('检查工作区');
if (git('status', '--porcelain')) fail('有未提交的改动，先提交或请用户处理后再发版');
if (git('branch', '--show-current') !== 'main') fail('只能在 main 分支发版；草稿分支的改动要用户确认后合并进 main 再发');
if (git('tag', '--list', version)) fail(`标签 ${version} 已存在`);

step('跑测试');
for (const test of ['tests/build.test.mjs', 'tests/fetch-cover.test.mjs', 'tests/itinerary.test.mjs']) {
  try {
    console.log('  ' + run(process.execPath, [test]).trim().split('\n').at(-1));
  } catch (error) {
    fail(test + ' 未通过：\n' + (error.stdout || '') + (error.stderr || ''));
  }
}

const changelog = await readFile(join(root, 'CHANGELOG.md'), 'utf8');
const pending = changelog.match(/^## 未发版\n([\s\S]*?)(?=^## )/m);
if (!pending) fail('CHANGELOG.md 里找不到「## 未发版」');
if (!pending[1].trim()) fail('CHANGELOG「未发版」下没有内容，没有可发布的改动');

step('预打包并试构建');
const scratch = await mkdtemp(join(tmpdir(), 'travel-guide-pre-'));
try {
  const pre = join(scratch, 'pre.zip');
  git('archive', '--format=zip', '--prefix=' + PREFIX, '-o', pre, 'HEAD', ...SHIP);
  console.log(`  ${await verify(pre)} 个文件，试构建通过`);
} catch (error) {
  fail(error.message);
} finally {
  await rm(scratch, { recursive: true, force: true });
}

if (dryRun) {
  console.log(`✓ 预检通过（--dry-run，未做任何修改）。正式发版去掉 --dry-run。`);
  process.exit(0);
}

const now = new Date();
const pad = n => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

step('更新 CHANGELOG 与 VERSION.txt');
await writeFile(join(root, 'CHANGELOG.md'), changelog.replace(/^## 未发版\n/m, `## 未发版\n\n## ${version}（${date}）\n`));
await writeFile(join(root, 'VERSION.txt'), `${version}（${date} ${time} 发版）\n`);

step('提交并打标签');
git('add', 'CHANGELOG.md', 'VERSION.txt');
run('git', ['commit', '-q', '-F', '-'], { input: [`发版 ${version}`, '', `Agent: ${values.agent}`, ...values.trailer].join('\n') + '\n', stdio: ['pipe', 'pipe', 'pipe'] });
git('tag', '-a', version, '-m', `发版 ${version}`);

step('打出用户版 zip');
const draft = output + '.tmp';
git('archive', '--format=zip', '--prefix=' + PREFIX, '-o', draft, version, ...SHIP);
const count = await verify(draft).catch(async error => {
  await rm(draft, { force: true });
  fail(error.message + `\n标签 ${version} 已创建；旧版用户版 zip 未动。修复后用新版本号重新发版。`);
});
await rename(draft, output);

step('只保留最新的用户版');
for (const name of await readdir(parent)) {
  if (isUserZip(name) && name !== zipName(version)) {
    await rm(join(parent, name));
    console.log('  删除旧版 ' + name);
  }
}
console.log(`✓ ${version} 已发布：${output}（${count} 个文件）`);
