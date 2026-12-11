# Environments and Secrets

Worker configuration, deploy scripts, and secrets for each environment.

Refer to [setup.md](./setup.md) for the first setup of the workspace and the Cloudflare account.

## Environments

`apps/web/cloudflare.config.ts` is a function of the Vite mode (`--mode`) that returns the whole configuration for that mode (nothing is inherited or merged):

- `development` (the default of `pnpm dev`): local dev server
- `preview`: a separate worker named `<worker_name>-preview`
- `production` (the default of builds): the production worker, also used by `vite preview` and the e2e tests

Deploy scripts build with the mode then deploy the build (`cf deploy --prebuilt` deploys the mode recorded in the build). From the workspace root:

- `pnpm run deploy` - production (`run` is required: `pnpm deploy` is a built-in pnpm command)
- `pnpm deploy:preview` - preview (`react-router build --mode preview`)
- `pnpm --filter web run deploy:version` - upload a production version without deploying it (refer to [checklist.md](./checklist.md))

Wrangler's `--env` and `CLOUDFLARE_ENV` (in Cloudflare docs) do not apply: build with `--mode`.

To add an environment:

- handle its mode in `cloudflare.config.ts` (worker name, vars, and bindings)
- add its name to `ENVIRONMENT` in `apps/web/app/env.server.ts`
- set its `LOG_LEVEL` (refer to [logging.md](./logging.md))
- add a deploy script to `apps/web/package.json` that builds with `--mode <name>`

## Secrets

Secrets are declared with `bindings.secret()` in `cloudflare.config.ts` and their values are set outside it. A deploy fails by design when a declared secret is not set.

Locally, only the values of declared secrets are loaded from `.dev.vars` (or `.dev.vars.<mode>` when it exists, instead of `.dev.vars`).

Vars such as `ENVIRONMENT` and `SITE_URL` always come from `cloudflare.config.ts` for the mode: the dev server (`pnpm dev`) uses the `development` values and local previews (`pnpm --filter web preview`) the `production` values.

Generated types (`pnpm typegen`) include the declared bindings only.

`apps/web/workers/app.ts` validates secrets and variables with the schema in `apps/web/app/env.server.ts` when the worker starts, so a deploy or the dev server fails with a message that names each invalid variable. Loaders, actions, and middleware read the validated values with `context.get(envContext)`.

### Module Scope

Anything that holds a secret or variable should be created when handling a request instead of in module scope, e.g. not `const client = new ApiClient(env.API_KEY)` at the top of a file:

- module scope runs once per isolate (an instance of the worker that handles many requests)
- when only secrets or variables change (`cf workers secrets update` or the dashboard), Cloudflare may keep using isolates that are already running, so a value created at module scope keeps the previous secret
- the `env` of each request has the new values: `workers/app.ts` parses it for each request, and the toast middleware creates its cookie storage for each request

### Deployed Secrets

Use a different value for each environment. `cf` cannot set a secret on a worker that does not exist yet: pass the secrets of the first deploy of each worker in a file (`.env` or JSON format) kept outside the repository, e.g. from `apps/web`:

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
