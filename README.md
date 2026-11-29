# wedding.huydao.org

Static wedding site served from Cloudflare Workers Static Assets (`wedding-huydao-org`) at `https://wedding.huydao.org`. There is no build step.

## Structure

- **`index.html`, `css/`, `js/`, `data/`, `assets/`:** Public site files uploaded to Cloudflare.
- **`wrangler.jsonc`:** Worker config, static asset directory (`.`), and custom domain binding (`wedding.huydao.org`).
- **`.assetsignore`:** Excludes config, scripts, docs, and local files from the edge bundle.
- **`deploy.sh`:** Authenticates with Cloudflare if needed and deploys the Worker.

## Prerequisites

1. **Install Node.js (v20+):** Wrangler requires Node.js and runs via `npx` (bundled with Node.js). Install it from [nodejs.org](https://nodejs.org/), with Homebrew (`brew install node`), or with `nvm`:

   ```bash
   node -v && npx -v   # verify both are available
   ```

2. **Cloudflare account:** Must own the active `huydao.org` DNS zone.

## Preview locally

```bash
npx --yes wrangler dev
```

Starts a local dev server using `wrangler.jsonc` so you can verify changes before deploying.

## Deploy

```bash
./deploy.sh
```

The script checks `wrangler whoami`, opens the browser login flow (`wrangler login`) if no session is active, and runs `wrangler deploy`. Cloudflare creates or updates the `wedding-huydao-org` Worker, binds `wedding.huydao.org`, and manages the DNS record and TLS certificate.

To deploy non-interactively with an API token:

```bash
CLOUDFLARE_API_TOKEN="<token>" ./deploy.sh
```

## Notes and edge cases

- **Existing DNS record:** Delete any manual DNS record for `wedding.huydao.org` in Cloudflare before the first deploy so Wrangler can attach the Custom Domain.
- **Excluded files:** Any new local-only file or directory added to the repo root must be listed in `.assetsignore` because `assets.directory` is `.`.
- **Asset size limit:** Cloudflare Workers Static Assets rejects individual files over 25 MiB.
