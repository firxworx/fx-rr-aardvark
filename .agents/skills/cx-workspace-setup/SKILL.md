---
name: cx-workspace-setup
description: Set up this template for a new project - workspace and app name, description, Cloudflare worker name, production and preview URLs or a custom domain, committing wrangler.jsonc - by asking first, showing the planned changes, then running the setup script and editing the rest. Use when asked to set up, personalize, initialize, or rename the workspace or app, or to change its worker name or domain. Safe to run again.
---

# Workspace setup

`docs/setup.md` is the reference for setup: read it first.

`scripts/setup.ts` (`pnpm setup:workspace`) does the exact parts: package.json, `apps/web/wrangler.jsonc` from
`wrangler.template.jsonc`, `apps/web/.dev.vars` with generated secrets, the README title, and optionally the
`.gitignore` entry and a git reset. This skill asks the questions, runs the script with every flag set, and edits what
the script does not cover.

## Procedure

1. Read the current state (read only) and tell the user what is already set up:
   - `package.json`: `name`, `description`, `author`, `license`
   - `APP_NAME` in `apps/web/app/constants.ts`; `defaultDescription` in `apps/web/app/seo.ts`
   - `apps/web/wrangler.jsonc`: whether it exists; `name`, `SITE_URL` (top level and `env.preview`), `routes`,
     `workers_dev`, `preview_urls`; any `__PLACEHOLDER__` left
   - `apps/web/.dev.vars`: whether it exists, and `grep -c __GENERATE_SECRET__` only. Never read or print its values.
   - `.gitignore`: whether it still has the `apps/web/wrangler.jsonc` entry
   - `README.md`: the title and a `Preview:` line with the template's URL
   - Cloudflare account: `account_id` in `apps/web/wrangler.jsonc`, `printenv CLOUDFLARE_ACCOUNT_ID`, and whether
     `apps/web/.env` and `apps/web/.env.local` exist (`test -e` only: never read them, they may hold secrets such as
     `CLOUDFLARE_API_TOKEN`)
   - `git remote get-url origin`: the template repo (`fx-rr-aardvark`) means a fresh clone
   - whether `node_modules` exists
2. Ask every question in one round (use the question tool if there is one, otherwise a numbered list), each with its
   default:
   - workspace name (npm package name rules): the current `name`, or the directory name for a fresh clone
   - app display name (`APP_NAME`): the workspace name in title case
   - description (package.json and `defaultDescription`): the current one
   - author (optional): the current one
   - worker name (lowercase letters, digits, and dashes): `<workspace name>-web`
   - Cloudflare account, and where to save it when the login has more than one (refer to "Cloudflare account" below)
   - production URL: workers.dev (`https://<worker>.<subdomain>.workers.dev`) or a custom domain. For workers.dev
     offer to look up the account subdomain (refer to "Account subdomain" below) or let the user type it.
   - preview URL: `https://<worker>-preview.<subdomain>.workers.dev`
   - commit `apps/web/wrangler.jsonc` (removes it from `.gitignore`): yes
   - custom domain only: turn off `workers_dev` and `preview_urls` in production (refer to `docs/checklist.md`): ask
   - fresh clone only: reset git history (deletes `.git`, then `git init` with everything staged): no
3. Show the plan: each file with its current and new values, and the commands to run. Wait for a yes. A git reset needs
   a second yes of its own after saying that it deletes the history of the template.
4. Apply:
   - no `node_modules`: `pnpm install` (the script imports `@clack/prompts`)
   - run the script from the repo root with every value as a flag (quote each value):

     ```sh
     pnpm setup:workspace --yes --name=<name> --description=<text> --author=<text> --worker=<worker> \
       --site-url=<url> --preview-site-url=<url> [--commit-wrangler-config] [--reset-git]
     ```

     Leave out `--description` or `--author` to keep the current value; an empty `--author=` removes it. The script
     creates a missing `wrangler.jsonc` or `.dev.vars` and skips one that exists.
   - never pass `--force`: it replaces `wrangler.jsonc` with the template. When `wrangler.jsonc` exists and the worker
     name or a URL changed, edit `name` and both `SITE_URL` values in place and keep the comments. A new worker name
     deploys a new worker: its secrets must be set again, and the old worker keeps running until it is deleted.
   - `APP_NAME` in `apps/web/app/constants.ts` and `defaultDescription` in `apps/web/app/seo.ts` (the share image `alt`
     uses `APP_NAME`)
   - Cloudflare account: save it where the user chose (refer to "Cloudflare account" below)
   - `README.md`: remove the `Preview:` line with the template's URL
   - custom domain: add `"routes": [{ "pattern": "<host>", "custom_domain": true }]` to the top level of
     `wrangler.jsonc`. If the user turns off `workers_dev` and `preview_urls`, set them to `true` in `env.preview` when
     the preview URL is on workers.dev (both are inherited). Check names against
     `apps/web/node_modules/wrangler/config-schema.json`.
   - leave `Acme` in `packages/seo` and `docs/seo.md` alone: it is sample config that does not depend on the app
5. Verify: `pnpm typegen`, `pnpm check`, `pnpm typecheck`, `pnpm test`; offer `pnpm test:e2e` (the expected titles come
   from `APP_NAME`). Check that `apps/web/wrangler.jsonc` has no `__[A-Z0-9_]+__` placeholder left. Show `git status`.
6. If the name or a domain changed, offer to make a matching `og-default.png` with the `cx-og-image` skill
   (`.agents/skills/cx-og-image/SKILL.md`).
7. List what is left (do not change it):
   - set each secret of each environment before the first deploy: the `wrangler secret put` commands in
     `docs/setup.md` (the user runs them)
   - the rest of "Project Identity" in `docs/checklist.md`: favicons, demo content (home page, example route,
     `GITHUB_REPO_URL` in `apps/web/app/routes/_index/components/sections.tsx`), license, a README for the project,
     `compatibility_date`
   - "Domain and DNS" in `docs/checklist.md` for a custom domain

## Cloudflare account

Wrangler takes the account from `CLOUDFLARE_ACCOUNT_ID` in its environment, or else from `account_id` in
`wrangler.jsonc`. It loads `.env` and `.env.local` from the directory it runs in (`apps/web` for the package scripts)
into its environment (the worker only gets names declared under `vars` or `secrets.required`). With neither set and a
login that has more than one account, every wrangler command asks which account, and fails where it cannot ask (CI,
agents).

List the accounts of the user's login from the repo root (prints only ids and names; Cloudflare's default account
name contains the owner's email):

```sh
WRANGLER_SEND_METRICS=false pnpm --filter web exec wrangler whoami --json | node --input-type=module -e "
let input = ''
for await (const chunk of process.stdin) input += chunk
const { accounts } = JSON.parse(input)
for (const account of accounts) console.log(account.id, account.name)
"
```

If it fails the user is not logged in: suggest `! pnpm --filter web exec wrangler login`, or ask for the account ID
and subdomain.

- `CLOUDFLARE_ACCOUNT_ID` in the shell or `account_id` in `wrangler.jsonc`: use it, and check that it is in the list.
- `apps/web/.env` or `apps/web/.env.local` exists: do not read or edit it. Ask the user whether it sets
  `CLOUDFLARE_ACCOUNT_ID` and which account in the list that is. If it does not, the user adds the line, or use
  `account_id`.
- not set and one account: nothing to save.
- not set and more than one account: ask which one, and where to save it:
  - `apps/web/.env`, only when the file does not exist: create it with `# <account name>` and
    `CLOUDFLARE_ACCOUNT_ID=<id>` (gitignored: each developer sets their own)
  - `account_id` at the top level of `wrangler.jsonc` (committed: everyone and CI use the same account; an account ID
    is not a secret)

## Account subdomain

Wrangler has no command for the workers.dev subdomain of an account, but the Cloudflare API does
(`GET /accounts/<account id>/workers/subdomain`, the same call that wrangler makes when it deploys). Look it up for
the account from "Cloudflare account" with the user's wrangler login, from the repo root. The token goes from wrangler
to the request through the pipe: never print it or put it in an argument, a variable, or a file.

```sh
WRANGLER_SEND_METRICS=false pnpm --filter web exec wrangler auth token --json | node --input-type=module -e "
let input = ''
for await (const chunk of process.stdin) input += chunk
const auth = JSON.parse(input)
const headers =
  auth.type === 'api_key' ? { 'X-Auth-Email': auth.email, 'X-Auth-Key': auth.key } : { Authorization: 'Bearer ' + auth.token }
const response = await fetch('https://api.cloudflare.com/client/v4/accounts/' + process.argv[1] + '/workers/subdomain', { headers })
const body = await response.json()
console.log(body.success ? body.result.subdomain : 'error: ' + body.errors.map((error) => error.code).join(', '))
" <account id>
```

Error `10007`: the account has no workers.dev subdomain yet. The user can register one in the Cloudflare dashboard
(Workers & Pages), or the first `wrangler deploy` asks for one.

## Rules

- Never deploy, set secrets, or run `wrangler deploy --env`.
- Never read or print the values in `.dev.vars`; never read `.env` files.
- A second run changes only the values the user changes.
- If `docs/setup.md`, the script, and the repo disagree, say so instead of guessing.
