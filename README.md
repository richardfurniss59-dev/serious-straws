# serious-straws
Website for Serious Straws, hat maker in Māpua, Nelson Tasman. Live at https://seriousstraws.co.nz

Deployed by Cloudflare Workers Builds from the `main` branch (worker `serious-straws`, static assets in `public/`).

- `public/index.html` – the site
- `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt` – search and AI answer-engine files
- `public/favicon.svg`, `public/og.png` – icon and social sharing image
- `wrangler.jsonc` – Cloudflare settings (worker name, custom domains)

## Owner admin
- `/admin` – Morley's page for adding hats, photos, prices and stock. Protected by Cloudflare Access (one-time email code) plus a token check in `src/index.js`.
- Data: D1 database `serious-straws` (hats, photos); photos in R2 bucket `serious-straws-photos`, served at `/img/...`.
- Public stock feed: `/api/hats` (featured first, the rest rotate daily, NZ time).
- Edit the site design in `site/template.html`, then run `python3 site/build.py` to regenerate `public/index.html`.
