// 构建回归测试：五种输出都能生成，Worker 语法正确，Cloudflare 重建保留数据库 ID。运行：node tests/build.test.mjs
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const build = (...args) => execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), join(root, 'references/example.json'), ...args], { stdio: 'pipe' });
const out = await mkdtemp(join(tmpdir(), 'travel-guide-test-'));
let ok = 0;
const check = (condition, message) => { if (!condition) throw new Error('FAIL ' + message); ok++; console.log('ok', message); };
try {
  build('--local', join(out, 'local.html'), '--gallery', join(out, 'gallery.html'), '--claude', join(out, 'claude.html'),
    '--site', join(out, 'site'), '--cloudflare', join(out, 'cf'));
  const mode = async file => (await readFile(join(out, file), 'utf8')).match(/"mode":"([a-z]+)"/)?.[1];
  check(await mode('local.html') === 'local', '本地版 mode=local');
  check(await mode('gallery.html') === 'gallery', '组件预览 mode=gallery');
  const claude = await readFile(join(out, 'claude.html'), 'utf8');
  check(claude.includes('"mode":"claude"') && claude.includes('window.travelClaudeLedger ='), 'Claude 版注入账单适配层');
  for (const dir of ['site', 'cf']) {
    execFileSync(process.execPath, ['--check', join(out, dir, 'worker/index.js')]);
    check(true, dir + ' Worker 语法正确');
  }
  check(JSON.parse(await readFile(join(out, 'site/.openai/hosting.json'), 'utf8')).d1 === 'DB', 'Sites 版声明 DB 绑定');
  const configPath = join(out, 'cf/wrangler.json');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  check(config.main === 'worker/index.js' && /^travel-/.test(config.name), 'Cloudflare 配置生成');
  config.d1_databases = [{ binding: 'DB', database_name: config.name, database_id: 'keep-me' }];
  await writeFile(configPath, JSON.stringify(config));
  build('--cloudflare', join(out, 'cf'));
  check((await readFile(configPath, 'utf8')).includes('keep-me'), 'Cloudflare 重建保留 database_id');
  // 笔记风格图标：别名都指向已有图标，trip-format.md 里列出的 emoji 都有图标
  const client = await readFile(join(root, 'assets/client.js'), 'utf8');
  const block = name => client.match(new RegExp('const ' + name + ' = \\{([\\s\\S]*?)\\n  \\};'))[1];
  const icons = new Set([...block('travelIcons').matchAll(/^\s*'([^']+)':/gm)].map(m => m[1]));
  const aliases = [...block('travelIconAliases').matchAll(/'([^']+)':\s*'([^']+)'/g)];
  check(aliases.length > 0 && aliases.every(([, , to]) => icons.has(to)), '图标别名都指向已有图标');
  const format = await readFile(join(root, 'references/trip-format.md'), 'utf8');
  const listed = format.match(/笔记风格已有线性图标的 emoji：([^；]+)/)[1].match(/\p{Extended_Pictographic}/gu);
  check(listed.length >= 30 && listed.every(e => icons.has(e)), 'trip-format 列出的 emoji 都有线性图标');
  console.log(ok + ' checks passed');
} finally {
  await rm(out, { recursive: true, force: true });
}
