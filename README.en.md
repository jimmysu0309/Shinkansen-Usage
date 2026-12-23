**English** | [繁體中文](README.md)

# Shinkansen Usage

See the translation usage of all your [Shinkansen](https://github.com/jimmysu0309/shinkansen) devices together: how much you spent, on which device, with which models.

You host the server yourself. The data stays in your own account and the author cannot see it. Cloudflare's free plan is enough for personal use.

## Let an AI set it up

This is the easiest way. You only need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account, not a GitHub account. Paste this into an AI tool that can run commands on your computer, such as Claude Code or Codex:

```text
Read AGENTS.md in https://github.com/jimmysu0309/Shinkansen-Usage and follow it to deploy the server to my Cloudflare account.
Stop when I need to sign in or enter the token and let me do it myself. Do not ask me to paste the token to you.
```

You will be asked to enter a token. It is the password of this server, and you choose it: generate 24 or more letters and digits with a password manager, without spaces, and save it.

When it is done, the AI gives you the server address. Continue with [Connect Shinkansen](#connect-shinkansen).

## Set it up yourself

You need a [Cloudflare](https://dash.cloudflare.com/sign-up) account and a [GitHub](https://github.com/signup) account. Both are free.

**1. Prepare a token.** The token is the password of this server, and you choose it. Generate 24 or more letters and digits with a password manager, without spaces, and save it. It has nothing to do with your translation API key.

**2. Press the button and sign in to Cloudflare.**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jimmysu0309/Shinkansen-Usage)

**3. Fill in two fields, then press Deploy.** Leave everything else as it is. Protection with Cloudflare Access must stay off, or Shinkansen cannot connect.

- **Git account**: choose your GitHub account. The first time, follow the page to connect GitHub
- **USAGE_TOKEN**: paste your token

**4. Open your server.** When it is deployed, open the project under Workers & Pages in Cloudflare and press Visit at the top right. Enter the token. If you see "No records in this period", it works.

**5. Copy that address**, which looks like `https://shinkansen-usage.your-name.workers.dev`. You need it next.

## Connect Shinkansen

On each device, open Shinkansen settings → Usage history → Usage across devices. Enter the address, the same token and a name for this device, then press Link. Records already on that device are uploaded too.

The Usage history tab in Shinkansen can then show all devices or a single one. You can also open the server address in a browser for trend charts, spending by site and purpose, comparison with the previous period, every single record, search and filters, and CSV export. You can delete the data of one device or of all devices there too.

Once linked, you can also carry your settings from one device to another: under Settings across devices in Shinkansen settings, press Save to server, then press Apply settings from server on the other device.

The self-hosted [Shinkansen RSS Translator](https://github.com/jimmysu0309/shinkansen-rss-translator) can connect too. Open 「跨裝置用量」 (Usage across devices) at the bottom of its 「用量」 (Usage) tab and enter the same three values. It appears as a separate device.

## Problems

| What you see | What to do |
|---|---|
| The deploy page cannot fetch the repository contents | Your network has used up GitHub's request limit for now. Wait up to an hour, or switch networks (a phone hotspot, for example) |
| Wrong token | Paste the token again without extra spaces. If it still fails, change it as shown below |
| `USAGE_TOKEN is missing or shorter than 16 characters` | The server has no token, or it is too short. Change it as shown below |
| Shinkansen says this is not a compatible usage server | Enter the address only up to `.workers.dev` |
| Shinkansen says the server does not support storing settings yet | Update the server as described under "Update to a new version" below |
| Shinkansen cannot reach the server | Open the address in a browser. If Cloudflare asks you to sign in first, Cloudflare Access is on: turn it off |

<details>
<summary>Forgot the token, or want to change it</summary>

1. In Cloudflare, open the project under Workers & Pages → Settings
2. Find `USAGE_TOKEN` in the variables and secrets section, press the pencil icon, enter a new token, then save and deploy. If it is not there, add a variable of type Secret named `USAGE_TOKEN`
3. On each device, enter the new token under Usage across devices and press Update settings

The old token stops working immediately. Uploaded data is kept.

</details>

<details>
<summary>Update to a new version</summary>

Your server is a separate copy. It does not update by itself, and it keeps working without updates. To update, paste this to an AI:

```text
Read AGENTS.md in https://github.com/jimmysu0309/Shinkansen-Usage and follow its "Update" section to update my usage server.
```

</details>

<details>
<summary>Remove the server</summary>

1. Unlink each device under Usage across devices
2. In Cloudflare, open the project under Workers & Pages → Settings → Delete at the bottom
3. Delete the D1 database `shinkansen-usage` under Storage & databases. The data cannot be recovered
4. Delete the copy that was created in your GitHub account

Each device keeps its own usage records.

</details>

## What is uploaded

Time, domain, model, token counts, estimated cost and segment count. Full addresses and titles are included only if you turn that option on. API keys, source text and translations are never uploaded.

Pressing Save to server also uploads your translation settings, including prompts, glossaries, the forbidden terms list and the list of auto-translated sites, but not API keys. Nothing is uploaded unless you press it.

When the usage page shows New Taiwan dollars, the server looks up the exchange rate at open.er-api.com. No usage data is sent.

Clearing records in Shinkansen only clears that device. Delete the server's copy on the server page. Stored settings are deleted there too.

## Advanced

<details>
<summary>Deploy from the command line</summary>

Requires [Node.js](https://nodejs.org/) 22.19 or later.

```bash
git clone https://github.com/jimmysu0309/Shinkansen-Usage
cd Shinkansen-Usage
npm ci
npx wrangler login
npm run deploy
npx wrangler secret put USAGE_TOKEN
```

The last command asks for your token. What you type is not shown.

</details>

<details>
<summary>Without Cloudflare</summary>

Shinkansen can connect to any server that follows the [API document](docs/API.md). [`examples/node-server.mjs`](examples/node-server.mjs) is a working example that only needs Node.js:

```bash
USAGE_TOKEN=<at least 16 characters> node examples/node-server.mjs
```

Put HTTPS in front of it so that other devices can connect. Use `tools/check-server.mjs` to check whether your own server follows the document.

</details>

<details>
<summary>Development</summary>

```bash
npm ci
npm test
npm run typecheck
cp .dev.vars.example .dev.vars   # set USAGE_TOKEN
npm run dev
```

</details>

## License

[Elastic License 2.0](LICENSE). You may host it for yourself and modify it. You may not offer it to others as a hosted service.
