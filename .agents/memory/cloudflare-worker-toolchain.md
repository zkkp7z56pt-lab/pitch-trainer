---
name: Cloudflare Worker toolchain
description: Keep Wrangler's compatibility date aligned with its bundled local runtime.
---

When adjusting Cloudflare Workers configuration, test with the project's pinned Wrangler before choosing a newer `compatibility_date`. Wrangler's bundled local `workerd` can support a shorter date range than Cloudflare's hosted runtime. This workspace also enforces a 24-hour minimum package release age, so a just-published Wrangler version may be blocked temporarily.

**Why:** `wrangler dev` refuses to start when the configured date is newer than its bundled runtime supports; bypassing the package-age gate is not appropriate just to use the newest CLI.

**How to apply:** Upgrade Wrangler only after its release is allowed by the workspace policy, then advance the compatibility date once the bundled runtime supports it.
