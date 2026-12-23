**English** | [繁體中文](API.zh-TW.md)

# Shinkansen usage API (version 1)

Shinkansen sends each device's translation usage to a URL you choose. Any server that answers according to this document works; it does not have to be the Cloudflare version in this repository.

A browser extension cannot accept incoming connections, so Shinkansen uploads and the server only stores and returns.

## Endpoints

| Endpoint | Purpose | Required |
|---|---|---|
| `GET /v1/info` | Test the connection, report supported features | Yes |
| `POST /v1/usage` | Upload records | Yes |
| `GET /v1/usage` | Read combined records (`features` contains `query`) | Optional |
| `DELETE /v1/usage` | Delete records (`features` contains `delete`) | Optional |
| `GET`, `POST`, `DELETE /v1/settings` | Keep one copy of the Shinkansen settings (`features` contains `settings`) | Optional |

The first two are enough to collect the data in your own system. Shinkansen's Usage tab can only show all devices together if the server also supports queries.

## General rules

- URLs are the address the user entered plus the paths above, for example `https://example.com/shinkansen/v1/info`. Do not redirect; Shinkansen treats a redirect as a failure
- Use HTTPS. HTTP is accepted only for `localhost`, private network IPs and `.local` names, and Firefox and Safari may block even those
- Every request carries `Authorization: Bearer <token>`. Answer 401 if it is wrong
- Bodies are UTF-8 JSON. Times are Unix milliseconds, amounts are US dollars
- Ignore fields you do not know instead of rejecting them: more may be added later
- Errors are 4xx / 5xx with `{ "error": "CODE", "message": "explanation" }`. The message is shown to the user
- CORS headers are recommended (`Access-Control-Allow-Origin: *`, allowing `Authorization` and `Content-Type`), with 204 for `OPTIONS`

## GET /v1/info

```json
{ "protocol": "shinkansen-usage", "version": 1, "features": ["query", "delete", "settings"], "maxRecords": 500 }
```

`protocol` and `version` must be exactly as above. `maxRecords` is the most records you accept per request and may be omitted; Shinkansen sends at most 200.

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

Answer `{ "accepted": 1 }`. **A 2xx answer means the whole batch is stored**, and Shinkansen will not send those records again. If you cannot store it, answer with an error; Shinkansen keeps the records and retries later.

**The same record arrives many times.** Usage for one page or video keeps growing, and requests are repeated when the network is unreliable. Use `device.id` + `id` as the unique key:

- Not stored yet: insert it
- Stored, and the incoming `revision` is greater than or equal to the stored one: replace the whole record
- Stored, and the incoming `revision` is lower: ignore it, but still answer with success

Never add repeated records together, or usage will be counted twice.

### Record fields

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Always present. Letters, digits, `-`, `_`, up to 64 |
| `revision` | integer | Always present. Starts at 1, plus 1 on every update |
| `timestamp` | integer | Always present. Time of the last update |
| `engine` | string | `gemini`, `google` (Google Translate), `openai-compat` (custom model) |
| `model` | string | Model ID |
| `source` | string | What it was for, such as `youtube-subtitle`, `glossary` or `rss` (Shinkansen RSS Translator). Absent for web pages |
| `domain` | string | Site domain. Absent when there is no site, such as document translation |
| `url`, `title` | string | Full address and title. Sent only if the user turns the option on |
| `inputTokens`, `outputTokens`, `cachedTokens` | number | Token counts |
| `billedInputTokens` | number | Input tokens billed after the cache discount |
| `billedCostUSD` | number | Estimated cost in US dollars |
| `characters` | number | Characters, for Google Translate |
| `segments`, `cacheHits`, `durationMs` | number | Segments, local cache hits, duration |

Any field not marked "always present" may be missing. API keys, source text and translations are never sent.

## GET /v1/usage

| Parameter | Meaning |
|---|---|
| `from`, `to` | Time range, both ends included. Omitted = no limit |
| `device` | Only the device with this `id` |
| `limit` | Records per page, up to 1000 |
| `cursor` | `nextCursor` from the previous page |

```json
{
  "devices": [{ "id": "5b0c…", "name": "MacBook Chrome", "lastUploadAt": 1798000000500 }],
  "records": [{ "id": "0f8e…", "deviceId": "5b0c…", "revision": 2, "timestamp": 1798000000000 }],
  "nextCursor": null
}
```

- `records` are newest first; each has its uploaded fields plus `deviceId`
- `devices` always lists every device, whatever the parameters
- `nextCursor` is a string while there are more pages, otherwise `null`

## DELETE /v1/usage

`?device=<id>` deletes one device's records and name, `?all=true` deletes everything. Answer 400 if neither is given. On success, answer `{ "deleted": 3 }`.

Shinkansen never calls this endpoint: clearing records in the extension only clears that device.

## /v1/settings

Lets the user carry settings from one device to another. The server keeps **one copy** for all devices. Shinkansen calls these endpoints only when the user presses a button.

`GET` answers with the stored copy, or `{ "revision": 0, "settings": null }` if there is none:

```json
{
  "revision": 3,
  "updatedAt": 1798000000500,
  "device": { "id": "5b0c…", "name": "MacBook Chrome" },
  "settings": { "targetLanguage": "ja" }
}
```

`POST` replaces the whole copy:

```json
{
  "device": { "id": "5b0c…", "name": "MacBook Chrome" },
  "baseRevision": 3,
  "settings": { "targetLanguage": "ja" }
}
```

- `baseRevision` is the `revision` the device just read. If it is not the current one, another device saved in between: change nothing and answer 409
- On success, add 1 to `revision` and answer `{ "revision": 4, "updatedAt": 1798000000900 }`
- `settings` is a JSON object. **Store it and return it exactly as it came**, including `null` values and names you do not know. Its contents belong to Shinkansen and change between versions
- Accept bodies up to 1 MB

`DELETE` removes the copy and answers `{ "deleted": 1 }`, or `0` if there was none. `revision` must not go back: add 1 instead of starting over. `DELETE /v1/usage` does not touch the settings, and Shinkansen never calls `DELETE`.

The settings can contain the user's prompts, glossaries and list of auto-translated sites. API keys, custom request headers and the server token are never included.

## Check your server

```bash
USAGE_TOKEN=<token> node tools/check-server.mjs https://your-server.example
```

It writes a few test records, deletes them, and lists every check. Settings already on the server are put back afterwards. If your server does not support deletion, the test records stay.
