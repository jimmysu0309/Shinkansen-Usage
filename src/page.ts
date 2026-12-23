// 用量網頁的版面與樣式，程式在 page-script.ts。token 只存在這個分頁的 sessionStorage，
// 資料由頁面自己呼叫 GET /v1/usage 取得。文字由程式依瀏覽器語言填入（data-t、data-aria）。

import { JS } from './page-script';

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shinkansen Usage</title>
<style>
:root { color-scheme: light dark; --fg: #1d1d1f; --sub: #6e6e73; --bg: #f5f5f7; --card: #fff; --line: #e3e3e6; --accent: #0066cc; --bad: #c9252d; --chart: #257de0; }
@media (prefers-color-scheme: dark) { :root { --fg: #f5f5f7; --sub: #a1a1a6; --bg: #161617; --card: #232325; --line: #38383b; --accent: #4da3ff; --bad: #ff6961; --chart: #338ced; } }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.5 system-ui, sans-serif; }
main { max-width: 1040px; margin: 0 auto; padding: 24px 16px 64px; }
h1 { font-size: 22px; margin: 0 0 16px; }
h2 { font-size: 15px; margin: 28px 0 8px; }
form, .bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
input, select, button { font: inherit; color: inherit; height: 36px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); min-width: 0; }
form input, #search { flex: 1; min-width: 180px; }
button { cursor: pointer; white-space: nowrap; }
button:disabled { opacity: .45; cursor: default; }
button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.del { color: var(--bad); }
td .del { height: 28px; font-size: 13px; display: block; margin-left: auto; }
.when { display: inline-flex; align-items: center; gap: 4px; border: 0; margin: 0; padding: 0; }
.when select { padding: 0 4px; }
#model, #device { width: 170px; }
.seg { display: inline-flex; }
.seg button { border-radius: 0; margin-left: -1px; }
.seg button:first-child { border-radius: 8px 0 0 8px; margin-left: 0; }
.seg button:last-child { border-radius: 0 8px 8px 0; }
.seg button[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: #fff; }
@media (prefers-color-scheme: dark) { button.primary, .seg button[aria-pressed=true] { color: #10243a; } }
.sub { color: var(--sub); }
.err { color: var(--bad); }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; margin: 16px 0 8px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; min-width: 0; }
.card b { display: block; font-size: 24px; font-weight: 600; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card span, .card small, #rate, .cap { font-size: 13px; color: var(--sub); }
.card small { display: block; }
#charts { position: relative; touch-action: pan-y; }
#charts svg { display: block; }
#charts text { font-size: 11px; fill: var(--sub); font-variant-numeric: tabular-nums; }
.grid { stroke: var(--line); }
.line { fill: none; stroke: var(--chart); stroke-width: 2; stroke-linejoin: round; }
.area { fill: var(--chart); opacity: .1; }
.dot { fill: var(--chart); }
.ring { stroke: var(--card); stroke-width: 2; }
.cross { stroke: var(--sub); }
#tip { position: absolute; top: 4px; z-index: 1; pointer-events: none; white-space: nowrap; font-size: 13px; padding: 6px 10px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 2px 10px #0003; }
#tip div:first-child { color: var(--sub); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.two > div { min-width: 0; }
.scroll { overflow: auto; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
.two .scroll { max-height: 420px; }
table { width: 100%; border-collapse: collapse; }
td, th { padding: 8px 12px; text-align: left; border-top: 1px solid var(--line); white-space: nowrap; vertical-align: top; }
tr:first-child th { border-top: 0; }
th { font-size: 13px; font-weight: 500; color: var(--sub); }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.name { white-space: normal; overflow-wrap: anywhere; min-width: 140px; }
#t-detail .name { min-width: 220px; }
.model { max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
.url { display: block; font-size: 13px; color: var(--sub); }
a { color: var(--accent); }
.tag { font-size: 12px; color: var(--sub); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; margin-right: 6px; }
#pager { justify-content: center; margin-top: 12px; }
#danger, #settings { margin-top: 32px; }
@media (max-width: 720px) {
  .cards, .two { grid-template-columns: minmax(0, 1fr); }
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .when { width: 100%; }
  .when input { flex: 1; }
  #model, #device { width: auto; flex: 1; }
  #search { flex-basis: 100%; }
}
</style>
</head>
<body>
<main>
<h1>Shinkansen Usage</h1>
<form id="login"><input id="token" type="password" autocomplete="current-password" data-aria="token"><button class="primary" data-t="open"></button></form>
<div id="app" hidden>
  <div class="bar">
    <select id="range" data-aria="range"></select>
    <span class="when"><span class="sub" data-t="from"></span><input type="date" id="from-date" data-aria="from day"><select id="from-hour" data-aria="from hour"></select>:<select id="from-min" data-aria="from minute"></select></span>
    <span class="when"><span class="sub" data-t="to"></span><input type="date" id="to-date" data-aria="to day"><select id="to-hour" data-aria="to hour"></select>:<select id="to-min" data-aria="to minute"></select></span>
    <button id="to-now" data-t="now"></button>
  </div>
  <div class="bar">
    <input id="search" type="search" autocomplete="off" data-aria="search">
    <select id="model" data-aria="model"></select>
    <select id="device" data-aria="device"></select>
  </div>
  <div class="bar">
    <span class="seg" role="group" data-aria="gran"><button data-gran="day" data-t="gDay"></button><button data-gran="week" data-t="gWeek"></button><button data-gran="month" data-t="gMonth"></button></span>
    <span class="seg" role="group" data-aria="currency" id="currency"><button data-currency="TWD">TWD</button><button data-currency="USD">USD</button></span>
    <button id="reload" data-t="reload"></button>
    <button id="csv" data-t="csv"></button>
    <button id="logout" data-t="logout"></button>
  </div>
</div>
<p id="msg" role="status"></p>
<div id="data" hidden>
  <div class="cards">
    <div class="card"><b id="s-cost"></b><span data-t="total"></span><small id="p-cost"></small></div>
    <div class="card" id="forecast"><b id="s-forecast"></b><span data-t="forecast"></span><small data-t="forecastHow"></small></div>
    <div class="card"><b id="s-tokens"></b><span data-t="tokens"></span><small id="p-tokens"></small></div>
    <div class="card"><b id="s-count"></b><span data-t="count"></span><small id="p-count"></small></div>
    <div class="card"><b id="s-model"></b><span data-t="topModel"></span></div>
  </div>
  <div class="cap" id="compare"></div>
  <div id="rate"><span id="rate-text"></span><a id="rate-link" href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Exchange Rate API</a></div>
  <div class="card" data-records style="margin-top:8px"><div id="charts"><div class="cap" data-t="cost"></div><div id="c-cost"></div><div class="cap" data-t="tokens"></div><div id="c-tokens"></div><div id="tip" hidden></div></div></div>
  <h2 data-t="device"></h2><div class="scroll"><table id="t-device"></table></div>
  <div class="two" data-records>
    <div><h2 data-t="site"></h2><div class="scroll"><table id="t-site"></table></div></div>
    <div><h2 data-t="purpose"></h2><div class="scroll"><table id="t-purpose"></table></div></div>
    <div><h2 data-t="model"></h2><div class="scroll"><table id="t-model"></table></div></div>
    <div><h2 id="h-day"></h2><div class="scroll"><table id="t-day"></table></div></div>
  </div>
  <div data-records>
    <h2 id="h-detail" data-t="detail"></h2><div class="scroll"><table id="t-detail"></table></div>
    <div class="bar" id="pager"><button id="prev" data-t="prev"></button><span class="sub" id="page-info"></span><button id="next" data-t="next"></button></div>
  </div>
  <div id="danger"><button class="del" id="del-all" data-t="delAll"></button></div>
</div>
<div class="bar" id="settings" hidden><span class="sub" id="settings-info"></span><button class="del" id="del-settings" data-t="delSettings"></button></div>
</main>
<script src="/app.js"></script>
</body>
</html>`;

const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-cache',
};

export const page = () => new Response(HTML, { headers: { ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' } });
export const script = () => new Response(JS, { headers: { ...SECURITY, 'Content-Type': 'text/javascript; charset=utf-8' } });
