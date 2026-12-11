# Workspace Setup

You can set up the workspace manually, with the included setup script, or with an agent skill.

The app deploys with the [`cf` CLI](https://developers.cloudflare.com/cf/) (a dev dependency of `apps/web`; Wrangler is not used). See committed `apps/web/cloudflare.config.ts`. The setup script sets the project values (worker name and site URLs) at the top of the file. Never put secrets in the config file, plus it is not recommended to specify `accountId` there in public repos.

## Pre-Setup

### Editor Configuration

If you use VSCode review `.vscode/settings.json` and customize to your liking; otherwise you can also safely delete this directory.

Review `.editorconfig` and adjust to your preferences or delete this file.

## Cloudflare Account

This applies to every setup option below.

`cf` must be authenticated to your Cloudflare account (it keeps its own login, separate from Wrangler's). Sign in and list the accounts of your login:

```sh
pnpm --filter web exec cf auth login
pnpm --filter web exec cf accounts list
```

It's recommended to explicitly set the account ID in `apps/web/.env` even if your Cloudflare credentials are not currently associated with multiple accounts. For CI set the account ID in the environment:

```sh
CLOUDFLARE_ACCOUNT_ID=<id>
```

`cf` and the Cloudflare Vite plugin load `CLOUDFLARE_*` names from `.env` files in `apps/web`; the worker never gets them (it only gets the bindings declared in `cloudflare.config.ts`).

Note that the account ID can also be specified via `accountId` in `cloudflare.config.ts` however this also exposes it in the repository. `CLOUDFLARE_ACCOUNT_ID` in the environment takes precedence over `accountId`.

## Setup Options

Every option sets the site URLs (`SITE_URL` and `PREVIEW_SITE_URL`) that the app is served from: your custom domain, or `https://<worker_name>.<subdomain>.workers.dev` (the preview worker is `<worker_name>-preview`).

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

Run `pnpm install` to install dependencies then `pnpm typegen` to generate types (`cf workers types` and react-router types):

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

The script is safe to re-run: `.dev.vars` is never overwritten without `--force` (which writes a `.bak` first), and when the workspace name is unchanged the worker name and site URLs default to the current values in `cloudflare.config.ts`.

Pass `--yes` (with `--name`, `--worker`, `--site-url`, ...) to run unattended; or `--help` to view all option flags.

### Option 3: Agent Workspace Setup Skill

Ask your agent to set up the workspace: the `cx-workspace-setup` skill asks for each value (workspace and app name, description, worker name, Cloudflare account, production and preview URLs or a custom domain), shows the planned changes, and applies them after you confirm.

The skill runs the setup script, plus sets `APP_NAME` and the default description, adds a custom domain, and lists what is left to do (refer to [checklist.md](./checklist.md)).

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

`pnx skills update` updates skills to their latest versions and changes the lockfile. Skills are instructions for agents: review the changes before committing them.

### Custom skills

Custom skills for the workspace use the `cx-` prefix and are committed (refer to `.gitignore`):

- `cx-og-image`: makes the Open Graph image (`apps/web/public/images/og-default.png`) from an HTML template
- `cx-workspace-setup`: sets up the template for a new project (refer to [Option 3](#option-3-agent-workspace-setup-skill))

Each one lives in `.agents/skills/cx-<name>`, the directory that most agents read (Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, and others). Claude Code reads `.claude/skills`, so it gets a relative symlink, the same layout the `skills` CLI uses for the skills it installs:

```sh
ln -s ../../.agents/skills/cx-<name> .claude/skills/cx-<name>
```

The `skills` CLI lists custom skills as `untracked` and leaves them alone: `install`, `update`, and `check` only handle skills in the lockfile, and `remove --all` skips untracked skills (remove one by name to delete it).

On Windows, git checks out symlinks as plain text files unless symlinks are enabled (`git config core.symlinks true` with Developer Mode on): without them, copy the skill directory into `.claude/skills` instead.

If you do not use Claude Code you can safely delete `CLAUDE.md` and the `.claude` directory if they exist.

## Customization

Review the application configuration files listed in [apps/web/README.md](../apps/web/README.md#config).

Customize the application:

- `apps/web/app/constants.ts` - app constants (e.g. `APP_NAME`, etc.)
- `apps/web/app/seo.ts` - site-wide SEO values (default title, description, share image; refer to [seo.md](./seo.md))
- `apps/web/public` - public assets (e.g. `favicon.ico`, `apple-touch-icon`, etc.)

## Environments and Secrets

Refer to [environment.md](./environment.md) for the modes of `cloudflare.config.ts`, deploy scripts, adding an environment, and setting secrets locally and for each deployed worker.

## Additional Considerations

The following considerations are omitted from this repository because they can vary significantly depending on project requirements and team preferences:

Consider enforcement of commit message style with tools like `@commitlint/cli` + `@commitlint/config-conventional`; use them alongside tools such as `lefthook` or `husky` to run commitlint on commit.
