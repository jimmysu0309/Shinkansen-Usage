# Instructions for AI agents

This repository is a small self-hosted server (Cloudflare Worker + D1 database). It collects translation usage from the user's Shinkansen devices. These instructions are for deploying it to **the user's own** Cloudflare account. The user may not be technical: explain each step briefly, in their language.

## Rules

- **Never ask for, read, print or generate the token (`USAGE_TOKEN`) yourself.** The user enters it in their own terminal or in the Cloudflare dashboard
- The user signs in to Cloudflare themselves
- `npm run deploy` writes a `database_id` into `wrangler.jsonc`. Keep it locally and never push it to `jimmysu0309/Shinkansen-Usage`
- Do not turn on Cloudflare Access for this Worker: Shinkansen could not connect
- Ask before deleting anything. Deleting the database cannot be undone

## Deploy

1. Check `node -v`. Version 22.19 or later is required
2. Get the code:

   ```bash
   git clone https://github.com/jimmysu0309/Shinkansen-Usage
   cd Shinkansen-Usage
   npm ci
   ```

3. Run `npx wrangler whoami`. If it is not signed in, ask the user to run `npx wrangler login` and approve it in the browser. Tell the user which account will be used; if there are several, ask which one
4. Run `npx wrangler deployments list`. An error saying the Worker does not exist is what you want. If it lists deployments, a Worker named `shinkansen-usage` already exists: stop and ask whether to update it (see Update)
5. Run `npm run deploy`. It creates the database and prints the address, `https://shinkansen-usage.<subdomain>.workers.dev`. If it says a workers.dev subdomain is needed, ask the user to open Workers & Pages in the Cloudflare dashboard once and choose one, then run it again
6. Ask the user to choose a token: 24 or more letters and digits from a password manager, no spaces, saved for later. Then ask them to run this **in their own terminal**, in this folder, and paste the token when asked:

   ```bash
   npx wrangler secret put USAGE_TOKEN
   ```

7. Verify without the token:

   ```bash
   curl -s -w '\n%{http_code}\n' https://<address>/v1/info
   ```

   | Result | Meaning |
   |---|---|
   | `401` | Correct: the server runs and has a token |
   | `503` `NOT_CONFIGURED` | The token is missing or shorter than 16 characters. Repeat step 6 |
   | Anything else | Wait a minute and try again: a new address can take a moment. Then read the logs with `npx wrangler tail` |

8. Ask the user to open the address in a browser and enter the token. "No records in this period" means it works
9. Tell the user how to connect each device: Shinkansen settings → Usage history → Usage across devices → enter the address, the token and a device name → Link

If you cannot run commands on the user's computer, guide them through "自己動手架設" in [README.md](README.md) (Traditional Chinese) or "Set it up yourself" in [README.en.md](README.en.md) instead.

## Update

Find out how the server was deployed. If the user has a copy of this repository in their own GitHub account, it was the button; otherwise it was the command line.

**Deployed with the button.** Cloudflare deploys again whenever the copy is pushed. Clone the user's copy, then take only `src/` from here. Do not replace `wrangler.jsonc`: it holds the user's Worker name and database.

```bash
git remote add upstream https://github.com/jimmysu0309/Shinkansen-Usage
git fetch upstream
git checkout upstream/main -- src
git diff --cached --stat
git diff HEAD upstream/main -- wrangler.jsonc
```

If the last command shows changes other than names and `database_id`, carry them over by hand. Show the user what changed, then commit and push after they agree.

**Deployed from the command line.** In the folder used for the first deployment:

```bash
git pull --autostash
npm ci
npm run deploy
```

If that folder is gone, run `npx wrangler deployments list --name <Worker name>` to confirm the Worker, clone again and run `npx wrangler d1 list`. Put the existing `database_name` and `database_id` into `wrangler.jsonc` before deploying, or the server may start with an empty database.

Then repeat step 7 of Deploy. The token and the data are kept.

## Change the token

The user runs `npx wrangler secret put USAGE_TOKEN --name <Worker name>` again, then enters the new token on every device and presses Update settings.

## Working on the code

- `docs/API.md` is the specification. Version 1 may only gain optional fields
- Run `npm test` and `npm run typecheck`. Check a running server with `tools/check-server.mjs`
- Change the English and Traditional Chinese documents together
