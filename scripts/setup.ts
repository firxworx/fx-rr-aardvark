/**
 * Workspace setup for a fresh clone of this template.
 *
 * Personalizes the workspace (name, description, author), sets the project values (worker name and
 * site URLs) in `apps/web/cloudflare.config.ts`, and creates `apps/web/.dev.vars` from
 * `.dev.vars.example` with freshly generated secrets.
 *
 * `.dev.vars` is never overwritten unless `--force` is passed (which writes a `.bak` copy first).
 * The description and author are kept unless new values are given, and when the workspace name is
 * unchanged the worker name and site URLs default to the current values in `cloudflare.config.ts`,
 * so the script is safe to re-run.
 *
 * Usage:
 *   pnpm setup:workspace
 *   pnpm setup:workspace --yes --name=my-app
 *   node scripts/setup.ts --yes --name=my-app --worker=my-app-web --site-url=https://my-app.example.com
 *
 * Flags:
 *   --name=<name>          workspace name for package.json (default: directory name)
 *   --description=<text>   package.json description (default: keep the current description)
 *   --author=<text>        package.json author; empty removes the field (default: keep the current author)
 *   --worker=<name>        cloudflare worker name (default: <name>-web)
 *   --site-url=<url>       production SITE_URL (default: https://<worker>.workers.dev: add your account subdomain)
 *   --preview-site-url=<url>
 *                          preview SITE_URL (default: derived from worker name and SITE_URL)
 *   --reset-git            reinitialize git history (destructive: deletes .git)
 *   --force                overwrite an existing .dev.vars (backed up to .dev.vars.bak)
 *   --yes                  non-interactive: accept flags and defaults without prompting
 *   --help                 print this usage
 */

import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { ConfirmOptions, TextOptions } from '@clack/prompts'
import { cancel, confirm, intro, isCancel, log, note, outro, text } from '@clack/prompts'

/** Names of the project value constants in `cloudflare.config.ts` (each a single-quoted string on its own line). */
const CONFIG_CONSTANTS = {
  workerName: 'WORKER_NAME',
  siteUrl: 'SITE_URL',
  previewSiteUrl: 'PREVIEW_SITE_URL',
} as const

type ConfigValueKey = keyof typeof CONFIG_CONSTANTS

/** Project values in `cloudflare.config.ts`. */
type ConfigValues = Record<ConfigValueKey, string>

/** Matches a `.dev.vars.example` assignment whose value is the generated-secret token. */
const GENERATE_SECRET_REGEX = /^(\s*)([A-Z0-9_]+)(\s*=\s*)["']?__GENERATE_SECRET__["']?\s*$/

/** Byte length of generated secrets (32 bytes base64-encodes to 44 characters). */
const SECRET_BYTE_LENGTH = 32

/** npm package name rules (unscoped or scoped), lowercase only. */
const PACKAGE_NAME_REGEX = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/

/** Cloudflare worker script name rules. */
const WORKER_NAME_REGEX = /^[a-z0-9][a-z0-9-]{0,62}$/

/** A workers.dev host without the account subdomain (`<worker>.workers.dev`), which is never a real URL. */
const WORKERS_DEV_WITHOUT_SUBDOMAIN_REGEX = /^[^.]+\.workers\.dev$/

const MAX_PACKAGE_NAME_LENGTH = 214

const USAGE = `
Usage: pnpm setup:workspace [flags]

  --name=<name>          workspace name for package.json (default: directory name)
  --description=<text>   package.json description (default: keep the current description)
  --author=<text>        package.json author; empty removes the field (default: keep the current author)
  --worker=<name>        cloudflare worker name (default: <name>-web)
  --site-url=<url>       production SITE_URL (default: https://<worker>.workers.dev: add your account subdomain)
  --preview-site-url=<url>
                         preview SITE_URL (default: derived from worker name and SITE_URL)
  --reset-git            reinitialize git history (destructive: deletes .git)
  --force                overwrite an existing .dev.vars (backed up to .dev.vars.bak)
  --yes                  non-interactive: accept flags and defaults without prompting
  --help                 print this usage
`.trim()

interface SetupAnswers {
  workspaceName: string
  /** `undefined` keeps the current description. */
  description: string | undefined
  /** `undefined` keeps the current author; an empty string removes the field. */
  author: string | undefined
  workerName: string
  siteUrl: string
  previewSiteUrl: string
  isResetGit: boolean
}

/** Outcome of a single file step, reported in the summary. */
interface StepResult {
  label: string
  detail: string
  isApplied: boolean
}

/** Validates a workspace (npm package) name; returns an error message or `undefined` when valid. */
function validateWorkspaceName(value: string | undefined): string | undefined {
  const name = value?.trim() ?? ''

  if (name.length === 0) {
    return 'Workspace name is required'
  }

  if (name.length > MAX_PACKAGE_NAME_LENGTH) {
    return `Workspace name must be ${MAX_PACKAGE_NAME_LENGTH} characters or fewer`
  }

  if (!PACKAGE_NAME_REGEX.test(name)) {
    return 'Workspace name must be lowercase with no spaces (npm package name rules)'
  }

  return undefined
}

/** Validates a cloudflare worker name; returns an error message or `undefined` when valid. */
function validateWorkerName(value: string | undefined): string | undefined {
  const name = value?.trim() ?? ''

  if (name.length === 0) {
    return 'Worker name is required'
  }

  if (!WORKER_NAME_REGEX.test(name)) {
    return 'Worker name must be lowercase alphanumeric with dashes (max 63 characters)'
  }

  return undefined
}

/**
 * Validates a production site URL.
 * Mirrors the constraints enforced by the `SITE_URL` schema in `apps/web/app/env.server.ts`.
 */
function validateSiteUrl(value: string | undefined): string | undefined {
  const siteUrl = value?.trim() ?? ''

  if (siteUrl.length === 0) {
    return 'SITE_URL is required'
  }

  if (siteUrl.endsWith('/')) {
    return 'SITE_URL must not have a trailing slash to support CORS, cookies, and canonical URLs'
  }

  let parsed: URL

  try {
    parsed = new URL(siteUrl)
  } catch {
    return 'SITE_URL must be a valid absolute URL (e.g. https://example.com)'
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return 'SITE_URL must use http or https'
  }

  // written into a single-quoted string in cloudflare.config.ts
  if (/['\\\s]/.test(siteUrl)) {
    return 'SITE_URL must not contain quotes, backslashes, or whitespace'
  }

  return undefined
}

/** Applies a validator to a flag value and exits with its message when invalid. */
function assertFlag(value: string, validate: (value: string | undefined) => string | undefined, flag: string): string {
  const message = validate(value)

  if (message !== undefined) {
    console.error(`Invalid ${flag}: ${message}`)
    process.exit(1)
  }

  return value.trim()
}

/** Resolves the workspace root from this script's location and asserts it looks like the workspace. */
function resolveWorkspaceRoot(): string {
  const workspaceRoot = resolve(dirname(import.meta.dirname))

  if (!existsSync(join(workspaceRoot, 'pnpm-workspace.yaml'))) {
    console.error(`Could not locate the workspace root (no pnpm-workspace.yaml at ${workspaceRoot})`)
    process.exit(1)
  }

  return workspaceRoot
}

/**
 * Derives the default preview URL: `cloudflare.config.ts` names the preview worker `<worker>-preview` so a production
 * URL of `https://<worker>.<subdomain>.workers.dev` maps to `https://<worker>-preview.<subdomain>.workers.dev`.
 * The account subdomain is unknown for a production URL with a custom domain.
 */
function getDefaultPreviewSiteUrl(workerName: string, siteUrl: string): string {
  const { hostname } = new URL(siteUrl)
  const isWorkersDev = hostname.startsWith(`${workerName}.`) && hostname.endsWith('.workers.dev')
  const parentDomain = isWorkersDev ? hostname.slice(workerName.length + 1) : 'workers.dev'

  return `https://${workerName}-preview.${parentDomain}`
}

/** Resolves prompt input to the prompt's default when the user submits nothing. */
function withDefault(value: string | undefined, defaultValue: string): string {
  return value === undefined || value.trim().length === 0 ? defaultValue : value
}

/** Resolves blank prompt input to `undefined` (keep the current value). */
function blankToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? ''

  return trimmed.length === 0 ? undefined : trimmed
}

function readPackageJson(packageJsonPath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(packageJsonPath, 'utf8')) as Record<string, unknown>
}

/** Matches the line that declares a project value constant in `cloudflare.config.ts`. */
function getConfigConstantRegex(constantName: string): RegExp {
  return new RegExp(`^const ${constantName} = '([^'\\\\]*)'$`, 'm')
}

/** Reads the project values from `cloudflare.config.ts`; `undefined` when the file or a constant is missing. */
function readConfigValues(configPath: string): ConfigValues | undefined {
  if (!existsSync(configPath)) {
    return undefined
  }

  const contents = readFileSync(configPath, 'utf8')
  const values: Partial<ConfigValues> = {}

  for (const [key, constantName] of Object.entries(CONFIG_CONSTANTS) as [ConfigValueKey, string][]) {
    const value = contents.match(getConfigConstantRegex(constantName))?.[1]

    if (value === undefined) {
      return undefined
    }

    values[key] = value
  }

  return values as ConfigValues
}

/**
 * Returns next steps for the site URLs written to `cloudflare.config.ts`: a workers.dev URL needs the account
 * subdomain, and a custom domain needs to be added to the worker.
 */
function getSiteUrlNextSteps(answers: SetupAnswers): string[] {
  const steps: string[] = []
  const hostnames = [answers.siteUrl, answers.previewSiteUrl].map((siteUrl) => new URL(siteUrl).hostname)

  if (hostnames.some((hostname) => WORKERS_DEV_WITHOUT_SUBDOMAIN_REGEX.test(hostname))) {
    steps.push(
      'Add your account subdomain to the site URLs in apps/web/cloudflare.config.ts: https://<worker>.<subdomain>.workers.dev',
    )
  }

  const [productionHostname] = hostnames

  if (productionHostname !== undefined && !productionHostname.endsWith('.workers.dev')) {
    steps.push(
      `Add ${productionHostname} as a custom domain (worker.domains) in apps/web/cloudflare.config.ts (see docs/checklist.md)`,
    )
  }

  return steps
}

/** Generates a base64 secret suitable for cookie/session signing. */
function generateSecret(): string {
  return randomBytes(SECRET_BYTE_LENGTH).toString('base64')
}

/**
 * Updates the root `package.json` with the given identity; key order is preserved.
 * An undefined description or author is kept as is; an empty author removes the field.
 */
function applyPackageJson(packageJsonPath: string, answers: SetupAnswers): StepResult {
  const packageJson = readPackageJson(packageJsonPath)
  const hasAuthor = packageJson.author !== undefined

  packageJson.name = answers.workspaceName

  if (answers.description !== undefined) {
    packageJson.description = answers.description
  }

  if (answers.author !== undefined && answers.author.length > 0) {
    packageJson.author = answers.author
  } else if (answers.author !== undefined) {
    delete packageJson.author
  }

  writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8')

  return {
    label: 'package.json',
    detail: `name: ${answers.workspaceName}${hasAuthor && answers.author === '' ? ' (author removed)' : ''}`,
    isApplied: true,
  }
}

/** Sets the project values (worker name and site URLs) in `apps/web/cloudflare.config.ts`. */
function applyCloudflareConfig(configPath: string, answers: SetupAnswers): StepResult {
  const label = 'apps/web/cloudflare.config.ts'

  if (!existsSync(configPath)) {
    return { label, detail: 'skipped: not found', isApplied: false }
  }

  const current = readFileSync(configPath, 'utf8')
  let contents = current

  for (const [key, constantName] of Object.entries(CONFIG_CONSTANTS) as [ConfigValueKey, string][]) {
    const regex = getConfigConstantRegex(constantName)

    if (!regex.test(contents)) {
      console.error(`Could not find \`const ${constantName} = '...'\` in ${label}`)
      process.exit(1)
    }

    contents = contents.replace(regex, () => `const ${constantName} = '${answers[key]}'`)
  }

  if (contents === current) {
    return { label, detail: 'skipped: already up to date', isApplied: false }
  }

  writeFileSync(configPath, contents, 'utf8')

  return { label, detail: `updated: ${answers.workerName}`, isApplied: true }
}

/**
 * Creates `apps/web/.dev.vars` from the example file, replacing each secret token with its own
 * freshly generated secret.
 */
function applyDevVars(examplePath: string, devVarsPath: string, isForce: boolean): StepResult {
  const label = 'apps/web/.dev.vars'

  if (!existsSync(examplePath)) {
    return { label, detail: `skipped: ${basename(examplePath)} not found`, isApplied: false }
  }

  if (existsSync(devVarsPath) && !isForce) {
    return { label, detail: 'skipped: already exists (use --force to overwrite)', isApplied: false }
  }

  let secretCount = 0

  const contents = readFileSync(examplePath, 'utf8')
    .split('\n')
    .map((line) => {
      const match = line.match(GENERATE_SECRET_REGEX)

      if (match === null) {
        return line
      }

      secretCount += 1

      return `${match[1]}${match[2]}${match[3]}${generateSecret()}`
    })
    .join('\n')

  const isOverwrite = existsSync(devVarsPath)

  if (isOverwrite) {
    copyFileSync(devVarsPath, `${devVarsPath}.bak`)
  }

  writeFileSync(devVarsPath, contents, 'utf8')

  return {
    label,
    detail: `${isOverwrite ? 'overwritten' : 'created'}: ${secretCount} secret(s) generated`,
    isApplied: true,
  }
}

/** Rewrites the README title to the workspace name when the first line is a heading. */
function applyReadmeTitle(readmePath: string, workspaceName: string): StepResult {
  const label = 'README.md'

  if (!existsSync(readmePath)) {
    return { label, detail: 'skipped: not found', isApplied: false }
  }

  const lines = readFileSync(readmePath, 'utf8').split('\n')
  const [firstLine] = lines

  if (firstLine === undefined || !firstLine.startsWith('# ')) {
    return { label, detail: 'skipped: no title heading on the first line', isApplied: false }
  }

  if (firstLine === `# ${workspaceName}`) {
    return { label, detail: 'skipped: title already up to date', isApplied: false }
  }

  lines[0] = `# ${workspaceName}`
  writeFileSync(readmePath, lines.join('\n'), 'utf8')

  return { label, detail: `title set to ${workspaceName}`, isApplied: true }
}

/** Deletes the template's git history and initializes a fresh repository with everything staged. */
function applyGitReset(workspaceRoot: string): StepResult {
  const label = 'git history'

  rmSync(join(workspaceRoot, '.git'), { recursive: true, force: true })

  execFileSync('git', ['init', '-b', 'main'], { cwd: workspaceRoot, stdio: 'ignore' })
  execFileSync('git', ['add', '-A'], { cwd: workspaceRoot, stdio: 'ignore' })

  return { label, detail: 'reinitialized on branch main (changes staged, nothing committed)', isApplied: true }
}

/** Exits cleanly when a prompt is cancelled (ctrl+c) so a partial run never writes files. */
function exitCancelled(): never {
  cancel('Setup cancelled. No files were changed.')
  process.exit(0)
}

/** Text prompt that resolves to the entered value or exits when cancelled. */
async function promptText(options: TextOptions): Promise<string> {
  const value = await text(options)

  if (isCancel(value)) {
    exitCancelled()
  }

  return value
}

/** Confirm prompt that resolves to the answer or exits when cancelled. */
async function promptConfirm(options: ConfirmOptions): Promise<boolean> {
  const value = await confirm(options)

  if (isCancel(value)) {
    exitCancelled()
  }

  return value
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      name: { type: 'string' },
      description: { type: 'string' },
      author: { type: 'string' },
      worker: { type: 'string' },
      'site-url': { type: 'string' },
      'preview-site-url': { type: 'string' },
      'reset-git': { type: 'boolean' },
      force: { type: 'boolean' },
      yes: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })

  if (values.help === true) {
    console.log(USAGE)
    process.exit(0)
  }

  const workspaceRoot = resolveWorkspaceRoot()
  const packageJsonPath = join(workspaceRoot, 'package.json')
  const readmePath = join(workspaceRoot, 'README.md')
  const configPath = join(workspaceRoot, 'apps/web/cloudflare.config.ts')
  const examplePath = join(workspaceRoot, 'apps/web/.dev.vars.example')
  const devVarsPath = join(workspaceRoot, 'apps/web/.dev.vars')

  const isForce = values.force === true
  const isNonInteractive = values.yes === true
  const hasGitRepository = existsSync(join(workspaceRoot, '.git'))

  const packageJson = readPackageJson(packageJsonPath)
  const currentWorkspaceName = typeof packageJson.name === 'string' ? packageJson.name : undefined
  const currentDescription = typeof packageJson.description === 'string' ? packageJson.description : ''
  const hasAuthor = packageJson.author !== undefined
  const currentConfigValues = readConfigValues(configPath)

  /**
   * Returns the current config value when the workspace name and all values it derives from are unchanged (a re-run),
   * otherwise the derived default.
   */
  const getDefault = (
    workspaceName: string,
    key: ConfigValueKey,
    derived: string,
    upstream: Partial<ConfigValues> = {},
  ): string => {
    const isUnchanged =
      currentConfigValues !== undefined &&
      workspaceName === currentWorkspaceName &&
      Object.entries(upstream).every(
        ([upstreamKey, value]) => currentConfigValues[upstreamKey as ConfigValueKey] === value,
      )

    return isUnchanged ? currentConfigValues[key] : derived
  }

  const defaultWorkspaceName = basename(workspaceRoot)

  const flagWorkspaceName =
    values.name === undefined ? undefined : assertFlag(values.name, validateWorkspaceName, '--name')
  const flagWorkerName =
    values.worker === undefined ? undefined : assertFlag(values.worker, validateWorkerName, '--worker')
  const flagSiteUrl =
    values['site-url'] === undefined ? undefined : assertFlag(values['site-url'], validateSiteUrl, '--site-url')
  const flagPreviewSiteUrl =
    values['preview-site-url'] === undefined
      ? undefined
      : assertFlag(values['preview-site-url'], validateSiteUrl, '--preview-site-url')

  let answers: SetupAnswers

  if (isNonInteractive) {
    const workspaceName = flagWorkspaceName ?? assertFlag(defaultWorkspaceName, validateWorkspaceName, '--name')
    const workerName =
      flagWorkerName ??
      assertFlag(getDefault(workspaceName, 'workerName', `${workspaceName}-web`), validateWorkerName, '--worker')

    const siteUrl =
      flagSiteUrl ?? getDefault(workspaceName, 'siteUrl', `https://${workerName}.workers.dev`, { workerName })

    const previewSiteUrl =
      flagPreviewSiteUrl ??
      getDefault(workspaceName, 'previewSiteUrl', getDefaultPreviewSiteUrl(workerName, siteUrl), {
        workerName,
        siteUrl,
      })

    answers = {
      workspaceName,
      description: values.description?.trim(),
      author: values.author?.trim(),
      workerName,
      siteUrl,
      previewSiteUrl,
      isResetGit: values['reset-git'] === true && hasGitRepository,
    }
  } else {
    intro('workspace setup')

    const workspaceName =
      flagWorkspaceName ??
      (await promptText({
        message: 'Workspace name',
        placeholder: defaultWorkspaceName,
        defaultValue: defaultWorkspaceName,
        validate: (value) => validateWorkspaceName(withDefault(value, defaultWorkspaceName)),
      }))

    const description =
      values.description?.trim() ??
      blankToUndefined(
        await promptText({
          message:
            currentDescription.length > 0 ? 'Description (blank to keep the current one)' : 'Description (optional)',
          ...(currentDescription.length > 0 ? { placeholder: currentDescription } : {}),
        }),
      )

    // to remove an author pass `--author=` (an empty value)
    const author =
      values.author?.trim() ??
      blankToUndefined(
        await promptText({
          message: hasAuthor ? 'Author (blank to keep the current author)' : 'Author (optional)',
          placeholder: 'Ada Lovelace <ada@example.com> (https://example.com)',
        }),
      )

    const defaultWorkerName = getDefault(workspaceName, 'workerName', `${workspaceName}-web`)

    const workerName =
      flagWorkerName ??
      (await promptText({
        message: 'Cloudflare Worker name',
        placeholder: defaultWorkerName,
        defaultValue: defaultWorkerName,
        validate: (value) => validateWorkerName(withDefault(value, defaultWorkerName)),
      }))

    const defaultSiteUrl = getDefault(workspaceName, 'siteUrl', `https://${workerName}.workers.dev`, { workerName })

    const siteUrl =
      flagSiteUrl ??
      (await promptText({
        message: 'Production SITE_URL',
        placeholder: defaultSiteUrl,
        defaultValue: defaultSiteUrl,
        validate: (value) => validateSiteUrl(withDefault(value, defaultSiteUrl)),
      }))

    const defaultPreviewSiteUrl = getDefault(
      workspaceName,
      'previewSiteUrl',
      getDefaultPreviewSiteUrl(workerName, siteUrl),
      { workerName, siteUrl },
    )

    const previewSiteUrl =
      flagPreviewSiteUrl ??
      (await promptText({
        message: 'Preview SITE_URL',
        placeholder: defaultPreviewSiteUrl,
        defaultValue: defaultPreviewSiteUrl,
        validate: (value) => validateSiteUrl(withDefault(value, defaultPreviewSiteUrl)),
      }))

    const isResetGit =
      hasGitRepository &&
      (values['reset-git'] === true ||
        (await promptConfirm({
          message: 'Reset git history? (deletes .git and starts a fresh repository)',
          initialValue: false,
        })))

    answers = {
      workspaceName,
      description,
      author,
      workerName,
      siteUrl,
      previewSiteUrl,
      isResetGit,
    }
  }

  const cloudflareConfigResult = applyCloudflareConfig(configPath, answers)

  const results: StepResult[] = [
    applyPackageJson(packageJsonPath, answers),
    cloudflareConfigResult,
    applyDevVars(examplePath, devVarsPath, isForce),
    applyReadmeTitle(readmePath, answers.workspaceName),
  ]

  if (answers.isResetGit) {
    results.push(applyGitReset(workspaceRoot))
  }

  const summary = results
    .map((result) => `${result.isApplied ? '✓' : '○'} ${result.label} — ${result.detail}`)
    .join('\n')

  const hasNodeModules = existsSync(join(workspaceRoot, 'node_modules'))

  const nextSteps = [
    ...(hasNodeModules ? [] : ['pnpm install']),
    'pnpm typegen',
    'pnpm dev',
    'Review apps/web/cloudflare.config.ts and commit it (set CLOUDFLARE_ACCOUNT_ID in apps/web/.env to deploy)',
    ...(cloudflareConfigResult.isApplied ? getSiteUrlNextSteps(answers) : []),
  ]
    .map((step) => `- ${step}`)
    .join('\n')

  if (isNonInteractive) {
    console.log(summary)
    console.log(`\nNext:\n${nextSteps}`)
    return
  }

  note(summary, 'Summary')
  log.info(`Next steps:\n${nextSteps}`)
  outro('Workspace ready.')
}

await main()
