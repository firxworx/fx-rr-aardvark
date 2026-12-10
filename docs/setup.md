# Workspace Setup

You can set up the workspace manually, with the included setup script, or with an agent skill.

The app deploys with the [`cf` CLI](https://developers.cloudflare.com/cf/) (a dev dependency of `apps/web`; Wrangler
is not used). Its configuration `apps/web/cloudflare.config.ts` is committed: the setup script sets the project values (worker name and site URLs) at the top of the file. They are public, so never put secrets or the account ID there.

## Pre-Setup

### Editor Configuration

If you use VSCode review `.vscode/settings.json` and customize to your liking; otherwise you can also safely delete this directory.

Review `.editorconfig` and adjust to your preferences or delete this file.

## Cloudflare Account

This applies to every setup option below.

`cf` must be authenticated to your Cloudflare account. Sign in and list the accounts of your login:

```sh
pnpm --filter web exec cf auth login
pnpm --filter web exec cf accounts list
```

It's recommended to explicitly set the account ID in `apps/web/.env` even if your Cloudflare credentials are not currently associated with multiple accounts (this file is gitignored: each developer sets their own; for CI set it in the environment):

```sh
CLOUDFLARE_ACCOUNT_ID=<id>
```

`cf` and the Cloudflare Vite plugin load `CLOUDFLARE_*` names from `.env` files in `apps/web`; the worker never gets
them (it only gets the bindings declared in `cloudflare.config.ts`).

Your account ID can also be specified via `accountId` in `cloudflare.config.ts` however this also exposes it in the
repository.

## Development Environment

Set `SITE_URL` and `PREVIEW_SITE_URL` in `apps/web/cloudflare.config.ts` to the URLs the
app is served from: your custom domain, or `https://<worker_name>.<subdomain>.workers.dev` (the preview worker is
`<worker_name>-preview`).

The `cf` CLI does not have a command that shows your `workers.dev` subdomain. You can find it:

- under _Workers & Pages_ in the Cloudflare dashboard
- in the output of the `cf deploy` command
- via the Cloudflare API (https://developers.cloudflare.com/api/workers/subdomains/methods/get/)

### Option 1: Manual Setup

Review and edit the fields in `package.json` including `name`, `description`, `author`, etc.

Set `WORKER_NAME`, `SITE_URL`, and `PREVIEW_SITE_URL` at the top of `apps/web/cloudflare.config.ts`.

Copy `.dev.vars` (local secrets) from the example:

```sh
cd apps/web
cp .dev.vars.example .dev.vars
```

Generate a value for each `__GENERATE_SECRET__` in `.dev.vars` with `openssl rand -base64 32`.

Run `pnpm install` to install dependencies then `pnpm typegen` to generate types (`cf workers types` and react-router
types):

```sh
pnpm install
pnpm typegen
```

### Option 2: Setup Script

The setup script helps automate several manual setup steps. You can run it to personalize a fresh clone of this repo.

The setup script will prompt for workspace name, worker name, site URLs, etc.

```bash
pnpm install
pnpm setup:workspace
```

The script is at `scripts/setup.ts` and does the following:

- `package.json`: set `name`, `description`, and `author` (a blank description or author keeps the current value)
- `apps/web/cloudflare.config.ts`: set the worker name and site URLs (`WORKER_NAME`, `SITE_URL`, `PREVIEW_SITE_URL`)
- `apps/web/.dev.vars`: create from `apps/web/.dev.vars.example`
  - generate a secret for every value with placeholder `__GENERATE_SECRET__`
- `README.md`: rewrite title
- optionally reset git history

The script is safe to re-run: `.dev.vars` is never overwritten without `--force` (which writes a `.bak` first), and when
the workspace name is unchanged the worker name and site URLs default to the current values in `cloudflare.config.ts`.

Pass `--yes` (with `--name`, `--worker`, `--site-url`, ...) to run unattended; or `--help` to view all option flags.

### Option 3: Agent Workspace Setup Skill

Ask your agent to set up the workspace: the `cx-workspace-setup` skill asks for each value (workspace and app name,
description, worker name, Cloudflare account, production and preview URLs or a custom domain), shows the planned
changes, and applies them after you confirm.

The skill runs the setup script, plus sets `APP_NAME` and the default description, adds a custom domain,
and lists what is left to do (refer to [checklist.md](./checklist.md)).

You can safely run the skill again, e.g. to change the worker name or a domain later.

## Agent Skills

AI coding agent skills are managed using the [skills CLI](https://www.skills.sh/docs/cli).

`skills-lock.json` pins a few skills for agents (react-router, modern-web-guidance) to a commit of their source.

Installed skills (`.agents/skills`, `.claude/skills`) are not committed to the repository; restore them from the lockfile with the `skills` CLI (`pnx` runs a package like `pnpm dlx` and is the `pnpm` equivalent to `npx`):

```sh
pnx skills install --dry-run    # show what would be installed
pnx skills install              # restore from skills-lock.json (experimental)
```

Review the lockfile and remove any skills that your project does not need.

`pnx skills update` updates skills to their latest versions and changes the lockfile. Skills are instructions for
agents: review the changes before committing them.

### Custom skills

Custom skills for the workspace use the `cx-` prefix and are committed (refer to `.gitignore`):

- `cx-og-image`: makes the Open Graph image (`apps/web/public/images/og-default.png`) from an HTML template
- `cx-workspace-setup`: sets up the template for a new project (refer to [Option 3](#option-3-agent-workspace-setup-skill))

Each one lives in `.agents/skills/cx-<name>`, the directory that most agents read (Codex, Cursor, Gemini CLI, GitHub
Copilot, OpenCode, and others). Claude Code reads `.claude/skills`, so it gets a relative symlink, the same layout the
`skills` CLI uses for the skills it installs:

```sh
ln -s ../../.agents/skills/cx-<name> .claude/skills/cx-<name>
```

The `skills` CLI lists custom skills as `untracked` and leaves them alone: `install`, `update`, and `check` only handle
skills in the lockfile, and `remove --all` skips untracked skills (remove one by name to delete it).

On Windows, git checks out symlinks as plain text files unless symlinks are enabled (`git config core.symlinks true`
with Developer Mode on): without them, copy the skill directory into `.claude/skills` instead.

If you do not use Claude Code you can safely delete `CLAUDE.md` and the `.claude` directory if they exist.

## Customization

Review the react-router application config files:

- `apps/web/react-router.config.ts`
- `apps/web/vite.config.ts`
- `apps/web/cloudflare.config.ts` (Cloudflare worker configuration)

Customize the application:

- `apps/web/app/constants.ts` - app constants (e.g. `APP_NAME`, etc.)
- `apps/web/app/seo.ts` - site-wide SEO values (default title, description, share image; refer to [seo.md](./seo.md))
- `apps/web/public` - public assets (e.g. `favicon.ico`, `apple-touch-icon`, etc.)

## Environments

`apps/web/cloudflare.config.ts` is a function of the Vite mode (`--mode`) that returns the whole configuration for
that mode (nothing is inherited or merged):

- `development` (the default of `pnpm dev`): local dev server
- `preview`: a separate worker named `<worker_name>-preview`
- `production` (the default of builds): the production worker, also used by `vite preview` and the e2e tests

Deploy scripts build with the mode then deploy the build (`cf deploy --prebuilt` deploys the mode recorded in the
build):

- `pnpm --filter web run deploy` - production
- `pnpm --filter web run deploy:preview` - preview (`react-router build --mode preview`)
- `pnpm --filter web run deploy:version` - upload a production version without deploying it (refer to
  [checklist.md](./checklist.md))

`CLOUDFLARE_ENV` no longer selects an environment: use `--mode` when building.

To add an environment:

- handle its mode in `cloudflare.config.ts` (worker name, vars, and bindings)
- add its name to `ENVIRONMENT` in `apps/web/app/env.server.ts`
- set its `LOG_LEVEL` (refer to [logging.md](./logging.md))
- add a deploy script to `apps/web/package.json` that builds with `--mode <name>`

## Secrets

### Explicit Declaration

Secrets are declared with `bindings.secret()` in `cloudflare.config.ts` and their values are set outside it. A deploy
fails by design when a declared secret is not set. `apps/web/workers/app.ts` validates secrets and variables with the
schema in `apps/web/app/env.server.ts`.

Locally, only the values of declared secrets are loaded from `.dev.vars` (or `.dev.vars.<mode>` when it exists, instead
of `.dev.vars`).

Vars such as `ENVIRONMENT` and `SITE_URL` always come from `cloudflare.config.ts` for the mode: the dev
server (`pnpm dev`) uses the `development` values and local previews (`pnpm --filter web preview`) the `production`
values.

Generated types (`pnpm typegen`) include the declared bindings only.

### Working with Secrets & Environment Variables

`apps/web/workers/app.ts` validates environment variables when the worker starts, so a deploy or the dev server fails
with a message that names each invalid variable. Loaders, actions, and middleware read the validated values with
`context.get(envContext)`.

Anything that holds a secret or variable should be created when handling a request instead of in module scope, e.g.
not `const client = new ApiClient(env.API_KEY)` at the top of a file.

Details regarding module scope, env caching, and the Cloudflare workers runtime:

- module scope runs once per isolate (an instance of the worker that handles many requests)
- when only secrets or variables change (`cf workers secrets update` or the dashboard), Cloudflare may keep using
  isolates that are already running, so a value created at module scope keeps the previous secret
- the `env` of each request has the new values: `workers/app.ts` parses it for each request, and the toast middleware
  creates its cookie storage for each request

Use a different value for each environment. `cf` cannot set a secret on a worker that does not exist yet: pass the
secrets of the first deploy of each worker in a file (`.env` or JSON format) kept outside the repository, e.g. from
`apps/web`:

```sh
printf 'TOAST_COOKIE_SECRET=%s\n' "$(openssl rand -base64 32)" > ~/secrets.production.env
pnpm run deploy --secrets-file ~/secrets.production.env  # deploy:preview for the preview worker
rm ~/secrets.production.env
```

To change a secret of a deployed worker (this deploys a new version), from `apps/web`:

```sh
openssl rand -base64 32 | pnpm exec cf workers secrets update TOAST_COOKIE_SECRET --worker <worker_name> --type secret_text
```

Use `<worker_name>-preview` for the preview worker.

## Development

Run the dev server from workspace root:

```bash
pnpm dev
```

## Additional Considerations

The following considerations are omitted from this repository because they can vary significantly depending on project
requirements and team preferences:

Consider enforcement of commit message style with tools like `@commitlint/cli` + `@commitlint/config-conventional`;
use them alongside tools such as `lefthook` or `husky` to run commitlint on commit.
