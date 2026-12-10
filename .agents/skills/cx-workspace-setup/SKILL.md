---
name: cx-workspace-setup
description: Set up this template for a new project - workspace and app name, description, Cloudflare worker name, production and preview URLs or a custom domain, Cloudflare account - by asking first, showing the planned changes, then running the setup script and editing the rest. Use when asked to set up, personalize, initialize, or rename the workspace or app, or to change its worker name or domain. Safe to run again.
---

# Workspace setup

`docs/setup.md` is the reference for setup: read it first.

`scripts/setup.ts` (`pnpm setup:workspace`) does the exact parts: package.json, the project values at the top of
`apps/web/cloudflare.config.ts` (`WORKER_NAME`, `SITE_URL`, `PREVIEW_SITE_URL`), `apps/web/.dev.vars` with generated
secrets, the README title, and optionally a git reset. This skill asks the questions, runs the script with every flag
set, and edits what the script does not cover.

## Procedure

1. Read the current state (read only) and tell the user what is already set up:
   - `package.json`: `name`, `description`, `author`, `license`
   - `APP_NAME` in `apps/web/app/constants.ts`; `defaultDescription` in `apps/web/app/seo.ts`
   - `apps/web/cloudflare.config.ts`: `WORKER_NAME`, `SITE_URL`, `PREVIEW_SITE_URL`, `domains`, `workersDev`,
     `previewUrls`, `accountId`
   - `apps/web/.dev.vars`: whether it exists, and `grep -c __GENERATE_SECRET__` only. Never read or print its values.
   - `README.md`: the title and a `Preview:` line with the template's URL
   - Cloudflare account: `accountId` in `apps/web/cloudflare.config.ts`, `printenv CLOUDFLARE_ACCOUNT_ID`, and whether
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
   - worker name (lowercase letters, digits, and dashes): the current `WORKER_NAME` when the workspace name is
     unchanged, otherwise `<workspace name>-web`
   - Cloudflare account, and where to save it when the login has more than one (refer to "Cloudflare account" below)
   - production URL: workers.dev (`https://<worker>.<subdomain>.workers.dev`) or a custom domain. For workers.dev ask
     for the account subdomain (refer to "Account subdomain" below).
   - preview URL: `https://<worker>-preview.<subdomain>.workers.dev`
   - custom domain only: turn off `workersDev` and `previewUrls` in production (refer to `docs/checklist.md`): ask
   - fresh clone only: reset git history (deletes `.git`, then `git init` with everything staged): no
3. Show the plan: each file with its current and new values, and the commands to run. Wait for a yes. A git reset needs
   a second yes of its own after saying that it deletes the history of the template.
4. Apply:
   - no `node_modules`: `pnpm install` (the script imports `@clack/prompts`)
   - run the script from the repo root with every value as a flag (quote each value):

     ```sh
     pnpm setup:workspace --yes --name=<name> --description=<text> --author=<text> --worker=<worker> \
       --site-url=<url> --preview-site-url=<url> [--reset-git]
     ```

     Leave out `--description` or `--author` to keep the current value; an empty `--author=` removes it. The script
     sets the three constants in `cloudflare.config.ts`, creates a missing `.dev.vars`, and skips one that exists.
   - never pass `--force`: it replaces `.dev.vars` (and its secrets) with new values. A new worker name deploys a new
     worker: its secrets must be set again, and the old worker keeps running until it is deleted.
   - `APP_NAME` in `apps/web/app/constants.ts` and `defaultDescription` in `apps/web/app/seo.ts` (the share image `alt`
     uses `APP_NAME`)
   - Cloudflare account: save it where the user chose (refer to "Cloudflare account" below)
   - `README.md`: remove the `Preview:` line with the template's URL
   - custom domain: in `cloudflare.config.ts` add `domains: ['<host>']` for the production mode only (e.g. spread
     `...(environment === 'production' ? { domains: ['<host>'] } : {})` into `worker`). If the user turns off
     `workersDev` and `previewUrls`, turn them off for production only (e.g. `workersDev: environment !== 'production'`)
     when the preview URL is on workers.dev. Check names against the types of `cf/config` (`WorkerConfig`).
   - leave `Acme` in `packages/seo` and `docs/seo.md` alone: it is sample config that does not depend on the app
5. Verify: `pnpm typegen`, `pnpm check`, `pnpm typecheck`, `pnpm test`; offer `pnpm test:e2e` (the expected titles come
   from `APP_NAME`). Show `git status`: `cloudflare.config.ts` is committed with the other changes.
6. If the name or a domain changed, offer to make a matching `og-default.png` with the `cx-og-image` skill
   (`.agents/skills/cx-og-image/SKILL.md`).
7. List what is left (do not change it):
   - pass the secrets of each environment with the first deploy (`--secrets-file`): refer to "Secrets" in
     `docs/setup.md` (the user runs it)
   - the rest of "Project Identity" in `docs/checklist.md`: favicons, demo content (home page, example route,
     `GITHUB_REPO_URL` in `apps/web/app/routes/(site)/index/components/sections.tsx`), license, a README for the project,
     `compatibilityDate`
   - "Domain and DNS" in `docs/checklist.md` for a custom domain

## Cloudflare account

`cf` takes the account from `CLOUDFLARE_ACCOUNT_ID` in its environment, or else from `accountId` in
`cloudflare.config.ts`. `cf` and the Cloudflare Vite plugin load `CLOUDFLARE_*` names from `.env` files in the
directory they run in (`apps/web` for the package scripts); the worker never gets them. `cf` keeps its own login (not
Wrangler's).

List the accounts of the user's login from the repo root (prints only ids and names; Cloudflare's default account
name contains the owner's email):

```sh
DO_NOT_TRACK=1 pnpm --filter web exec cf accounts list | node --input-type=module -e "
let input = ''
for await (const chunk of process.stdin) input += chunk
for (const account of JSON.parse(input)) console.log(account.id, account.name)
"
```

If it fails the user is not logged in: suggest `! pnpm --filter web exec cf auth login`, or ask for the account ID.

- `CLOUDFLARE_ACCOUNT_ID` in the shell or `accountId` in `cloudflare.config.ts`: use it, and check that it is in the
  list.
- `apps/web/.env` or `apps/web/.env.local` exists: do not read or edit it. Ask the user whether it sets
  `CLOUDFLARE_ACCOUNT_ID` and which account in the list that is. If it does not, the user adds the line.
- not set and one account: nothing to save.
- not set and more than one account: ask which one, and save it in `apps/web/.env`, only when the file does not exist:
  create it with `# <account name>` and `CLOUDFLARE_ACCOUNT_ID=<id>` (gitignored: each developer sets their own; CI
  sets it in its environment). `accountId` in `cloudflare.config.ts` also works but commits the account ID: only
  when the user asks for it.

## Account subdomain

`cf` has no command for the workers.dev subdomain of an account. Ask the user for it: it is shown under Workers & Pages
in the Cloudflare dashboard, in the URL that the first `cf deploy` prints, and from the Cloudflare API
(https://developers.cloudflare.com/api/workers/subdomains/methods/get/, which needs an API token the user creates). An
account without a subdomain gets one when the user registers it in the dashboard. Without it, keep
`https://<worker>.workers.dev` and list adding the subdomain under what is left (the script prints it as a next step).

## Rules

- Never deploy or set secrets; never add Wrangler or a Wrangler config file.
- Never read or print the values in `.dev.vars`; never read `.env` files.
- A second run changes only the values the user changes.
- If `docs/setup.md`, the script, and the repo disagree, say so instead of guessing.
