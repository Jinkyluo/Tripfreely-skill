import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = name => fileURLToPath(new URL(name, import.meta.url));
await Promise.all(['dist/server/', 'dist/.openai/'].map(name => mkdir(path(name), { recursive: true })));
await Promise.all([
  copyFile(path('worker/index.js'), path('dist/server/index.js')),
  copyFile(path('.openai/hosting.json'), path('dist/.openai/hosting.json')),
]);
