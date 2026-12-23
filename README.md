[English](README.en.md) | **繁體中文**

# Shinkansen Usage

把你每台裝置的 [Shinkansen](https://github.com/jimmysu0309/shinkansen) 翻譯用量合在一起看：總共花了多少、哪台裝置花的、用了哪些模型。

伺服器是你自己架的，資料存在你自己的帳號裡，作者看不到。Cloudflare 免費方案的額度對個人用量足夠。

## 請 AI 幫你架設

這是最省事的方式，只需要 [Cloudflare](https://dash.cloudflare.com/sign-up) 帳號（免費註冊），不需要 GitHub 帳號。把這段貼給能在你電腦上執行指令的 AI 工具（例如 Claude Code、Codex）：

```text
請讀 https://github.com/jimmysu0309/Shinkansen-Usage 的 AGENTS.md，照著幫我部署到我的 Cloudflare 帳號。
需要登入或輸入 token 時停下來，讓我自己操作。不要叫我把 token 貼給你。
```

途中會請你輸入一組 token，也就是這台伺服器的密碼，由你自己決定：用密碼管理器產生 24 個以上的英文字母與數字，不要有空格，存起來備用。

完成後 AI 會給你伺服器網址，接著跳到「[連接 Shinkansen](#連接-shinkansen)」。

## 自己動手架設

需要 [Cloudflare](https://dash.cloudflare.com/sign-up) 與 [GitHub](https://github.com/signup) 帳號，兩個都可以免費註冊。

**1. 先準備一組 token。** token 就是這台伺服器的密碼，由你自己決定。用密碼管理器產生 24 個以上的英文字母與數字，不要有空格，存起來備用。它跟翻譯用的 API Key 無關。

**2. 按下按鈕，登入 Cloudflare。**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jimmysu0309/Shinkansen-Usage)

**3. 只填兩個地方，再按「部署」。** 其他欄位都不用改，「使用 Cloudflare Access 進行保護」要保持關閉，否則 Shinkansen 連不上。

- **Git 帳戶**：選你的 GitHub 帳號。第一次使用要先照畫面連結 GitHub
- **USAGE_TOKEN**：貼上剛才的 token

**4. 打開你的伺服器。** 部署完成後，在 Cloudflare 的「Workers 和 Pages」點進這個專案，按右上角的「造訪」。輸入 token 後看到「這段期間沒有紀錄」就是成功了。

**5. 複製這個網址**，類似 `https://shinkansen-usage.你的名稱.workers.dev`，下一步會用到。

## 連接 Shinkansen

在每台裝置上打開 Shinkansen 設定 →「用量紀錄」→「跨裝置用量」，填入網址、同一組 token 與這台裝置的名稱，按「連結」。這台裝置原有的紀錄會一併上傳。

之後在 Shinkansen 的「用量紀錄」就能看全部裝置或某一台。用瀏覽器打開伺服器網址也看得到：有趨勢圖、網站與用途排行、跟上期比較、每一筆明細、搜尋與篩選、匯出 CSV，還能刪除某台裝置或全部的資料。

連結之後，也能把設定從一台裝置帶到另一台：在 Shinkansen 設定頁的「跨裝置設定」按「存到伺服器」，再到另一台按「套用伺服器的設定」。

自架的 [Shinkansen RSS Translator](https://github.com/jimmysu0309/shinkansen-rss-translator) 也能連進來，在它的「用量」分頁最下方展開「跨裝置用量」，填同樣三項，會顯示成一台獨立的裝置。

## 遇到問題

| 狀況 | 做法 |
|---|---|
| 部署頁顯示「無法取得存放庫內容」 | 你的網路暫時用完了 GitHub 的查詢次數。最多等一小時，或換個網路（例如手機熱點）再試 |
| token 不正確 | 重新貼上 token，前後不要多出空格。還是不行就換一組，見下方 |
| `USAGE_TOKEN is missing or shorter than 16 characters` | 伺服器沒設 token，或少於 16 個字元。照下方換一組 |
| Shinkansen 說這不是相容的用量伺服器 | 網址只填到 `.workers.dev` |
| Shinkansen 說這台伺服器還不支援存放設定 | 照下方「更新到新版」更新伺服器 |
| Shinkansen 說連不上伺服器 | 用瀏覽器打開網址。如果先跳出 Cloudflare 的登入畫面，就是打開了 Cloudflare Access，把它關掉 |

<details>
<summary>忘記或想更換 token</summary>

1. 在 Cloudflare 的「Workers 和 Pages」點進這個專案 →「設定」
2. 在「執行時變數與機密」找到 `USAGE_TOKEN`，按鉛筆圖示，填入新的 token 後儲存並部署。沒有這一項就按「新增變數」，類型選「秘密」，名稱填 `USAGE_TOKEN`
3. 在每台裝置的「跨裝置用量」填入新的 token，按「更新設定」

舊 token 會立刻失效，已上傳的資料不受影響。

</details>

<details>
<summary>更新到新版</summary>

你的伺服器是一份獨立的副本，不會自動更新，不更新也能繼續用。想更新時把這段貼給 AI：

```text
請讀 https://github.com/jimmysu0309/Shinkansen-Usage 的 AGENTS.md，照「Update」一節更新我的用量伺服器。
```

</details>

<details>
<summary>移除伺服器</summary>

1. 在每台裝置的「跨裝置用量」按「解除連結」
2. 在 Cloudflare 的「Workers 和 Pages」點進這個專案 →「設定」→ 最下方的「刪除」
3. 在「儲存空間和資料庫」→「D1 SQLite 資料庫」刪除 `shinkansen-usage`。資料刪掉後無法復原
4. 刪除 GitHub 上自動建立的那份副本

各裝置自己的用量紀錄不受影響。

</details>

## 會上傳什麼

時間、網域、模型、token 數、估算費用與段落數。打開「同時上傳完整網址與標題」才會包含這兩項。API Key、原文與譯文永遠不會上傳。

按「存到伺服器」時，會另外上傳翻譯設定，包括 prompt、術語表、禁用詞清單與自動翻譯網站清單，不含 API Key。沒按就不會上傳。

用量網頁以台幣顯示時，伺服器會向 open.er-api.com 查詢匯率，不會送出任何用量資料。

在 Shinkansen 按「清除紀錄」只清那台裝置，伺服器上的要到伺服器網頁刪除。存放的設定也在那裡刪除。

## 進階

<details>
<summary>用指令部署</summary>

需要 [Node.js](https://nodejs.org/) 22.19 以上。

```bash
git clone https://github.com/jimmysu0309/Shinkansen-Usage
cd Shinkansen-Usage
npm ci
npx wrangler login
npm run deploy
npx wrangler secret put USAGE_TOKEN
```

最後一行會請你輸入 token，畫面上不會顯示內容。

</details>

<details>
<summary>不想用 Cloudflare</summary>

Shinkansen 可以連任何照 [API 規格](docs/API.zh-TW.md) 做的伺服器。[`examples/node-server.mjs`](examples/node-server.mjs) 是可以直接跑的範例，只需要 Node.js：

```bash
USAGE_TOKEN=<至少 16 字元> node examples/node-server.mjs
```

其他裝置要連進來，請在前面加上 HTTPS。自己寫的伺服器可以用 `tools/check-server.mjs` 檢查是否符合規格。

</details>

<details>
<summary>開發</summary>

```bash
npm ci
npm test
npm run typecheck
cp .dev.vars.example .dev.vars   # 填入 USAGE_TOKEN
npm run dev
```

</details>

## 授權

[Elastic License 2.0](LICENSE)。可以自己架來用、可以修改；不可以當成代管服務提供給別人。
