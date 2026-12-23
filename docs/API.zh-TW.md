[English](API.md) | **繁體中文**

# Shinkansen 用量 API（第 1 版）

Shinkansen 會把每台裝置的翻譯用量送到你填的網址。任何照這份規格回應的伺服器都能用，不一定要是這個 repo 的 Cloudflare 版。

瀏覽器擴充功能沒辦法讓外面連進來讀資料，所以是由 Shinkansen 主動上傳，伺服器只負責收與回。

## 要做哪些端點

| 端點 | 用途 | 必要 |
|---|---|---|
| `GET /v1/info` | 測試連線、回報支援哪些功能 | 必要 |
| `POST /v1/usage` | 上傳紀錄 | 必要 |
| `GET /v1/usage` | 查詢合併紀錄（`features` 含 `query`） | 選用 |
| `DELETE /v1/usage` | 刪除紀錄（`features` 含 `delete`） | 選用 |
| `GET`、`POST`、`DELETE /v1/settings` | 存放一份 Shinkansen 設定（`features` 含 `settings`） | 選用 |

只做前兩個，就能把資料收進自己的系統。做了查詢，Shinkansen 的用量分頁才能顯示所有裝置的合併結果。

## 共同規則

- 網址是「使用者填的位址」加上面的路徑，例如 `https://example.com/shinkansen/v1/info`。不可以轉址，Shinkansen 會當成失敗
- 要用 HTTPS。只有 `localhost`、區域網路 IP 與 `.local` 可以用 HTTP；Firefox 與 Safari 可能連這些也擋
- 每個請求都帶 `Authorization: Bearer <token>`。不對就回 401
- 內容是 UTF-8 JSON。時間是毫秒的 Unix 時間，金額是美元
- 不認得的欄位請忽略，不要回錯誤：之後可能會加欄位
- 錯誤回 4xx / 5xx 與 `{ "error": "代碼", "message": "說明" }`。說明會顯示給使用者看
- 建議加上 CORS 標頭（`Access-Control-Allow-Origin: *`，允許 `Authorization` 與 `Content-Type`），並對 `OPTIONS` 回 204

## GET /v1/info

```json
{ "protocol": "shinkansen-usage", "version": 1, "features": ["query", "delete", "settings"], "maxRecords": 500 }
```

`protocol` 與 `version` 必須跟上面一樣。`maxRecords` 是一次最多收幾筆，可省略；Shinkansen 一次最多送 200 筆。

## POST /v1/usage

```json
{
  "device": { "id": "5b0c…", "name": "MacBook Chrome" },
  "records": [
    {
      "id": "0f8e…",
      "revision": 2,
      "timestamp": 1798000000000,
      "engine": "gemini",
      "model": "gemini-3-flash-lite",
      "domain": "example.com",
      "inputTokens": 5200,
      "outputTokens": 4100,
      "cachedTokens": 0,
      "billedInputTokens": 5200,
      "billedCostUSD": 0.0031,
      "segments": 42,
      "cacheHits": 0
    }
  ]
}
```

成功回 `{ "accepted": 1 }`。**回 2xx 代表整批都已存好**，Shinkansen 之後不會再送這幾筆；存不了就回錯誤，Shinkansen 會保留並稍後重送。

**同一筆會送很多次。** 同一頁或同一支影片的用量會持續累加，網路不穩時也會重送。請以 `device.id` + `id` 當唯一鍵：

- 沒有這筆：新增
- 已經有，而且送來的 `revision` 大於或等於現有的：整筆取代
- 已經有，但送來的 `revision` 比較小：忽略，仍算成功

不要把重送的數字加總，否則會重複計費。

### 紀錄欄位

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | 字串 | 必有。英數、`-`、`_`，最長 64 |
| `revision` | 整數 | 必有。從 1 開始，每次更新加 1 |
| `timestamp` | 整數 | 必有。最後一次更新的時間 |
| `engine` | 字串 | `gemini`、`google`（Google 翻譯）、`openai-compat`（自訂模型） |
| `model` | 字串 | 模型 ID |
| `source` | 字串 | 用途，例如 `youtube-subtitle`、`glossary`、`rss`（Shinkansen RSS Translator）。網頁翻譯沒有這個欄位 |
| `domain` | 字串 | 網站網域。文件翻譯等沒有網站的紀錄不送 |
| `url`、`title` | 字串 | 完整網址與標題。使用者打開選項才會送 |
| `inputTokens`、`outputTokens`、`cachedTokens` | 數字 | token 數 |
| `billedInputTokens` | 數字 | 扣掉快取折扣後的計費輸入 token |
| `billedCostUSD` | 數字 | 估算費用（美元） |
| `characters` | 數字 | Google 翻譯的字元數 |
| `segments`、`cacheHits`、`durationMs` | 數字 | 段落數、本機快取命中數、耗時 |

除了標示「必有」的，其他欄位都可能沒有。API Key、原文與譯文永遠不會送出。

## GET /v1/usage

| 參數 | 說明 |
|---|---|
| `from`、`to` | 時間範圍，兩端都包含。省略＝不限 |
| `device` | 只看某台裝置的 `id` |
| `limit` | 一頁幾筆，最多 1000 |
| `cursor` | 上一頁回的 `nextCursor` |

```json
{
  "devices": [{ "id": "5b0c…", "name": "MacBook Chrome", "lastUploadAt": 1798000000500 }],
  "records": [{ "id": "0f8e…", "deviceId": "5b0c…", "revision": 2, "timestamp": 1798000000000 }],
  "nextCursor": null
}
```

- `records` 由新到舊，每筆是上傳時的欄位加上 `deviceId`
- `devices` 永遠列出全部裝置，不受參數影響
- 還有下一頁時 `nextCursor` 是字串，沒有就是 `null`

## DELETE /v1/usage

`?device=<id>` 刪除一台裝置的紀錄與名稱，`?all=true` 刪除全部。兩個都沒給就回 400。成功回 `{ "deleted": 3 }`。

Shinkansen 不會呼叫這個端點：在擴充功能裡清除紀錄只清本機。

## /v1/settings

讓使用者把設定從一台裝置帶到另一台。所有裝置共用伺服器上的**同一份**。使用者按下按鈕時，Shinkansen 才會呼叫這些端點。

`GET` 回傳存放的那一份，還沒有就回 `{ "revision": 0, "settings": null }`：

```json
{
  "revision": 3,
  "updatedAt": 1798000000500,
  "device": { "id": "5b0c…", "name": "MacBook Chrome" },
  "settings": { "targetLanguage": "ja" }
}
```

`POST` 整份取代：

```json
{
  "device": { "id": "5b0c…", "name": "MacBook Chrome" },
  "baseRevision": 3,
  "settings": { "targetLanguage": "ja" }
}
```

- `baseRevision` 是這台裝置剛才讀到的 `revision`。跟現在的不同，代表中間有別台存過：什麼都不要改，回 409
- 成功就把 `revision` 加 1，回 `{ "revision": 4, "updatedAt": 1798000000900 }`
- `settings` 是 JSON 物件。**請原封不動存取**，包括 `null` 與不認得的名稱。內容由 Shinkansen 決定，會隨版本改變
- 內容最大要能收 1 MB

`DELETE` 刪掉這一份，回 `{ "deleted": 1 }`，本來就沒有則回 `0`。`revision` 不可以倒退：加 1，不要從頭算。`DELETE /v1/usage` 不會動到設定；Shinkansen 不會呼叫 `DELETE`。

設定裡可能有使用者的 prompt、術語表與自動翻譯網站清單。API Key、自訂 request headers 與伺服器 token 永遠不會包含在內。

## 檢查你的伺服器

```bash
USAGE_TOKEN=<token> node tools/check-server.mjs https://your-server.example
```

會寫入幾筆測試資料再刪掉，逐項列出通過與否。伺服器上原有的設定測完會存回去。沒有做刪除的伺服器，測試資料會留著。
