// 用量網頁：token 只存在這個分頁的 sessionStorage，資料由頁面自己呼叫 GET /v1/usage 取得。
// 畫面上的文字都用 textContent 放進去（標題、裝置名稱來自外部），不組 HTML 字串。

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shinkansen Usage</title>
<style>
:root { color-scheme: light dark; --fg: #1d1d1f; --sub: #6e6e73; --bg: #f5f5f7; --card: #fff; --line: #e3e3e6; --accent: #0066cc; --bad: #c9252d; }
@media (prefers-color-scheme: dark) { :root { --fg: #f5f5f7; --sub: #a1a1a6; --bg: #161617; --card: #232325; --line: #38383b; --accent: #4da3ff; --bad: #ff6961; } }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.5 system-ui, sans-serif; }
main { max-width: 860px; margin: 0 auto; padding: 28px 16px 64px; }
h1 { font-size: 22px; margin: 0 0 20px; }
h2 { font-size: 15px; margin: 28px 0 8px; }
form, .bar { display: flex; gap: 8px; flex-wrap: wrap; }
input, select, button { font: inherit; color: inherit; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); }
input { flex: 1; min-width: 180px; }
button { cursor: pointer; }
button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
button.del { height: 28px; padding: 0 10px; font-size: 13px; color: var(--bad); }
.total { margin: 24px 0 4px; font-size: 40px; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.2; }
.sub { color: var(--sub); }
.err { color: var(--bad); }
.scroll { overflow-x: auto; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
table { width: 100%; border-collapse: collapse; }
td, th { padding: 8px 12px; text-align: left; border-top: 1px solid var(--line); white-space: nowrap; }
tr:first-child th { border-top: 0; }
th { font-size: 13px; font-weight: 500; color: var(--sub); }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.name { white-space: normal; overflow-wrap: anywhere; min-width: 140px; }
</style>
</head>
<body>
<main>
<h1>Shinkansen Usage</h1>
<form id="login"><input id="token" type="password" autocomplete="current-password"><button class="primary" id="open"></button></form>
<p id="msg" role="status"></p>
<div id="app" hidden>
  <div class="bar"><select id="range"></select><button id="reload"></button><button id="logout"></button></div>
  <div class="total" id="total"></div>
  <div class="sub" id="summary"></div>
  <h2 id="h-device"></h2><div class="scroll"><table id="t-device"></table></div>
  <h2 id="h-model"></h2><div class="scroll"><table id="t-model"></table></div>
  <h2 id="h-day"></h2><div class="scroll"><table id="t-day"></table></div>
</div>
</main>
<script src="/app.js"></script>
</body>
</html>`;

const JS = `(() => {
const zh = /^zh\\b/i.test(navigator.language);
const T = zh ? {
  token: '存取 token', open: '開啟', reload: '重新載入', logout: '登出', month: '本月', d7: '最近 7 天', d30: '最近 30 天', all: '全部',
  device: '裝置', model: '模型', day: '日期', cost: '費用（USD）', tokens: '計費 Tokens', count: '翻譯次數', last: '最後上傳', del: '刪除',
  loading: '載入中⋯', bad: 'token 不正確', fail: '載入失敗：', empty: '這段期間沒有紀錄',
  sum: (n, t) => n + ' 次翻譯，' + t + ' 計費 Tokens',
  confirm: (n) => '要從伺服器刪除「' + n + '」的所有用量紀錄嗎？此操作無法復原。',
} : {
  token: 'Access token', open: 'Open', reload: 'Reload', logout: 'Log out', month: 'This month', d7: 'Last 7 days', d30: 'Last 30 days', all: 'All time',
  device: 'Device', model: 'Model', day: 'Date', cost: 'Cost (USD)', tokens: 'Billed tokens', count: 'Translations', last: 'Last upload', del: 'Delete',
  loading: 'Loading…', bad: 'Wrong token', fail: 'Could not load: ', empty: 'No records in this period',
  sum: (n, t) => n + ' translations, ' + t + ' billed tokens',
  confirm: (n) => 'Delete all usage records of "' + n + '" from the server? This cannot be undone.',
};
const $ = (id) => document.getElementById(id);
document.documentElement.lang = zh ? 'zh-Hant' : 'en';
$('token').placeholder = T.token; $('token').setAttribute('aria-label', T.token);
$('open').textContent = T.open; $('reload').textContent = T.reload; $('logout').textContent = T.logout;
$('h-device').textContent = T.device; $('h-model').textContent = T.model; $('h-day').textContent = T.day;
$('range').setAttribute('aria-label', T.day);
for (const k of ['month', 'd7', 'd30', 'all']) $('range').add(new Option(T[k], k));

const KEY = 'shinkansen-usage-token';
let token = sessionStorage.getItem(KEY) || '';
let seq = 0;

async function api(path, method) {
  const r = await fetch(path, { method: method || 'GET', headers: { Authorization: 'Bearer ' + token } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(b.message || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return b;
}
function since(k) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (k === 'all') return 0;
  if (k === 'month') d.setDate(1); else d.setDate(d.getDate() - (k === 'd7' ? 6 : 29));
  return d.getTime();
}
const money = (n) => '$' + n.toFixed(n < 1 ? 4 : 2);
const compact = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
const dayOf = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function group(records, keyOf) {
  const m = new Map();
  for (const r of records) {
    const k = keyOf(r); let g = m.get(k);
    if (!g) m.set(k, g = { key: k, cost: 0, tokens: 0, count: 0 });
    g.cost += r.billedCostUSD || 0; g.tokens += (r.billedInputTokens || 0) + (r.outputTokens || 0); g.count++;
  }
  return m;
}
function cell(tag, text, cls) { const c = document.createElement(tag); c.textContent = text; if (cls) c.className = cls; return c; }
function table(el, head, rows, extra) {
  el.replaceChildren();
  const h = el.insertRow();
  h.append(cell('th', head), cell('th', T.cost, 'num'), cell('th', T.tokens, 'num'), cell('th', T.count, 'num'));
  if (extra) h.append(cell('th', T.last), cell('th', ''));
  for (const g of rows) {
    const tr = el.insertRow();
    tr.append(cell('td', g.name || g.key, 'name'), cell('td', money(g.cost), 'num'), cell('td', compact(g.tokens), 'num'), cell('td', String(g.count), 'num'));
    if (extra) extra(tr, g);
  }
}

async function load() {
  const mine = ++seq;
  $('msg').className = 'sub'; $('msg').textContent = T.loading;
  try {
    const records = []; let devices = [], cursor = '';
    do {
      const b = await api('/v1/usage?from=' + since($('range').value) + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
      if (mine !== seq) return;
      records.push(...b.records); devices = b.devices; cursor = b.nextCursor;
    } while (cursor);
    sessionStorage.setItem(KEY, token);
    $('login').hidden = true; $('app').hidden = false;
    $('msg').textContent = records.length ? '' : T.empty;
    const total = group(records, () => '').get('') || { cost: 0, tokens: 0, count: 0 };
    $('total').textContent = money(total.cost);
    $('summary').textContent = T.sum(total.count, compact(total.tokens));
    const byDevice = group(records, (r) => r.deviceId);
    table($('t-device'), T.device, devices.map((d) => ({ cost: 0, tokens: 0, count: 0, ...byDevice.get(d.id), key: d.id, name: d.name, last: d.lastUploadAt }))
      .sort((a, b) => b.cost - a.cost), (tr, g) => {
      const btn = cell('button', T.del, 'del');
      btn.onclick = async () => {
        if (!confirm(T.confirm(g.name))) return;
        try { await api('/v1/usage?device=' + encodeURIComponent(g.key), 'DELETE'); load(); } catch (e) { fail(e); }
      };
      const td = cell('td', ''); td.append(btn);
      tr.append(cell('td', new Date(g.last).toLocaleString()), td);
    });
    table($('t-model'), T.model, [...group(records, (r) => r.model || '—').values()].sort((a, b) => b.cost - a.cost));
    table($('t-day'), T.day, [...group(records, (r) => dayOf(r.timestamp)).values()].sort((a, b) => a.key < b.key ? 1 : -1));
  } catch (e) { if (mine === seq) fail(e); }
}
function fail(e) {
  $('msg').className = 'err'; $('msg').textContent = e.status === 401 ? T.bad : T.fail + e.message;
  if (e.status === 401) logout();
}
function logout() { seq++; token = ''; sessionStorage.removeItem(KEY); $('token').value = ''; $('login').hidden = false; $('app').hidden = true; }

$('login').onsubmit = (e) => { e.preventDefault(); token = $('token').value.trim(); if (token) load(); };
$('range').onchange = load; $('reload').onclick = load;
$('logout').onclick = () => { logout(); $('msg').textContent = ''; };
if (token) load();
})();`;

const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-cache',
};

export const page = () => new Response(HTML, { headers: { ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' } });
export const script = () => new Response(JS, { headers: { ...SECURITY, 'Content-Type': 'text/javascript; charset=utf-8' } });
