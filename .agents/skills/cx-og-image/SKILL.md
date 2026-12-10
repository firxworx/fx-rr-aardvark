---
name: cx-og-image
description: Make the 1200x630 Open Graph (social card) PNG of the web app from an HTML template, screenshot with Playwright. Use when asked to create, change, or regenerate the OG image, social card, share image, or og-default.png.
---

# Open Graph image

`template.html` (next to this file) is the default design: site host, brand heading, and a 2-line tagline on a dark
background.

The default output is: `apps/web/public/images/og-default.png`; `image` in `apps/web/app/seo.ts` references the corresponding pathname.

## Procedure

1. Get the values: site host (eyebrow), brand, tagline. Defaults:
   - host of `SITE_URL` (production) at the top of `apps/web/cloudflare.config.ts`
   - `APP_NAME` in `apps/web/app/constants.ts`
   - `defaultDescription` in `apps/web/app/seo.ts`

   Ask for any value that is missing or still a placeholder (such as `__SITE_URL__`), and for any design change.
2. Copy `template.html` to the scratchpad (not the repo). Set the text in the copy. Change the CSS only on request.
3. Render it from the repo root, with absolute paths for both arguments:

   ```sh
   pnpm --filter web exec node --input-type=module -e "
   import { pathToFileURL } from 'node:url'
   import { chromium } from '@playwright/test'
   const [input, output] = process.argv.slice(1)
   const browser = await chromium.launch()
   const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
   await page.goto(pathToFileURL(input).href)
   await page.screenshot({ path: output })
   await browser.close()
   " <copy.html> <repo>/apps/web/public/images/og-default.png
   ```

   No chromium: `pnpm --filter web exec playwright install chromium`.
4. Read the PNG and check: no clipped text, the tagline fits in 2 lines, contrast is good.
5. Report the file size (`ls -la`). Keep it under 100 kB: gradients, photos, and noise make PNGs large.
6. If the brand changed, update `alt` of `image` in `apps/web/app/seo.ts` to match.

## Rules

- Keep 1200x630 (`width` and `height` of `image` in `apps/web/app/seo.ts`). Keep text inside the 88px padding: some
  platforms crop the edges.
- Fonts: the template uses system fonts, so the output depends on the machine. For a fixed font, add a `@font-face`
  with a `url()` to a font file (woff2 works).
- A design change the user wants to keep: edit `template.html` in this skill too.
