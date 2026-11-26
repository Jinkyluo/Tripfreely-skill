// 测试用：在内存里模拟 Claude Artifact 的 db 能力（文档 get/set/acquire，集合 get）。多个 viewer 共享 window.__shared。
window.__store = window.__shared.store; window.__leases = window.__shared.leases; window.__deny = false;
const snap = (id, body) => ({ id, exists: !!body, data: () => body && JSON.parse(JSON.stringify(body)), metadata: { fromCache: false, hasPendingWrites: false } });
const delay = () => new Promise(r => setTimeout(r, 5 + Math.random() * 20));
const db = {
  doc(path) { const id = path.split('/').pop(); return {
    id, path,
    async get() { await delay(); return snap(id, window.__store.get(path)); },
    async set(body) { await delay(); const l = window.__leases.get(path); if (l) window.__shared.maxOverlap = Math.max(window.__shared.maxOverlap||0, ++window.__shared.inside); await delay(); window.__shared.inside--; if (window.__deny) throw { code: 'invalid_argument', message: 'denied' }; window.__store.set(path, JSON.parse(JSON.stringify(body))); },
    async acquire({ holder, ttlMs }) { await delay(); const l = window.__leases.get(path); const now = Date.now();
      if (l && l.exp > now && l.holder !== holder) return { acquired: false, expiresAt: new Date(l.exp).toISOString() };
      window.__leases.set(path, { holder, exp: now + Math.max(1000, ttlMs) / 20 }); return { acquired: true }; },
  }; },
  collection(path) { return { async get() { await delay(); const docs = [...window.__store].filter(([k]) => k.startsWith(path + '/')).map(([k, v]) => snap(k.split('/').pop(), v)); return { docs, size: docs.length, empty: !docs.length }; } }; },
};
window.claude = { use: async name => name === 'db' ? db : null };
