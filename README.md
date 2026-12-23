[English](README.en.md) | **繁體中文**

# Shinkansen Usage

把你每台裝置的 [Shinkansen](https://github.com/jimmysu0309/shinkansen) 翻譯用量合在一起看：總共花了多少、哪台裝置花的、用了哪些模型。

伺服器是你自己架的，資料存在你自己的帳號裡，作者看不到。Cloudflare 免費方案的額度對個人用量足夠。

## 架設（Cloudflare）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jimmysu0309/Shinkansen-Usage)

1. 按上面的按鈕，登入 Cloudflare 與 GitHub
2. 畫面要求 `USAGE_TOKEN` 時，貼上一組 16 字元以上的隨機字串，並另外記下來
3. 部署完成後，記下網址，例如 `https://shinkansen-usage.你的名稱.workers.dev`

資料庫會自動建立。

如果畫面顯示「無法取得存放庫內容」，通常是你的網路用完了 GitHub 的匿名查詢額度（每小時 60 次，同一個網路的裝置共用）。最多等一小時再試，或換個網路（例如手機熱點），也可以改用下面的指令部署。

<details>
<summary>用指令部署</summary>

```bash
git clone https://github.com/jimmysu0309/Shinkansen-Usage
cd Shinkansen-Usage
npm install
npx wrangler login
npm run deploy
npx wrangler secret put USAGE_TOKEN
```

</details>

## 連接 Shinkansen

在每台裝置上打開 Shinkansen 設定 →「用量紀錄」→「跨裝置用量」，填入伺服器網址、token 與裝置名稱，按「連結」。這台裝置原有的紀錄會一併上傳。

之後可以在兩個地方看：

- **Shinkansen 用量紀錄分頁**：選「全部裝置」或某一台
- **伺服器網址**：用瀏覽器打開，輸入 token。在這裡也能刪除某台裝置的資料

## 會上傳什麼

時間、網域、模型、token 數、估算費用與段落數。打開「同時上傳完整網址與標題」才會包含這兩項。API Key、原文與譯文永遠不會上傳。

在 Shinkansen 按「清除紀錄」只清那台裝置，伺服器上的要到伺服器網頁刪除。

## 不想用 Cloudflare

Shinkansen 可以連任何照 [API 規格](docs/API.zh-TW.md) 做的伺服器。[`examples/node-server.mjs`](examples/node-server.mjs) 是可以直接跑的範例，只需要 Node.js：

```bash
USAGE_TOKEN=<至少 16 字元> node examples/node-server.mjs
```

自己寫的伺服器可以用 `tools/check-server.mjs` 檢查是否符合規格。

## 開發

```bash
npm install
npm test
npm run typecheck
cp .dev.vars.example .dev.vars   # 填入 USAGE_TOKEN
npm run dev
```

## 授權

[Elastic License 2.0](LICENSE)。可以自己架來用、可以修改；不可以當成代管服務提供給別人。
