# Deploy Pitch Trainer to Cloudflare Workers

Cloudflare's current Git-connected setup for a new static site uses Workers.
Pitch Trainer is a browser-only React/Vite app, so it can be served as static
assets without a backend or database.

## Cloudflare Git build settings

Connect the private `pitch-trainer` GitHub repository and use the repository
root as the Worker root directory. Enter these values:

| Setting | Value |
| --- | --- |
| Project name | `pitch-trainer` |
| Production branch | `main` |
| Root directory | Repository root (leave blank if optional) |
| Build command | `pnpm --filter @workspace/trombone-tutor run build:cloudflare` |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |

For the first public deployment, leave **Enable preview builds** off unless you
want branch-preview sites. Leave **Protect with Cloudflare Access** off for a
public student app.

The root `wrangler.jsonc` points Wrangler to the Vite build output and configures
single-page-app fallback for routes such as `/composer`. The deploy command
publishes that output to the project's `workers.dev` address. The app's
`build:cloudflare` script supplies the Vite `PORT` and `BASE_PATH` values.

## Publish and update

After saving the settings, deploy the `main` branch. Cloudflare provides a
`*.workers.dev` HTTPS address. Later, commit and push changes to `main` to
trigger another build and deployment.

The Workers address is enough to use the app without buying a domain. A custom
domain is optional and may have a registration cost.

## Build locally

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/trombone-tutor run build:cloudflare
npx wrangler deploy
```
