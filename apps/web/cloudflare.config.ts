import { bindings, defineConfig } from 'cf/config'

/*
 * Project values: `pnpm setup:workspace` sets them (refer to `docs/setup.md`).
 *
 * These are public (the site URLs are served to everyone). Never put secrets or the account ID here: declare secrets
 * with `bindings.secret()` and keep `CLOUDFLARE_ACCOUNT_ID` in `apps/web/.env` (gitignored) or the CI environment.
 */
const WORKER_NAME = 'aardvark-web'
const SITE_URL = 'https://aardvark-web.bitcurve.workers.dev'
const PREVIEW_SITE_URL = 'https://aardvark-web-preview.bitcurve.workers.dev'

/**
 * Cloudflare Worker configuration for `cf` and the Cloudflare Vite plugin.
 *
 * Modes (`--mode`; Vite defaults to `development` for dev and `production` for builds):
 * - `development`: local dev (`pnpm dev`)
 * - `preview`: the `<name>-preview` Worker (`pnpm deploy:preview`)
 * - any other mode uses the production values, including `vite preview` and e2e tests
 *
 * Vars are set here for every mode. Local secrets come from `.dev.vars` (refer to `.dev.vars.example`) and deployed
 * secrets are set with `cf workers secrets` (refer to `docs/environment.md`).
 *
 * @see https://developers.cloudflare.com/cf/projects/cloudflare-config/
 */
export default defineConfig(({ mode }) => {
  const environment = mode === 'development' || mode === 'preview' ? mode : 'production'

  return {
    worker: {
      name: environment === 'preview' ? `${WORKER_NAME}-preview` : WORKER_NAME,
      entrypoint: './workers/app.ts',
      compatibilityDate: '2026-11-17',
      compatibilityFlags: ['nodejs_compat'],
      observability: {
        enabled: true,
        headSamplingRate: 1, // log every request (default); a lower rate drops all logs of a request including errors
        redactQueryString: true, // remove query strings from urls: they may contain tokens or personal data
        issues: { enabled: true }, // group errors and 5xx responses
      },
      workersDev: true, // <name>.<subdomain>.workers.dev
      previewUrls: true, // a URL for each uploaded version (see the deploy:version script)
      env: {
        // `text<string>` types vars as `string` (vs. the literal value of the mode that generated the types)
        ENVIRONMENT: bindings.text<string>(environment),
        // trace | debug | info | warning | error | fatal
        LOG_LEVEL: bindings.text<string>(environment === 'development' ? 'debug' : 'info'),
        SITE_URL: bindings.text<string>(
          { development: 'http://localhost:5173', preview: PREVIEW_SITE_URL, production: SITE_URL }[environment],
        ),
        TOAST_COOKIE_SECRET: bindings.secret(),
        CF_VERSION_METADATA: bindings.versionMetadata(),
      },
    },
  }
})
