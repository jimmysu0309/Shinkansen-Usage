// 用量網頁的程式（/app.js）。一次把期間內的紀錄全部讀回來，篩選、彙總、圖表、表格與 CSV 都由同一份
// 篩選結果算出，數字才會一致。畫面上的外部文字（標題、裝置名稱）一律用 textContent，不組 HTML 字串。
// 這是 String.raw 樣板字串：裡面不可用反引號與 ${ }。

export const JS = String.raw`(() => {
const zh = /^zh\b/i.test(navigator.language);
// 跟 Shinkansen 一樣：只有繁體中文介面提供台幣，其他語言固定美元
const canTwd = zh && !/hans|-(cn|sg)\b/i.test(navigator.language);
const T = zh ? {
  token: '存取 token', open: '開啟', reload: '重新載入', logout: '登出',
  month: '本月', d7: '最近 7 天', d30: '最近 30 天', all: '全部', custom: '自訂期間', range: '期間',
  from: '從', to: '到', hour: '小時', minute: '分鐘', now: '現在時間', nowTitle: '把「到」設為現在時間',
  gDay: '日', gWeek: '週', gMonth: '月', gran: '統計單位', currency: '幣別',
  search: '搜尋標題、網址或網域⋯', allModels: '全部模型', allDevices: '全部裝置',
  cost: '費用', total: '累計費用', tokens: '計費 Tokens', count: '翻譯次數', topModel: '最常用模型',
  device: '裝置', model: '模型', day: '日期', week: '週（週一起算）', monthCol: '月份', last: '最後上傳', del: '刪除',
  share: '費用占比', purpose: '用途', noSite: '（沒有網站）', forecast: '本月預估費用', forecastHow: '照本月目前的每日平均推算',
  prevIs: (v, p) => '上期 ' + v + (p ? '（' + p + '）' : ''), compare: (a, b) => '上期：' + a + ' 到 ' + b,
  purposes: { '': '網頁', 'youtube-subtitle': 'YouTube 字幕', 'youtube-title': 'YouTube 標題', 'youtube-description': 'YouTube 說明', 'youtube-comment': 'YouTube 留言', 'drive-subtitle': 'Google Drive 字幕', 'x-subtitle': 'X 字幕', 'translate-doc': '文件', glossary: '術語表', scan: '文件一致性掃描', 'instapaper-summary': 'Instapaper 摘要' },
  detail: '翻譯明細', time: '時間', site: '網站', untitled: '（無標題）', glossary: '術語表', hit: ' 快取', chars: ' 字元',
  prev: '上一頁', next: '下一頁', csv: '匯出 CSV', delAll: '刪除全部紀錄',
  page: (p, n, c) => '第 ' + p + ' / ' + n + ' 頁（' + c + ' 筆）',
  loading: '載入中⋯', loaded: (n) => '載入中⋯（' + n + ' 筆）', bad: 'token 不正確', fail: '載入失敗：', empty: '這段期間沒有紀錄', noMatch: '沒有符合篩選條件的紀錄',
  rate: (r) => '匯率 1 USD = ' + r + ' TWD，來源：', rateFail: (r) => '抓不到最新匯率，暫用 1 USD = ' + r + ' TWD',
  confirm: (n) => '要從伺服器刪除「' + n + '」的所有用量紀錄嗎？此操作無法復原。',
  confirmAll: '要從伺服器刪除所有裝置的全部用量紀錄嗎？不限目前的期間與篩選條件，此操作無法復原。',
  delSettings: '刪除設定', settings: (n, t) => '伺服器上存放的 Shinkansen 設定：' + n + '，' + t,
  confirmSettings: '要刪除存放在伺服器上的 Shinkansen 設定嗎？各裝置目前的設定不受影響，但其他裝置之後無法再套用這份設定。此操作無法復原。',
  csvHead: ['時間', '網站標題', 'URL', '模型', '輸入 tokens', '輸出 tokens', '計費輸入 tokens', '費用（USD）', '段落數', '本地快取命中', '耗時（秒）', '裝置'],
} : {
  token: 'Access token', open: 'Open', reload: 'Reload', logout: 'Log out',
  month: 'This month', d7: 'Last 7 days', d30: 'Last 30 days', all: 'All time', custom: 'Custom', range: 'Period',
  from: 'From', to: 'To', hour: 'hour', minute: 'minute', now: 'Now', nowTitle: 'Set "To" to now',
  gDay: 'Day', gWeek: 'Week', gMonth: 'Month', gran: 'Group by', currency: 'Currency',
  search: 'Search title, URL, or domain…', allModels: 'All models', allDevices: 'All devices',
  cost: 'Cost', total: 'Total cost', tokens: 'Billed tokens', count: 'Translations', topModel: 'Top model',
  device: 'Device', model: 'Model', day: 'Date', week: 'Week (from Monday)', monthCol: 'Month', last: 'Last upload', del: 'Delete',
  share: 'Cost share', purpose: 'Purpose', noSite: '(no site)', forecast: 'Forecast for this month', forecastHow: 'From the daily average so far',
  prevIs: (v, p) => 'Previous: ' + v + (p ? ' (' + p + ')' : ''), compare: (a, b) => 'Previous period: ' + a + ' to ' + b,
  purposes: { '': 'Web pages', 'youtube-subtitle': 'YouTube subtitles', 'youtube-title': 'YouTube titles', 'youtube-description': 'YouTube descriptions', 'youtube-comment': 'YouTube comments', 'drive-subtitle': 'Google Drive subtitles', 'x-subtitle': 'X subtitles', 'translate-doc': 'Documents', glossary: 'Glossary', scan: 'Document consistency scan', 'instapaper-summary': 'Instapaper summaries' },
  detail: 'Translations', time: 'Time', site: 'Site', untitled: '(untitled)', glossary: 'Glossary', hit: ' cached', chars: ' chars',
  prev: 'Previous', next: 'Next', csv: 'Export CSV', delAll: 'Delete all records',
  page: (p, n, c) => 'Page ' + p + ' / ' + n + ' (' + c + ' records)',
  loading: 'Loading…', loaded: (n) => 'Loading… (' + n + ' records)', bad: 'Wrong token', fail: 'Could not load: ', empty: 'No records in this period', noMatch: 'No records match the filters',
  rate: (r) => '1 USD = ' + r + ' TWD, ', rateFail: (r) => 'Could not get the latest rate, using 1 USD = ' + r + ' TWD',
  confirm: (n) => 'Delete all usage records of "' + n + '" from the server? This cannot be undone.',
  confirmAll: 'Delete every usage record of all devices from the server, regardless of the current period and filters? This cannot be undone.',
  delSettings: 'Delete settings', settings: (n, t) => 'Shinkansen settings stored on this server: ' + n + ', ' + t,
  confirmSettings: 'Delete the Shinkansen settings stored on this server? Your devices keep their current settings, but other devices can no longer apply this copy. This cannot be undone.',
  csvHead: ['Time', 'Title', 'URL', 'Model', 'Input tokens', 'Output tokens', 'Billed input tokens', 'Cost (USD)', 'Segments', 'Local cache hits', 'Duration (s)', 'Device'],
};
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');

// ---- 靜態文字與選單 ----
document.documentElement.lang = zh ? 'zh-Hant' : 'en';
for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[el.dataset.t];
for (const el of document.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', el.dataset.aria.split(' ').map((k) => T[k]).join(' '));
$('token').placeholder = T.token; $('search').placeholder = T.search; $('to-now').title = T.nowTitle;
for (const k of ['month', 'd7', 'd30', 'all', 'custom']) $('range').add(new Option(T[k], k));
for (const p of ['from', 'to']) {
  for (let i = 0; i < 24; i++) $(p + '-hour').add(new Option(pad(i), pad(i)));
  for (let i = 0; i < 60; i++) $(p + '-min').add(new Option(pad(i), pad(i)));
}

// ---- 狀態 ----
const KEY = 'shinkansen-usage-token', CURRENCY_KEY = 'shinkansen-usage-currency';
const PAGE_SIZE = 100, FALLBACK_RATE = 31.6;
let token = sessionStorage.getItem(KEY) || '';
let currency = canTwd && localStorage.getItem(CURRENCY_KEY) !== 'USD' ? 'TWD' : 'USD';
let rate = 0; // 0 ＝還沒抓到
let gran = 'day', pageNo = 1, seq = 0;
let previous = null, before = []; // 上期的範圍（沒有可比的就是 null）與紀錄
let records = [], devices = [], filtered = [], range = { from: 0, to: Infinity };

async function api(path, method) {
  const r = await fetch(path, { method: method || 'GET', headers: { Authorization: 'Bearer ' + token } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(b.message || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return b;
}
async function needRate() {
  if (currency !== 'TWD' || rate) return;
  try { rate = (await api('/rate')).rate || 0; } catch { /* 抓不到就用備用匯率，畫面會註明 */ }
}

// ---- 格式 ----（金額與 token 的寫法跟 Shinkansen 的 lib/format.js 一致）
const twd = () => currency === 'TWD';
const inCurrency = (usd) => twd() ? usd * (rate || FALLBACK_RATE) : usd;
function money(usd) {
  const n = inCurrency(usd);
  if (twd()) return !n ? 'NT$ 0' : 'NT$ ' + n.toFixed(n < 0.1 ? 3 : 1);
  return !n ? '$0' : '$' + n.toFixed(n < 0.01 ? 4 : n < 1 ? 3 : 2);
}
function compact(n) {
  if (n < 1e3) return String(Math.round(n));
  const k = (n / 1e3).toFixed(1);
  return Number(k) < 1e3 ? k + 'K' : (n / 1e6).toFixed(2) + 'M';
}
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
function shortTime(ts) {
  const d = new Date(ts);
  return (d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '/') + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + hm(d);
}
const tokensOf = (r) => (r.billedInputTokens || 0) + (r.outputTokens || 0);
// 快速鍵的自訂名稱不會上傳，這裡一律顯示模型本身的短名
function modelName(id) {
  if (!id) return '—';
  if (id === 'google-translate') return zh ? 'Google 翻譯' : 'Google Translate';
  return id.startsWith('gemini-') ? id.replace('gemini-', '').replace('-preview', '') : id.split('/').pop() || id;
}
const deviceName = (id) => (devices.find((d) => d.id === id) || {}).name || id;
function webUrl(s) {
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; }
}
function shortUrl(u) {
  if (/^(www\.)?youtube\.com$/.test(u.hostname) && u.pathname === '/watch' && u.searchParams.get('v')) return u.hostname + '/watch?v=' + u.searchParams.get('v');
  return u.hostname + (u.pathname.length > 40 ? u.pathname.slice(0, 40) + '…' : u.pathname);
}

// ---- 期間 ----
function setFields(p, d) {
  $(p + '-date').value = d ? ymd(d) : '';
  $(p + '-hour').value = d ? pad(d.getHours()) : p === 'from' ? '00' : '23';
  $(p + '-min').value = d ? pad(d.getMinutes()) : p === 'from' ? '00' : '59';
}
function readFields(p) {
  const v = $(p + '-date').value;
  return v ? new Date(v + 'T' + $(p + '-hour').value + ':' + $(p + '-min').value).getTime() : null;
}
// 選預設期間時，欄位跟著填好；改了欄位就變成自訂期間
function readRange() {
  const k = $('range').value;
  if (k === 'custom') {
    const to = readFields('to');
    return { from: Math.max(readFields('from') || 0, 0), to: to === null ? Infinity : to + 59999 }; // 含那一分鐘內的紀錄
  }
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (k === 'month') d.setDate(1); else if (k !== 'all') d.setDate(d.getDate() - (k === 'd7' ? 6 : 29));
  setFields('from', k === 'all' ? null : d); setFields('to', new Date());
  return { from: k === 'all' ? 0 : d.getTime(), to: Infinity };
}

// 上期＝往前推同樣長度。本月是跟上個月的同一段時間比，不是跟整個月比
function previousRange(r) {
  const k = $('range').value, end = Math.min(r.to, Date.now()), span = end - r.from;
  if (!r.from || span <= 0) return null;
  const d = new Date(r.from);
  if (k === 'month') d.setMonth(d.getMonth() - 1);
  else if (k === 'custom') d.setTime(r.from - span - 1);
  else d.setDate(d.getDate() - (k === 'd7' ? 7 : 30));
  return d.getTime() < 0 ? null : { from: d.getTime(), to: Math.min(d.getTime() + span, r.from - 1) };
}
// 月初幾天的平均起伏太大，滿 3 天才推算
function forecast(cost) {
  if ($('range').value !== 'month') return null;
  const d = new Date(range.from), passed = Date.now() - range.from;
  d.setMonth(d.getMonth() + 1);
  return passed < 3 * 86400000 ? null : cost / passed * (d.getTime() - range.from);
}

// ---- 彙總 ----
function group(list, keyOf) {
  const m = new Map();
  for (const r of list) {
    const k = keyOf(r); let g = m.get(k);
    if (!g) m.set(k, g = { key: k, cost: 0, tokens: 0, count: 0 });
    g.cost += r.billedCostUSD || 0; g.tokens += tokensOf(r); g.count++;
  }
  return m;
}
function periodStart(ts) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  if (gran === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  if (gran === 'month') d.setDate(1);
  return d;
}
const periodKey = (d) => gran === 'month' ? ymd(d).slice(0, 7) : ymd(d);
// 沒有紀錄的日子補 0，折線才不會跳過去
function series(list) {
  if (!list.length) return [];
  const m = group(list, (r) => periodKey(periodStart(r.timestamp)));
  const newest = list[0].timestamp, oldest = list[list.length - 1].timestamp;
  const end = Math.max(newest, Math.min(range.to, Date.now()));
  const out = [];
  for (const d = periodStart(range.from || oldest); d.getTime() <= end;) {
    const k = periodKey(d);
    out.push(m.get(k) || { key: k, cost: 0, tokens: 0, count: 0 });
    if (gran === 'month') d.setMonth(d.getMonth() + 1); else d.setDate(d.getDate() + (gran === 'week' ? 7 : 1));
  }
  return out;
}

// ---- 圖表 ----
// 費用與 token 單位不同，分成上下兩張、共用同一條時間軸，不用左右兩個刻度
const svg = (tag, attrs, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
};
function niceStep(max) {
  const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function axisMoney(n) {
  if (!n) return '0';
  const digits = n >= 10 ? 0 : Math.min(6, Math.max(0, 1 - Math.floor(Math.log10(n))));
  return (twd() ? 'NT$' : '$') + (n >= 1e4 ? compact(n) : String(Number(n.toFixed(digits))));
}
let chartData = [];
function drawChart() {
  const W = $('charts').clientWidth, n = chartData.length;
  if (!W) return;
  const L = 60, R = 14, H = 150, TOP = 10, BOTTOM = 24;
  const x = (i) => n === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (n - 1);
  const plots = [['c-cost', T.cost, (d) => inCurrency(d.cost), axisMoney], ['c-tokens', T.tokens, (d) => d.tokens, compact]];
  const cursors = [];
  for (const [id, name, valueOf, tick] of plots) {
    const s = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': name });
    const values = chartData.map(valueOf), peak = Math.max(...values);
    const step = niceStep(peak || 1), top = Math.max(Math.ceil(peak / step - 1e-9), 1) * step;
    const y = (v) => H - BOTTOM - (H - TOP - BOTTOM) * v / top;
    for (let i = 0; i * step <= top + step / 2; i++) {
      s.append(svg('line', { x1: L, x2: W - R, y1: y(i * step), y2: y(i * step), class: 'grid' }),
        svg('text', { x: L - 8, y: y(i * step) + 4, 'text-anchor': 'end' }, tick(i * step)));
    }
    const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 64))));
    // 從最新的一期往回標，最右邊一定有日期
    for (let i = n - 1; i >= 0; i -= every) {
      s.append(svg('text', { x: x(i), y: H - 6, 'text-anchor': n > 1 && i === n - 1 ? 'end' : 'middle' }, gran === 'month' ? chartData[i].key : chartData[i].key.slice(5).replace('-', '/')));
    }
    const pts = values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
    if (n > 1) s.append(svg('polygon', { points: x(0) + ',' + y(0) + ' ' + pts + ' ' + x(n - 1) + ',' + y(0), class: 'area' }), svg('polyline', { points: pts, class: 'line' }));
    if (n <= 31) values.forEach((v, i) => s.append(svg('circle', { cx: x(i), cy: y(v), r: n === 1 ? 5 : 3, class: 'dot' })));
    const line = svg('line', { y1: TOP, y2: H - BOTTOM, class: 'cross' }), dot = svg('circle', { r: 5, class: 'dot ring' });
    const cur = svg('g', { visibility: 'hidden' }); cur.append(line, dot); s.append(cur);
    cursors.push((i) => {
      cur.setAttribute('visibility', i < 0 ? 'hidden' : 'visible');
      if (i < 0) return;
      line.setAttribute('x1', x(i)); line.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(values[i]));
    });
    $(id).replaceChildren(s);
  }
  const tip = $('tip');
  const show = (i) => {
    for (const c of cursors) c(i);
    tip.hidden = i < 0;
    if (i < 0) return;
    const d = chartData[i];
    tip.replaceChildren(...[d.key, T.cost + ' ' + money(d.cost), T.tokens + ' ' + compact(d.tokens), T.count + ' ' + d.count].map((t) => cell('div', t)));
    const w = tip.offsetWidth;
    tip.style.left = (x(i) + 12 + w > W ? Math.max(0, x(i) - 12 - w) : x(i) + 12) + 'px';
  };
  $('charts').onpointermove = $('charts').onpointerdown = (e) => {
    if (!n) return;
    const px = e.clientX - $('charts').getBoundingClientRect().left;
    show(n === 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round((px - L) / (W - L - R) * (n - 1)))));
  };
  $('charts').onpointerleave = () => show(-1);
  show(-1);
}

// ---- 表格 ----
function cell(tag, text, cls) { const c = document.createElement(tag); c.textContent = text; if (cls) c.className = cls; return c; }
function table(el, head, rows, extra, whole) {
  el.replaceChildren();
  const h = el.insertRow();
  h.append(cell('th', head), cell('th', T.cost, 'num'), cell('th', T.tokens, 'num'), cell('th', T.count, 'num'));
  if (whole) h.append(cell('th', T.share, 'num'));
  if (extra) h.append(cell('th', T.last), cell('th', ''));
  for (const g of rows) {
    const tr = el.insertRow();
    tr.append(cell('td', g.name || g.key, 'name'), cell('td', money(g.cost), 'num'), cell('td', compact(g.tokens), 'num'), cell('td', String(g.count), 'num'));
    if (whole) tr.append(cell('td', Math.round(g.cost / whole * 100) + '%', 'num'));
    if (extra) extra(tr, g);
  }
}
function renderDetail() {
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  pageNo = Math.min(Math.max(pageNo, 1), pages);
  const el = $('t-detail'); el.replaceChildren();
  el.insertRow().append(cell('th', T.time), cell('th', T.site), cell('th', T.device), cell('th', T.model), cell('th', T.tokens, 'num'), cell('th', T.cost, 'num'));
  for (const r of filtered.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE)) {
    const site = cell('td', '', 'name'), u = webUrl(r.url);
    if (r.source === 'glossary') site.append(cell('span', T.glossary, 'tag'));
    site.append(r.title || r.domain || T.untitled);
    if (u) {
      const a = cell('a', shortUrl(u), 'url');
      a.href = u.href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      site.append(a);
    } else if (r.title && r.domain) site.append(cell('span', r.domain, 'url'));
    const google = r.engine === 'google';
    const tokens = cell('td', google ? compact(r.characters || 0) + T.chars : compact(tokensOf(r)), 'num');
    const hit = !google && r.inputTokens > 0 ? Math.round((r.cachedTokens || 0) / r.inputTokens * 100) : 0;
    if (hit > 0) tokens.append(cell('span', hit + '%' + T.hit, 'url'));
    const model = cell('td', modelName(r.model), 'model'); model.title = r.model || '';
    el.insertRow().append(cell('td', shortTime(r.timestamp)), site, cell('td', deviceName(r.deviceId)), model, tokens, cell('td', money(r.billedCostUSD || 0), 'num'));
  }
  $('pager').hidden = pages < 2;
  $('page-info').textContent = T.page(pageNo, pages, filtered.length);
  $('prev').disabled = pageNo <= 1; $('next').disabled = pageNo >= pages;
}

function fillSelect(sel, first, options) {
  const old = sel.value;
  sel.replaceChildren(new Option(first, ''));
  for (const [value, text] of options) sel.add(new Option(text, value));
  sel.value = options.some((o) => o[0] === old) ? old : '';
}

const byCost = (a, b) => b.cost - a.cost || b.count - a.count;
function render() {
  const q = $('search').value.trim().toLowerCase(), model = $('model').value, device = $('device').value;
  const match = (r) => (!model || r.model === model) && (!device || r.deviceId === device)
    && (!q || [r.title, r.url, r.domain].some((s) => (s || '').toLowerCase().includes(q)));
  filtered = records.filter(match);
  $('msg').className = 'sub';
  $('msg').textContent = !records.length ? T.empty : !filtered.length ? T.noMatch : '';
  $('data').hidden = false;
  for (const el of document.querySelectorAll('[data-records]')) el.hidden = !filtered.length;
  $('csv').disabled = !filtered.length;
  for (const b of document.querySelectorAll('[data-gran]')) b.setAttribute('aria-pressed', b.dataset.gran === gran);
  for (const b of document.querySelectorAll('[data-currency]')) b.setAttribute('aria-pressed', b.dataset.currency === currency);
  $('rate').hidden = !twd();
  $('rate-text').textContent = rate ? T.rate(rate.toFixed(2)) : T.rateFail(FALLBACK_RATE);
  $('rate-link').hidden = !rate;

  const total = group(filtered, () => '').get('') || { cost: 0, tokens: 0, count: 0 };
  const models = [...group(filtered, (r) => r.model || '').values()];
  const top = models.reduce((a, b) => b.count > a.count ? b : a, { count: 0, key: '' });
  $('s-cost').textContent = money(total.cost); $('s-tokens').textContent = compact(total.tokens);
  $('s-count').textContent = String(total.count); $('s-model').textContent = $('s-model').title = modelName(top.key);

  const old = group(before.filter(match), () => '').get('') || { cost: 0, tokens: 0, count: 0 };
  for (const [k, format] of [['cost', money], ['tokens', compact], ['count', String]]) {
    const p = old[k] ? Math.round((total[k] / old[k] - 1) * 100) : null;
    $('p-' + k).textContent = previous ? T.prevIs(format(old[k]), p === null ? '' : (p > 0 ? '+' : '') + p + '%') : '';
  }
  $('compare').textContent = previous ? T.compare(shortTime(previous.from), shortTime(previous.to)) : '';
  const expected = forecast(total.cost);
  $('forecast').hidden = expected === null;
  $('s-forecast').textContent = money(expected || 0);

  chartData = series(filtered);
  drawChart();
  const byDevice = group(filtered, (r) => r.deviceId);
  table($('t-device'), T.device, devices.filter((d) => !device || d.id === device)
    .map((d) => ({ cost: 0, tokens: 0, count: 0, ...byDevice.get(d.id), key: d.id, name: d.name, last: d.lastUploadAt })).sort(byCost), (tr, g) => {
    const btn = cell('button', T.del, 'del');
    btn.onclick = () => remove(T.confirm(g.name), 'device=' + encodeURIComponent(g.key));
    const td = cell('td', ''); td.append(btn);
    tr.append(cell('td', shortTime(g.last)), td);
  });
  table($('t-model'), T.model, models.map((g) => ({ ...g, name: modelName(g.key) })).sort(byCost), null, total.cost);
  table($('t-site'), T.site, [...group(filtered, (r) => r.domain || '').values()].map((g) => ({ ...g, name: g.key.replace(/^www\./, '') || T.noSite })).sort(byCost), null, total.cost);
  const purposes = group(filtered, (r) => r.source === 'translate-doc-retry' ? 'translate-doc' : r.source || '');
  table($('t-purpose'), T.purpose, [...purposes.values()].map((g) => ({ ...g, name: Object.hasOwn(T.purposes, g.key) ? T.purposes[g.key] : g.key })).sort(byCost), null, total.cost);
  $('h-day').textContent = { day: T.day, week: T.week, month: T.monthCol }[gran];
  table($('t-day'), $('h-day').textContent, chartData.filter((g) => g.count).reverse());
  pageNo = 1;
  renderDetail();
}

// ---- CSV ----（欄位同 Shinkansen 的匯出，內容是目前篩選後的紀錄）
function csvCell(v) {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // 標題來自任意網頁，避免被試算表當成公式
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function exportCsv() {
  const rows = [...filtered].reverse().map((r) => {
    const d = new Date(r.timestamp);
    return [ymd(d) + ' ' + hm(d) + ':' + pad(d.getSeconds()), r.title || r.domain || '', r.url || '', r.model || '', r.inputTokens || 0, r.outputTokens || 0,
      r.billedInputTokens || 0, r.billedCostUSD ? r.billedCostUSD.toFixed(6) : 0, r.segments || 0, r.cacheHits || 0,
      r.durationMs ? (r.durationMs / 1000).toFixed(1) : '', deviceName(r.deviceId)];
  });
  const text = '\uFEFF' + [T.csvHead, ...rows].map((r) => r.map(csvCell).join(',')).join('\n'); // BOM 讓 Excel 認得 UTF-8
  const day = (ts) => ymd(new Date(ts)).replace(/-/g, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = 'shinkansen-usage-' + day(range.from || filtered[filtered.length - 1].timestamp) + '-' + day(Math.min(range.to, Date.now())) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---- 載入與刪除 ----
async function load() {
  const mine = ++seq, r = readRange(), prev = previousRange(r);
  $('msg').className = 'sub'; $('msg').textContent = T.loading;
  try {
    const list = []; let devs = [], cursor = '';
    const rateReady = needRate();
    do {
      const b = await api('/v1/usage?from=' + (prev || r).from + (r.to === Infinity ? '' : '&to=' + r.to) + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
      if (mine !== seq) return;
      for (const x of b.records) list.push(x);
      devs = b.devices; cursor = b.nextCursor;
      if (cursor) $('msg').textContent = T.loaded(list.length);
    } while (cursor);
    await rateReady;
    if (mine !== seq) return;
    records = list.filter((x) => x.timestamp >= r.from); devices = devs; range = r; previous = prev;
    before = prev ? list.filter((x) => x.timestamp >= prev.from && x.timestamp <= prev.to) : [];
    sessionStorage.setItem(KEY, token);
    $('login').hidden = true; $('app').hidden = false;
    fillSelect($('model'), T.allModels, [...new Set(records.map((x) => x.model).filter(Boolean))].sort().map((m) => [m, modelName(m)]));
    fillSelect($('device'), T.allDevices, devices.map((d) => [d.id, d.name]));
    $('danger').hidden = !devices.length;
    render();
    loadSettings(mine);
  } catch (e) { if (mine === seq) fail(e); }
}
// 只顯示是哪台、何時存的；內容不列出來。讀不到不影響用量
async function loadSettings(mine) {
  let s = null;
  try { s = await api('/v1/settings'); } catch { /* 當成沒有 */ }
  if (mine !== seq) return;
  $('settings').hidden = !(s && s.settings);
  if (s && s.settings) $('settings-info').textContent = T.settings(s.device.name, new Date(s.updatedAt).toLocaleString());
}
async function remove(question, query) {
  if (!confirm(question)) return;
  try { await api('/v1/usage?' + query, 'DELETE'); load(); } catch (e) { fail(e); }
}
function fail(e) {
  if (e.status === 401) logout();
  $('msg').className = 'err'; $('msg').textContent = e.status === 401 ? T.bad : T.fail + e.message;
}
function logout() {
  seq++; token = ''; records = []; before = []; devices = []; filtered = [];
  sessionStorage.removeItem(KEY); $('token').value = ''; $('msg').textContent = '';
  $('login').hidden = false; $('app').hidden = $('data').hidden = $('settings').hidden = true;
}

// ---- 事件 ----
$('login').onsubmit = (e) => { e.preventDefault(); token = $('token').value.trim(); if (token) load(); };
$('range').onchange = $('reload').onclick = load;
for (const p of ['from', 'to']) for (const f of ['date', 'hour', 'min']) $(p + '-' + f).onchange = () => { $('range').value = 'custom'; load(); };
$('to-now').onclick = () => { setFields('to', new Date()); load(); };
let searchTimer = 0;
$('search').oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(render, 150); };
$('model').onchange = $('device').onchange = render;
for (const b of document.querySelectorAll('[data-gran]')) b.onclick = () => { gran = b.dataset.gran; render(); };
$('currency').hidden = !canTwd;
for (const b of document.querySelectorAll('[data-currency]')) b.onclick = async () => {
  currency = b.dataset.currency; localStorage.setItem(CURRENCY_KEY, currency);
  await needRate(); render();
};
$('prev').onclick = () => { pageNo--; renderDetail(); $('h-detail').scrollIntoView(); };
$('next').onclick = () => { pageNo++; renderDetail(); $('h-detail').scrollIntoView(); };
$('csv').onclick = exportCsv;
$('del-all').onclick = () => remove(T.confirmAll, 'all=true');
$('del-settings').onclick = async () => {
  if (!confirm(T.confirmSettings)) return;
  try { await api('/v1/settings', 'DELETE'); loadSettings(seq); } catch (e) { fail(e); }
};
$('logout').onclick = logout;
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (!$('app').hidden) drawChart(); } });
if (token) load();
})();`;
