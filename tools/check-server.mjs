// 檢查一台伺服器是否符合 docs/API.md。會用一個臨時裝置寫入幾筆測試資料，支援刪除的伺服器結束時會清掉。
//   USAGE_TOKEN=<token> node tools/check-server.mjs https://your-server.example
// 驗：認證、上傳、重送不重複、較舊的 revision 不蓋新的、未知欄位、查詢、裝置與時間篩選、翻頁、刪除、設定的存取與版本衝突。
// 伺服器上已經有設定時，會先讀出來，測完再存回去（版本號會增加）。沒有設定的伺服器測完會刪掉測試內容。
// 不驗：耐久性、大量資料、同時上傳。

import { randomUUID } from 'node:crypto';

const base = (process.argv[2] || '').replace(/\/+$/, '');
const token = process.env.USAGE_TOKEN;
if (!base || !token) { console.error('Usage: USAGE_TOKEN=<token> node tools/check-server.mjs <server URL>'); process.exit(2); }

let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || detail === undefined ? '' : `  ${JSON.stringify(detail)}`}`);
}
async function call(method, path, body, auth = `Bearer ${token}`) {
  const r = await fetch(base + path, {
    method, redirect: 'error',
    headers: { ...(auth ? { Authorization: auth } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}

const info = await call('GET', '/v1/info');
check('GET /v1/info', info.status === 200 && info.body?.protocol === 'shinkansen-usage' && info.body?.version === 1 && Array.isArray(info.body?.features), info);
if (failed) process.exit(1);
check('no token -> 401', (await call('GET', '/v1/info', null, null)).status === 401);
check('wrong token -> 401', (await call('GET', '/v1/info', null, 'Bearer wrong-token-000000')).status === 401);
const has = (f) => info.body.features.includes(f);

const device = { id: `check-${randomUUID()}`, name: 'check-server' };
const other = { id: `check-${randomUUID()}`, name: 'check-server 2' };
const t0 = Date.now() - 60_000;
const rec = (id, over) => ({ id, revision: 1, timestamp: t0, engine: 'gemini', model: 'test-model', domain: 'example.com', inputTokens: 10, outputTokens: 5, billedInputTokens: 10, billedCostUSD: 0.5, ...over });
const post = (d, records) => call('POST', '/v1/usage', { device: d, records });

try {
  const first = await post(device, [rec('a'), rec('b'), rec('c', { timestamp: t0 + 1000, futureField: { any: 1 } })]);
  check('upload (unknown fields ignored)', first.status === 200 && first.body?.accepted === 3, first);
  check('same records again', (await post(device, [rec('a'), rec('b')])).status === 200);
  check('higher revision', (await post(device, [rec('a', { revision: 3, billedCostUSD: 2 })])).status === 200);
  check('older revision is accepted', (await post(device, [rec('a', { revision: 2, billedCostUSD: 1 })])).status === 200);
  check('same id from another device', (await post(other, [rec('a')])).status === 200);
  check('empty batch', (await post(device, [])).status === 200);
  const invalid = await post(device, [{ revision: 1 }]);
  check('invalid record -> 400', invalid.status === 400, invalid);

  if (has('query')) {
    const get = (q) => call('GET', `/v1/usage?${new URLSearchParams(q)}`);
    const mine = (await get({ device: device.id })).body;
    const a = mine?.records?.filter((r) => r.id === 'a') ?? [];
    check('no duplicates after resending', mine?.records?.length === 3, mine?.records);
    check('newest revision wins', a.length === 1 && a[0].billedCostUSD === 2, a);
    check('records carry deviceId', mine?.records?.every((r) => r.deviceId === device.id));
    check('newest first', mine?.records?.[0]?.id === 'c', mine?.records);
    check('devices are listed', [device, other].every((d) => mine?.devices?.some((x) => x.id === d.id && x.name === d.name)), mine?.devices);
    const range = (await get({ device: device.id, from: t0 + 1, to: t0 + 1000 })).body;
    check('from / to are inclusive', range?.records?.length === 1 && range.records[0].id === 'c', range?.records);
    const seen = []; let cursor = null, rounds = 0;
    do {
      const p = (await get({ from: t0, to: t0 + 1000, limit: 1, ...(cursor ? { cursor } : {}) })).body;
      seen.push(...(p?.records ?? []).filter((r) => [device.id, other.id].includes(r.deviceId)).map((r) => `${r.deviceId}/${r.id}`));
      cursor = p?.nextCursor ?? null;
    } while (cursor && ++rounds < 200);
    check('paging returns every record once', seen.length === 4 && new Set(seen).size === 4, seen);
  } else console.log('SKIP  query (not in features)');
} finally {
  if (has('delete')) {
    check('delete without a target -> 400', (await call('DELETE', '/v1/usage')).status === 400);
    const d = await call('DELETE', `/v1/usage?device=${device.id}`);
    check('delete one device', d.status === 200 && d.body?.deleted === 3, d);
    if (has('query')) {
      const left = (await call('GET', `/v1/usage?device=${other.id}`)).body;
      check('other devices are kept', left?.records?.length === 1, left?.records);
    }
    await call('DELETE', `/v1/usage?device=${other.id}`);
  } else console.log(`NOTE  test records of ${device.id} and ${other.id} were left on the server (delete is not supported)`);
}
if (has('settings')) {
  const get = async () => (await call('GET', '/v1/settings')).body;
  const put = (baseRevision, settings, d = device) => call('POST', '/v1/settings', { device: d, baseRevision, settings });
  const before = await get();
  check('GET /v1/settings', Number.isInteger(before?.revision) && 'settings' in before, before && { revision: before.revision });
  if (Number.isInteger(before?.revision)) {
    try {
      const sample = { targetLanguage: 'ja', nested: { text: '「引號」\'"', list: [1, null] }, unset: null };
      const saved = await put(before.revision, sample);
      check('save settings', saved.status === 200 && saved.body?.revision > before.revision, saved);
      const got = await get();
      check('settings come back unchanged', JSON.stringify(got?.settings) === JSON.stringify(sample) && got.revision === saved.body?.revision && got.updatedAt > 0
        && got.device?.id === device.id && got.device?.name === device.name, got);
      const stale = await put(before.revision, { targetLanguage: 'ko' }, other);
      check('old baseRevision -> 409', stale.status === 409, stale);
      check('a rejected save changes nothing', (await get())?.settings?.targetLanguage === 'ja');
      check('settings that are not an object -> 400', (await put(got?.revision, [])).status === 400);
    } finally {
      const now = (await get())?.revision;
      if (before.settings) check('original settings restored', (await put(now, before.settings, before.device)).status === 200);
      else {
        check('delete settings', (await call('DELETE', '/v1/settings')).body?.deleted === 1);
        const after = await get();
        check('no settings after deleting, revision does not go back', after?.settings === null && after.revision >= now, after);
      }
    }
  }
} else console.log('SKIP  settings (not in features)');
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
