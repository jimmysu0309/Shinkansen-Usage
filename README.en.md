**English** | [繁體中文](README.md)

# Shinkansen Usage

See the translation usage of all your [Shinkansen](https://github.com/jimmysu0309/shinkansen) devices together: how much you spent, on which device, with which models.

You host the server yourself. The data stays in your own account and the author cannot see it. Cloudflare's free plan is enough for personal use.

## Set up (Cloudflare)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jimmysu0309/Shinkansen-Usage)

1. Press the button and sign in to Cloudflare and GitHub
2. When asked for `USAGE_TOKEN`, paste a random string of at least 16 characters and keep a copy
3. When it is deployed, note the address, for example `https://shinkansen-usage.your-name.workers.dev`

The database is created automatically.

If the page says it cannot fetch the repository contents, your network has usually used up GitHub's anonymous request limit (60 per hour, shared by every device on that network). Wait up to an hour and try again, switch networks (a phone hotspot, for example), or deploy from the command line as shown below.

<details>
<summary>Deploy from the command line</summary>

```bash
git clone https://github.com/jimmysu0309/Shinkansen-Usage
cd Shinkansen-Usage
npm install
npx wrangler login
npm run deploy
npx wrangler secret put USAGE_TOKEN
```

</details>

## Connect Shinkansen

On each device, open Shinkansen settings → Usage → Usage across devices. Enter the server address, the token and a device name, then press Link. Records already on that device are uploaded too.

You can then see the result in two places:

- **The Usage tab in Shinkansen**: choose all devices or a single one
- **The server address**: open it in a browser and enter the token. You can also delete a device's data here

## What is uploaded

Time, domain, model, token counts, estimated cost and segment count. Full addresses and titles are included only if you turn that option on. API keys, source text and translations are never uploaded.

Clearing records in Shinkansen only clears that device. Delete the server's copy on the server page.

## Without Cloudflare

Shinkansen can connect to any server that follows the [API document](docs/API.md). [`examples/node-server.mjs`](examples/node-server.mjs) is a working example that only needs Node.js:

```bash
USAGE_TOKEN=<at least 16 characters> node examples/node-server.mjs
```

Use `tools/check-server.mjs` to check whether your own server follows the document.

## Development

```bash
npm install
npm test
npm run typecheck
cp .dev.vars.example .dev.vars   # set USAGE_TOKEN
npm run dev
```

## License

[Elastic License 2.0](LICENSE). You may host it for yourself and modify it. You may not offer it to others as a hosted service.
