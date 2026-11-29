# Deploy Pitch Trainer to Cloudflare Pages

> The selected route for the current Cloudflare dashboard is Workers static
> hosting. Follow `CLOUDFLARE_WORKERS.md` for that setup. This file is retained
> only as an alternative Pages deployment guide.

Pitch Trainer is a static React/Vite app. It uses the browser microphone and local
browser storage; it does not need a server or database for its current features.

## Connect the project

1. Push this whole repository to a GitHub repository. Keep the root
   `pnpm-workspace.yaml`, `pnpm-lock.yaml`, and `lib/` directory; the app uses the
   workspace configuration and shared API client package.
2. In Cloudflare, open **Workers & Pages**, create a **Pages** project, and connect
   the GitHub repository.
3. Use these build settings:

   | Setting | Value |
   | --- | --- |
   | Root directory | `.` (repository root) |
   | Framework preset | None |
   | Build command | `pnpm --filter @workspace/trombone-tutor run build:cloudflare` |
   | Build output directory | `artifacts/trombone-tutor/dist/public` |

4. Deploy. Cloudflare provides a `*.pages.dev` address. Later pushes to the
   production branch will rebuild and publish the site.

The build script sets the required `PORT` and `BASE_PATH` values. Cloudflare Pages
serves the root `index.html` for unmatched routes, so client-side routes such as
`/composer` can load directly.

## Custom domain

The `pages.dev` address is enough to use the app without buying a domain. To use
your own domain, connect a domain you own from the Pages project's custom-domain
settings and follow Cloudflare's DNS instructions. Domain registration may have
an annual cost.

## Build locally

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/trombone-tutor run build:cloudflare
```

The deployable files will be in `artifacts/trombone-tutor/dist/public`.
