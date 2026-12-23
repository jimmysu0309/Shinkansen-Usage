// Shinkansen 用量伺服器：實作 docs/API.md 的端點，加上一頁用量網頁（src/page.ts）。
// 一個伺服器＝一個人用，所有裝置共用同一組 token（secret USAGE_TOKEN）。

import { page, script } from './page';

export interface Env {
  DB: D1Database;
  USAGE_TOKEN?: string;
}

const MIN_TOKEN = 16;
const MAX_RECORDS = 500;
const MAX_BODY = 1024 * 1024;
const MAX_LIMIT = 1000;

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
const bad = (message: string) => new ApiError(400, 'INVALID_REQUEST', message);

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

// ---- 資料表 ----
// 第一次收到請求時自動建表，部署時不必另外跑 migration。
// data 存整筆紀錄的 JSON；查詢條件用得到的才拉成欄位。
// WITHOUT ROWID：主鍵就是資料本身的順序，少一份索引（免費方案的寫入額度連索引一起算）
let schemaReady: Promise<unknown> | null = null;
function ensureSchema(env: Env): Promise<unknown> {
  schemaReady ??= env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, last_upload_at INTEGER NOT NULL) WITHOUT ROWID`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS usage (
      device_id TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, ts INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY (device_id, id)) WITHOUT ROWID`),
    // 只有一列。刪除時留著 revision（data 變 NULL），版本號才不會倒退、讓別台的舊版本號又對得上
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), revision INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      device_id TEXT, device_name TEXT, data TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS usage_ts ON usage (ts DESC, device_id, id)'),
  ]).catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

// ---- 認證 ----
async function sha256(s: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
}

async function authorize(req: Request, env: Env): Promise<void> {
  const expected = env.USAGE_TOKEN?.trim() ?? '';
  if (expected.length < MIN_TOKEN) {
    throw new ApiError(503, 'NOT_CONFIGURED', `USAGE_TOKEN is missing or shorter than ${MIN_TOKEN} characters`);
  }
  const given = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.get('Authorization') ?? '')?.[1] ?? '';
  // 先雜湊再比：兩邊長度固定，比對時間不透露 token 內容
  if (!crypto.subtle.timingSafeEqual(await sha256(given), await sha256(expected))) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid token');
  }
}

// ---- 紀錄驗證 ----
const STRINGS: Record<string, number> = { engine: 64, model: 256, source: 64, domain: 255, url: 4096, title: 1024 };
const NUMBERS = ['inputTokens', 'outputTokens', 'cachedTokens', 'billedInputTokens', 'billedCostUSD',
  'characters', 'segments', 'cacheHits', 'durationMs'];

type Row = { id: string; revision: number; ts: number; data: string };

function isId(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
}

// 不認得的欄位丟掉：新版 Shinkansen 多送欄位時，舊伺服器照樣收
function toRow(r: unknown, i: number): Row {
  if (!r || typeof r !== 'object') throw bad(`records[${i}] is not an object`);
  const v = r as Record<string, unknown>;
  if (!isId(v.id)) throw bad(`records[${i}].id is invalid`);
  if (!Number.isSafeInteger(v.revision) || (v.revision as number) < 1) throw bad(`records[${i}].revision is invalid`);
  if (!Number.isSafeInteger(v.timestamp) || (v.timestamp as number) < 0) throw bad(`records[${i}].timestamp is invalid`);
  const out: Record<string, unknown> = { id: v.id, revision: v.revision, timestamp: v.timestamp };
  for (const [k, max] of Object.entries(STRINGS)) {
    if (v[k] == null) continue;
    if (typeof v[k] !== 'string') throw bad(`records[${i}].${k} is not a string`);
    out[k] = v[k].slice(0, max);
  }
  for (const k of NUMBERS) {
    if (v[k] == null) continue;
    if (typeof v[k] !== 'number' || !Number.isFinite(v[k]) || v[k] < 0) throw bad(`records[${i}].${k} is invalid`);
    out[k] = v[k];
  }
  return { id: v.id, revision: v.revision as number, ts: v.timestamp as number, data: JSON.stringify(out) };
}

// ---- 端點 ----
async function readBody(req: Request): Promise<{ body: any; device: { id: string; name: string } }> {
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > MAX_BODY) throw new ApiError(413, 'TOO_LARGE', 'Request body is larger than 1 MB');
  let body: any;
  try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw bad('Body is not valid JSON'); }
  const device = body?.device;
  if (!isId(device?.id)) throw bad('device.id is invalid');
  if (typeof device.name !== 'string' || !device.name.trim()) throw bad('device.name is required');
  return { body, device: { id: device.id, name: device.name.trim().slice(0, 64) } };
}

async function upload(req: Request, env: Env): Promise<Response> {
  const { body, device } = await readBody(req);
  if (!Array.isArray(body.records)) throw bad('records is not an array');
  if (body.records.length > MAX_RECORDS) throw new ApiError(413, 'TOO_LARGE', `At most ${MAX_RECORDS} records per request`);
  // 同一批裡同一個 id 出現兩次時留 revision 較大的
  const rows = new Map<string, Row>();
  body.records.forEach((r: unknown, i: number) => {
    const row = toRow(r, i);
    const prev = rows.get(row.id);
    if (!prev || row.revision >= prev.revision) rows.set(row.id, row);
  });

  // 整批用一個 JSON 參數一次寫入：免費方案每個請求最多 50 個查詢，不能一筆一個。
  // revision 較舊的不蓋：重試的舊請求可能比新的晚到
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO devices (id, name, last_upload_at) VALUES (?1, ?2, ?3)
      ON CONFLICT (id) DO UPDATE SET name = excluded.name, last_upload_at = excluded.last_upload_at`)
      .bind(device.id, device.name, Date.now()),
    env.DB.prepare(`INSERT INTO usage (device_id, id, revision, ts, data)
      SELECT ?1, value ->> 'id', value ->> 'revision', value ->> 'ts', value ->> 'data' FROM json_each(?2) WHERE true
      ON CONFLICT (device_id, id) DO UPDATE SET revision = excluded.revision, ts = excluded.ts, data = excluded.data
      WHERE excluded.revision >= usage.revision`)
      .bind(device.id, JSON.stringify([...rows.values()])),
  ]);
  return json({ accepted: body.records.length });
}

function intParam(q: URLSearchParams, name: string, fallback: number): number {
  const s = q.get(name);
  if (s === null || s === '') return fallback;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < 0) throw bad(`${name} is invalid`);
  return n;
}

async function query(url: URL, env: Env): Promise<Response> {
  const q = url.searchParams;
  const from = intParam(q, 'from', 0);
  const to = intParam(q, 'to', Number.MAX_SAFE_INTEGER);
  const limit = Math.min(Math.max(intParam(q, 'limit', MAX_LIMIT), 1), MAX_LIMIT);
  const where = ['ts >= ?', 'ts <= ?'];
  const args: (string | number)[] = [from, to];
  const device = q.get('device');
  if (device) { where.push('device_id = ?'); args.push(device); }
  const cursor = q.get('cursor');
  if (cursor) {
    const m = /^(\d{1,16})\.([A-Za-z0-9_-]{1,64})\.([A-Za-z0-9_-]{1,64})$/.exec(cursor);
    if (!m) throw bad('cursor is invalid');
    // 排序是 ts 由新到舊、同時間再依 device_id、id 由小到大
    where.push('ts <= ? AND (ts < ? OR (device_id, id) > (?, ?))');
    args.push(Number(m[1]), Number(m[1]), m[2], m[3]);
  }
  const [rows, devices] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT device_id, id, ts, data FROM usage WHERE ${where.join(' AND ')}
      ORDER BY ts DESC, device_id, id LIMIT ?`).bind(...args, limit + 1),
    env.DB.prepare('SELECT id, name, last_upload_at AS lastUploadAt FROM devices ORDER BY name, id'),
  ]);
  const list = rows.results.slice(0, limit);
  const last = list.at(-1);
  return json({
    devices: devices.results,
    records: list.map((r) => ({ ...JSON.parse(r.data), deviceId: r.device_id })),
    nextCursor: rows.results.length > limit && last ? `${last.ts}.${last.device_id}.${last.id}` : null,
  });
}

async function remove(url: URL, env: Env): Promise<Response> {
  const device = url.searchParams.get('device');
  if (device) {
    const [r] = await env.DB.batch([
      env.DB.prepare('DELETE FROM usage WHERE device_id = ?').bind(device),
      env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(device),
    ]);
    return json({ deleted: r.meta.changes });
  }
  if (url.searchParams.get('all') !== 'true') throw bad('Pass device=<id> or all=true');
  const [r] = await env.DB.batch([env.DB.prepare('DELETE FROM usage'), env.DB.prepare('DELETE FROM devices')]);
  return json({ deleted: r.meta.changes });
}

// ---- 設定 ----
// 內容原封不動存取，不解讀：設定有哪些項目是 Shinkansen 的事，伺服器不必跟著改版
async function getSettings(env: Env): Promise<Response> {
  const r = await env.DB.prepare('SELECT revision, updated_at, device_id, device_name, data FROM settings WHERE id = 1').first<any>();
  if (!r?.data) return json({ revision: r?.revision ?? 0, settings: null });
  return json({ revision: r.revision, updatedAt: r.updated_at, device: { id: r.device_id, name: r.device_name }, settings: JSON.parse(r.data) });
}

async function saveSettings(req: Request, env: Env): Promise<Response> {
  const { body, device } = await readBody(req);
  const { baseRevision, settings } = body;
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 0) throw bad('baseRevision is invalid');
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw bad('settings is not an object');
  const updatedAt = Date.now();
  // 比對版本與寫入是同一個查詢：兩台同時存時只有一台會成功
  const r = await env.DB.prepare(`INSERT INTO settings (id, revision, updated_at, device_id, device_name, data)
    SELECT 1, ?1 + 1, ?2, ?3, ?4, ?5 WHERE ?1 = COALESCE((SELECT revision FROM settings WHERE id = 1), 0)
    ON CONFLICT (id) DO UPDATE SET revision = excluded.revision, updated_at = excluded.updated_at,
      device_id = excluded.device_id, device_name = excluded.device_name, data = excluded.data
    RETURNING revision`)
    .bind(baseRevision, updatedAt, device.id, device.name, JSON.stringify(settings)).first<{ revision: number }>();
  if (!r) throw new ApiError(409, 'CONFLICT', 'The settings on the server have changed');
  return json({ revision: r.revision, updatedAt });
}

async function removeSettings(env: Env): Promise<Response> {
  const r = await env.DB.prepare(`UPDATE settings SET revision = revision + 1, updated_at = ?1, device_id = NULL, device_name = NULL, data = NULL
    WHERE id = 1 AND data IS NOT NULL`).bind(Date.now()).run();
  return json({ deleted: r.meta.changes });
}

// 用量網頁顯示台幣時用的匯率。不屬於 API 規格，只給自己的網頁用。
// 由伺服器去抓：網頁就不必連到別的網站，CSP 維持只能連自己。
async function exchangeRate(): Promise<Response> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(4000), cf: { cacheTtl: 43200, cacheEverything: true } });
    const rate = Number(((await r.json()) as any)?.rates?.TWD);
    if (r.ok && Number.isFinite(rate) && rate > 0) return json({ rate });
  } catch (e) { console.warn('[shinkansen-usage] exchange rate', e); }
  throw new ApiError(502, 'RATE_UNAVAILABLE', 'Could not get the exchange rate');
}

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === '/' && req.method === 'GET') return page();
  if (url.pathname === '/app.js' && req.method === 'GET') return script();
  if (url.pathname === '/rate' && req.method === 'GET') {
    await authorize(req, env);
    return exchangeRate();
  }
  if (!url.pathname.startsWith('/v1/')) throw new ApiError(404, 'NOT_FOUND', 'Not found');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  await authorize(req, env);
  const key = `${req.method} ${url.pathname}`;
  if (key === 'GET /v1/info') {
    return json({ protocol: 'shinkansen-usage', version: 1, features: ['query', 'delete', 'settings'], maxRecords: MAX_RECORDS });
  }
  if (!['/v1/usage', '/v1/settings'].includes(url.pathname)) throw new ApiError(404, 'NOT_FOUND', 'Not found');
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  await ensureSchema(env);
  if (url.pathname === '/v1/settings') {
    if (req.method === 'POST') return saveSettings(req, env);
    return req.method === 'GET' ? getSettings(env) : removeSettings(env);
  }
  if (req.method === 'POST') return upload(req, env);
  return req.method === 'GET' ? query(url, env) : remove(url, env);
}

export default {
  async fetch(req, env): Promise<Response> {
    try {
      return await route(req, env);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.code, message: e.message }, e.status);
      console.error('[shinkansen-usage]', req.method, new URL(req.url).pathname, e);
      return json({ error: 'INTERNAL', message: 'Internal error' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
