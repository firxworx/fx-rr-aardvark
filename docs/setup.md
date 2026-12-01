# Workspace Setup

You can set up the workspace manually, with the included setup script, or with an agent skill.

After setup remove the `apps/web/wrangler.jsonc` entry from `.gitignore` and commit this file (the setup script and
the skill can do this for you).

## Pre-Setup

### Editor Configuration

If you use VSCode review `.vscode/settings.json` and customize to your liking; otherwise you can also safely delete this directory.

Review `.editorconfig` and adjust to your preferences or delete this file.

## Cloudflare Account

This applies to every setup option below.

If your Cloudflare login has access to more than one account, `wrangler` will prompt which account to use for each
command and will fail where it cannot ask (e.g. CI or an agent).

Set the account ID in one of two ways:

- Add `apps/web/.env` with `CLOUDFLARE_ACCOUNT_ID=<id>` (gitignored: each developer sets their own): `wrangler` loads
  `.env` and `.env.local` from the directory it runs in into its own environment (the worker only gets names declared
  under `vars` or `secrets.required`)
- Add `"account_id": "<id>"` at the top level of `wrangler.jsonc` once setup creates it (committed: everyone on your
  team and CI use the same account; an account ID is not a secret)

To list the Cloudflare accounts associated with your login run:

```sh
pnpm --filter web exec wrangler whoami
```

## Development Environment

Whichever option you use, set each `SITE_URL` var in `wrangler.jsonc` to the URL the app is served from: your custom
domain, or `https://<worker_name>.<subdomain>.workers.dev` (the preview worker is `<worker_name>-preview`). The
`wrangler` CLI has no command that shows your `workers.dev` subdomain: find it under Workers & Pages in the Cloudflare
dashboard, or let the `cx-workspace-setup` skill look it up with the Cloudflare API.

### Option 1: Manual Setup

Review and edit the fields in `package.json` including `name`, `description`, `author`, etc.

Copy example wrangler config and `.dev.vars` then edit the values to suit your project:

```sh
cd apps/web
cp .dev.vars.example .dev.vars
cp wrangler.template.jsonc wrangler.jsonc
```

Replace the `__PLACEHOLDER__` values in both files.

Generate a value for each secret in `.dev.vars` with `openssl rand -base64 32`.

Run `pnpm install` to install dependencies then `pnpm typegen` to generate types (generates wrangler types):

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
- `apps/web/wrangler.jsonc`: create from `apps/web/wrangler.template.jsonc` and set properties
- `apps/web/.dev.vars`: create from `apps/web/.dev.vars.example`
  - generate a secret for every value with placeholder `__GENERATE_SECRET__`
- `README.md`: rewrite title
- `.gitignore`: optionally remove `apps/web/wrangler.jsonc` so it can be committed
- optionally reset git history

Existing files are never overwritten without `--force` (which writes a `.bak` first) so the script is safe to re-run.

Pass `--yes` (with `--name`, `--worker`, `--site-url`, ...) to run unattended; or `--help` to view all option flags.

### Option 3: Agent Workspace Setup Skill

Ask your agent to set up the workspace: the `cx-workspace-setup` skill asks for each value (workspace and app name,
description, worker name, Cloudflare account, production and preview URLs or a custom domain), shows the planned
changes, and applies them after you confirm.

The skill runs the setup script, plus sets `APP_NAME` and the default description, adds a custom domain route,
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

Customize the application:

- `apps/web/app/constants.ts` - app constants (e.g. `APP_NAME`, etc.)
- `apps/web/app/seo.ts` - site-wide SEO values (default title, description, share image; refer to [seo.md](./seo.md))
- `apps/web/public` - public assets (e.g. `favicon.ico`, `apple-touch-icon`, etc.)

## Environments

The top level of `apps/web/wrangler.jsonc` is the production environment. The `preview` environment is defined under
`env` and deploys as a separate worker named `<worker_name>-preview`.

- `pnpm --filter web run deploy` - production
- `pnpm --filter web run deploy:preview` - preview

The Cloudflare Vite plugin selects the environment at build time with `CLOUDFLARE_ENV` (set by the scripts).
Do not select an environment with `wrangler deploy --env`: it has no effect on a production build, which deploys to the
production worker.

To add an environment:

- add it under `env` in `wrangler.jsonc` with its own `vars`, `secrets`, and bindings (these are not inherited)
- add its name to `ENVIRONMENT` in `apps/web/app/env.server.ts`
- set its `LOG_LEVEL` (refer to [logging.md](./logging.md))
- add a deploy script to `apps/web/package.json`

## Secrets

### Explicit Declaration

This workspace requires secrets to be declared in `secrets.required` in `wrangler.jsonc` (per environment). Deployments
fail by design when a required secret is not set. `apps/web/workers/app.ts` validates secrets and variables with the
schema in `apps/web/app/env.server.ts`.

When `secrets.required` is set, only names in `vars` or `secrets.required` are:

- loaded from `.dev.vars`
- included in Cloudflare generated types (`pnpm typegen`)

Builds include only the declared secrets so local previews (`pnpm --filter web preview`) use the `vars` of the built
environment (e.g. `ENVIRONMENT` is `production`). The dev server (`pnpm dev`) also applies overrides of `vars` from
`.dev.vars` (e.g. `ENVIRONMENT` is `development`).

### Working with Secrets & Environment Variables

`apps/web/workers/app.ts` validates environment variables when the worker starts, so a deploy or the dev server fails
with a message that names each invalid variable. Loaders, actions, and middleware read the validated values with
`context.get(envContext)`.

Anything that holds a secret or variable should be created when handling a request instead of in module scope, e.g.
not `const client = new ApiClient(env.API_KEY)` at the top of a file.

Details regarding module scope, env caching, and the Cloudflare workers runtime:

- module scope runs once per isolate (an instance of the worker that handles many requests)
- when only secrets or variables change (`wrangler secret put` or the dashboard), Cloudflare may keep using isolates
  that are already running, so a value created at module scope keeps the previous secret
- the `env` of each request has the new values: `workers/app.ts` parses it for each request, and the toast middleware
  creates its cookie storage for each request

Set secrets before the first deploy and whenever a value changes. Use a different value for each environment.

For example to create `TOAST_COOKIE_SECRET`, change your working directory to `apps/web` and run:

```sh
openssl rand -base64 32 | pnpm wrangler secret put TOAST_COOKIE_SECRET --env=""      # production
openssl rand -base64 32 | pnpm wrangler secret put TOAST_COOKIE_SECRET --env=preview # preview
```

If a worker does not exist yet (e.g. it has never been deployed) wrangler creates a draft worker that reserves the name to hold the secret.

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
