// 驗：伺服器自己的規則——未設定 token、輸入驗證、上限、500 筆一次寫入、CORS、網頁的安全標頭。
// 不驗：API 的一般行為（上傳、重送、查詢、翻頁、刪除由 tools/check-server.mjs 對真的伺服器跑）、網頁畫面。

import { env, exports } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index';

const TOKEN = 'test-token-0123456789';
const call = (path: string, init: RequestInit = {}, token: string | null = TOKEN) => (exports as any).default.fetch(
  new Request(`https://usage.test${path}`, { ...init, headers: token ? { Authorization: `Bearer ${token}` } : {} })) as Promise<Response>;
const post = (body: unknown) => call('/v1/usage', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const rec = (id: string, over = {}) => ({ id, revision: 1, timestamp: 1000, model: 'm', billedCostUSD: 0.1, ...over });
const device = { id: 'd1', name: 'Mac' };

describe('設定與認證', () => {
  it('沒設 token 或太短：一律 503，不會變成任何人都能進', async () => {
    for (const USAGE_TOKEN of [undefined, '', 'short']) {
      const r = await worker.fetch(new Request('https://usage.test/v1/info', { headers: { Authorization: `Bearer ${USAGE_TOKEN ?? ''}` } }) as any, { ...(env as any), USAGE_TOKEN });
      expect(r.status).toBe(503);
    }
  });
  it('讀、寫、刪都要 token', async () => {
    for (const method of ['GET', 'POST', 'DELETE']) expect((await call('/v1/usage?all=true', { method }, 'nope')).status).toBe(401);
  });
  it('CORS 預檢不用 token', async () => {
    const r = await call('/v1/usage', { method: 'OPTIONS' }, null);
    expect(r.status).toBe(204);
    expect(r.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });
});

describe('上傳', () => {
  it('一次 500 筆，超過就 413', async () => {
    const many = Array.from({ length: 500 }, (_, i) => rec(`r${i}`));
    expect((await post({ device: { id: 'bulk', name: 'Bulk' }, records: many })).status).toBe(200);
    const got: any = await (await call('/v1/usage?device=bulk')).json();
    expect(got.records).toHaveLength(500);
    expect((await post({ device, records: [...many, rec('x')] })).status).toBe(413);
  });
  it('同一批重複的 id 留 revision 大的', async () => {
    await post({ device: { id: 'dup', name: 'Dup' }, records: [rec('a', { revision: 2, billedCostUSD: 2 }), rec('a', { billedCostUSD: 1 })] });
    const got: any = await (await call('/v1/usage?device=dup')).json();
    expect(got.records.map((r: any) => r.billedCostUSD)).toEqual([2]);
  });
  it('不合格的內容 400，而且整批都不寫入', async () => {
    const cases: unknown[] = ['{', null, { records: [] }, { device: { id: 'a/b', name: 'x' }, records: [] }, { device: { id: 'bad', name: ' ' }, records: [] }, { device, records: {} },
      ...[{ id: '' }, { revision: 0 }, { revision: 1.5 }, { timestamp: -1 }, { timestamp: '1' }, { billedCostUSD: -1 }, { billedCostUSD: '1' }, { model: 3 }]
        .map((over) => ({ device: { id: 'bad', name: 'Bad' }, records: [rec('ok'), rec('z', over)] }))];
    for (const c of cases) expect((await post(typeof c === 'string' ? c : JSON.stringify(c))).status, JSON.stringify(c)).toBe(400);
    expect(((await (await call('/v1/usage?device=bad')).json()) as any).records).toEqual([]);
  });
  it('單引號與中文原樣存取', async () => {
    await post({ device: { id: 'txt', name: "Jimmy's 筆電" }, records: [rec('a', { title: `'); DROP TABLE usage;-- 「引號」"` })] });
    const got: any = await (await call('/v1/usage?device=txt')).json();
    expect(got.records[0].title).toBe(`'); DROP TABLE usage;-- 「引號」"`);
    expect(got.devices.find((d: any) => d.id === 'txt').name).toBe("Jimmy's 筆電");
  });
});

describe('設定', () => {
  const put = (body: unknown) => call('/v1/settings', { method: 'POST', body: JSON.stringify(body) });
  const get = async () => (await call('/v1/settings')).json() as Promise<any>;
  it('讀、寫、刪都要 token', async () => {
    for (const method of ['GET', 'POST', 'DELETE']) expect((await call('/v1/settings', { method }, 'nope')).status).toBe(401);
  });
  it('同時存只有一台成功；刪除後版本號不倒退，也不影響用量紀錄', async () => {
    expect(await get()).toEqual({ revision: 0, settings: null });
    const both = await Promise.all(['a', 'b'].map((v) => put({ device, baseRevision: 0, settings: { v } })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    await post({ device: { id: 'keep', name: 'Keep' }, records: [rec('a')] });
    expect(await (await call('/v1/settings', { method: 'DELETE' })).json()).toEqual({ deleted: 1 });
    expect(await get()).toEqual({ revision: 2, settings: null });
    expect((await put({ device, baseRevision: 1, settings: {} })).status).toBe(409);
    expect(((await (await call('/v1/usage?device=keep')).json()) as any).records).toHaveLength(1);
  });
  it('刪除全部用量不會動到設定', async () => {
    const { revision } = await get();
    await put({ device, baseRevision: revision, settings: { keep: true } });
    await call('/v1/usage?all=true', { method: 'DELETE' });
    expect((await get()).settings).toEqual({ keep: true });
  });
  it('不合格的內容 400；大小以位元組計算，超過 1 MB 回 413', async () => {
    for (const c of [null, { settings: {} }, { device, settings: {} }, { device, baseRevision: -1, settings: {} }, { device, baseRevision: 0 }, { device, baseRevision: 0, settings: 'x' }]) {
      expect((await put(c)).status, JSON.stringify(c)).toBe(400);
    }
    expect((await put({ device, baseRevision: 0, settings: { t: '字'.repeat(400_000) } })).status).toBe(413);
  });
});

describe('匯率', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const rate = () => worker.fetch(new Request('https://usage.test/rate', { headers: { Authorization: `Bearer ${TOKEN}` } }) as any, env as any);
  it('要 token；回傳美元兌台幣', async () => {
    expect((await call('/rate', {}, null)).status).toBe(401);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ rates: { TWD: 30.5 } }));
    expect(await (await rate()).json()).toEqual({ rate: 30.5 });
  });
  it('抓不到或內容不對：502，不回假的匯率', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    expect((await rate()).status).toBe(502);
    f.mockResolvedValue(Response.json({ rates: {} }));
    expect((await rate()).status).toBe(502);
  });
});

describe('查詢與網頁', () => {
  it('參數不合格 400', async () => {
    for (const q of ['from=x', 'to=-1', 'limit=1.5', 'cursor=zzz']) expect((await call(`/v1/usage?${q}`)).status, q).toBe(400);
  });
  it('首頁不用登入、不含資料，帶 CSP', async () => {
    const r = await call('/', {}, null);
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect((await call('/app.js', {}, null)).headers.get('Content-Type')).toContain('javascript');
  });
});
