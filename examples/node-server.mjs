// 不用 Cloudflare 的最小範例：Node.js 18 以上，不必安裝任何套件，資料存成同資料夾的 usage-data.json。
//   USAGE_TOKEN=<至少 16 字元> node examples/node-server.mjs
// 完整實作 docs/API.md 的端點。每次上傳重寫整個檔案，適合個人用量；要放到外網請在前面加 HTTPS。

import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const TOKEN = process.env.USAGE_TOKEN || '';
const PORT = Number(process.env.PORT || 8788);
const FILE = process.env.USAGE_FILE || 'usage-data.json';
if (TOKEN.length < 16) { console.error('USAGE_TOKEN must be at least 16 characters'); process.exit(1); }

// { devices: { id: { id, name, lastUploadAt } }, records: { "deviceId/id": record }, settings: { revision, updatedAt, device, settings } }
const db = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { devices: {}, records: {} };
db.settings ??= { revision: 0, settings: null }; // 舊版存的檔案沒有這一項
function save() {
  writeFileSync(FILE + '.tmp', JSON.stringify(db));
  renameSync(FILE + '.tmp', FILE); // 寫到一半當機也不會弄壞原檔
}

const hash = (s) => createHash('sha256').update(s).digest();
const fail = (status, error, message) => Object.assign(new Error(message), { status, error });
const validId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s);

async function readBody(req) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 1024 * 1024) throw fail(413, 'TOO_LARGE', 'Request body is larger than 1 MB');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw fail(400, 'INVALID_REQUEST', 'Body is not valid JSON'); }
}

// 設定的內容原封不動存取，不解讀
async function handleSettings(req) {
  if (req.method === 'GET') return db.settings;
  if (req.method === 'POST') {
    const { device, baseRevision, settings } = (await readBody(req)) || {};
    if (!validId(device?.id) || typeof device.name !== 'string' || !device.name.trim()) throw fail(400, 'INVALID_REQUEST', 'device is invalid');
    if (!Number.isSafeInteger(baseRevision) || baseRevision < 0) throw fail(400, 'INVALID_REQUEST', 'baseRevision is invalid');
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw fail(400, 'INVALID_REQUEST', 'settings is not an object');
    if (baseRevision !== db.settings.revision) throw fail(409, 'CONFLICT', 'The settings on the server have changed');
    db.settings = { revision: baseRevision + 1, updatedAt: Date.now(), device: { id: device.id, name: device.name.trim() }, settings };
    save();
    return { revision: db.settings.revision, updatedAt: db.settings.updatedAt };
  }
  if (req.method === 'DELETE') {
    const deleted = db.settings.settings ? 1 : 0;
    // 版本號不倒退，別台的舊版本號才不會又對得上
    if (deleted) { db.settings = { revision: db.settings.revision + 1, settings: null }; save(); }
    return { deleted };
  }
  throw fail(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
}

async function handle(req) {
  const url = new URL(req.url, 'http://localhost');
  const given = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.authorization || '')?.[1] || '';
  if (!timingSafeEqual(hash(given), hash(TOKEN))) throw fail(401, 'UNAUTHORIZED', 'Invalid token');

  if (req.method === 'GET' && url.pathname === '/v1/info') {
    return { protocol: 'shinkansen-usage', version: 1, features: ['query', 'delete', 'settings'], maxRecords: 500 };
  }
  if (url.pathname === '/v1/settings') return handleSettings(req);
  if (url.pathname !== '/v1/usage') throw fail(404, 'NOT_FOUND', 'Not found');

  if (req.method === 'POST') {
    const { device, records } = (await readBody(req)) || {};
    if (!validId(device?.id) || typeof device.name !== 'string' || !device.name.trim()) throw fail(400, 'INVALID_REQUEST', 'device is invalid');
    if (!Array.isArray(records)) throw fail(400, 'INVALID_REQUEST', 'records is not an array');
    if (records.length > 500) throw fail(413, 'TOO_LARGE', 'At most 500 records per request');
    for (const r of records) {
      if (!validId(r?.id) || !(r.revision >= 1) || !(r.timestamp >= 0)) throw fail(400, 'INVALID_REQUEST', 'record is invalid');
    }
    db.devices[device.id] = { id: device.id, name: device.name.trim(), lastUploadAt: Date.now() };
    for (const r of records) {
      const key = `${device.id}/${r.id}`;
      if (!db.records[key] || r.revision >= db.records[key].revision) db.records[key] = { ...r, deviceId: device.id };
    }
    save();
    return { accepted: records.length };
  }

  const device = url.searchParams.get('device');
  if (req.method === 'GET') {
    const from = Number(url.searchParams.get('from') || 0);
    const to = Number(url.searchParams.get('to') || Infinity);
    const limit = Math.min(Number(url.searchParams.get('limit')) || 1000, 1000);
    const cursor = url.searchParams.get('cursor');
    const keyOf = (r) => `${r.timestamp}.${r.deviceId}.${r.id}`;
    // 由新到舊；同時間再依裝置與 id，翻頁才不會漏
    const after = (a, b) => b.timestamp - a.timestamp || (a.deviceId < b.deviceId ? -1 : a.deviceId > b.deviceId ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    let list = Object.values(db.records)
      .filter((r) => r.timestamp >= from && r.timestamp <= to && (!device || r.deviceId === device)).sort(after);
    if (cursor) {
      const [timestamp, deviceId, id] = cursor.split('.');
      list = list.filter((r) => after(r, { timestamp: Number(timestamp), deviceId, id }) > 0);
    }
    const page = list.slice(0, limit);
    return { devices: Object.values(db.devices), records: page, nextCursor: list.length > limit ? keyOf(page.at(-1)) : null };
  }
  if (req.method === 'DELETE') {
    if (!device && url.searchParams.get('all') !== 'true') throw fail(400, 'INVALID_REQUEST', 'Pass device=<id> or all=true');
    let deleted = 0;
    for (const [k, r] of Object.entries(db.records)) if (!device || r.deviceId === device) { delete db.records[k]; deleted++; }
    for (const id of Object.keys(db.devices)) if (!device || id === device) delete db.devices[id];
    save();
    return { deleted };
  }
  throw fail(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
}

createServer(async (req, res) => {
  const headers = {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  };
  if (req.method === 'OPTIONS') { res.writeHead(204, headers).end(); return; }
  try {
    const body = JSON.stringify(await handle(req));
    res.writeHead(200, headers).end(body);
  } catch (e) {
    if (!e.status) console.error(e);
    res.writeHead(e.status || 500, headers).end(JSON.stringify({ error: e.error || 'INTERNAL', message: e.status ? e.message : 'Internal error' }));
  }
}).listen(PORT, () => console.log(`Shinkansen usage server: http://localhost:${PORT}`));
