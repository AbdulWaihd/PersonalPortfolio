# 11 — Deployment and DevOps

## Continuous integration

[CI](../.github/workflows/ci.yml) runs on pushes and pull requests. Three independent Ubuntu jobs check the .NET solution and isolated PostgreSQL tests, lint and build the React application with component tests, and build and probe the Compose stack. A newer run on the same ref cancels an older one. Coverage summaries are retained for seven days. A failing command fails its job.

The workflow has read-only repository contents access and disables persisted checkout credentials. Review the pinned action versions when updating the workflow. CI generates transient credentials on a disposable runner. Its volume cleanup applies only there. Never use that teardown command against a persistent development stack. See [GitHub's secure use guidance](https://docs.github.com/en/actions/reference/security/secure-use).

For local reproduction use the [test runbook](../PROJECT_PROGRESS.md#running-the-tests), plus `npm --prefix frontend run lint`. Check workflow syntax with `actionlint .github/workflows/ci.yml`. For Compose use the existing local stack instructions and keep both named volumes.

## Browser checks

Run `npm --prefix frontend run build` and `npm --prefix frontend run preview` with the local API running. Audit the preview URL in Chrome Lighthouse mobile mode. Compare cold loads under the same conditions. In DevTools Network verify that the public shell precedes the stage chunk and that opening a case study directly leaves Three.js unloaded. Use the Performance panel to inspect blocking work and layout shifts. Check keyboard navigation, Escape and focus return, reduced motion, missing WebGL and context restoration. An automated accessibility score covers only some user journeys.

## Production handoff for Feature 10

The preview server and generated Pages `_headers` share a [content security policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy). Keep same-origin API requests by default. Only public values belong in Vite configuration. Keep database and notification credentials on the server.

Production HTTPS API responses enable HSTS. Before deployment, configure HTTPS at the edge, validate the proxy trust boundary and verify the observed scheme and client IP for secure cookies and rate limiting. Do not trust arbitrary forwarded headers. Check the live response headers on static pages and proxied routes separately. Hosting, deployment automation, rollback and the public URL remain pending.

## Feature 10 provisioning checklist

1. Create a dedicated free Neon database. Apply `sql/01_schema.sql` then `sql/02_seed.sql` with psql and `ON_ERROR_STOP=1` using its direct TLS connection. Check five published projects and one settings row. Never copy the development database or its owner account.
   Existing databases need `sql/04_site_customization.sql` before the customization editor is deployed. This script preserves current settings and portfolio content.
2. Configure [the Render blueprint](../render.yaml) from the verified branch. Supply the Neon pooled connection in Npgsql key/value format with `SSL Mode=VerifyFull` as `ConnectionStrings__DefaultConnection`. Generate a new random 32-byte hex value for `PORTFOLIO_PROXY_KEY`. Leave the lab receiver URL unset. Verify readiness and direct API denial before publishing. Configure a separate production owner via the bootstrap variables only when provisioning sign-in, then remove both after successful bootstrap.
3. Configure Cloudflare Pages with root `frontend`, build `npm ci && npm run build`, output `dist`. Leave `VITE_API_BASE_URL` unset. Set production-only `API_ORIGIN` to the exact HTTPS Render origin without a trailing slash and store the matching proxy key as an encrypted Functions secret. Never expose production secrets to preview builds. Deploy the functions together with the assets.
4. Verify both health routes, projects, a case-study deep link, settings, owner cookies and CSRF over the Pages hostname. Test the contact flow with a labeled synthetic submission. Check cold-start fallback, request limits, and headers. Record actual URLs only after verification.
5. To roll back, restore the prior Pages deployment and compatible Render build. Preserve Neon data. If a schema change is involved, verify a database restore on a separate branch before any cutover.

### Linked Neon database

Run `npm ci` at the repository root for Neon tooling. The ignored `.neon` links the project locally. `neon env pull` targets the ignored `.env.neon` via `neon.ts`. Keep the root `.env` for local Docker and the development API. Use the direct Neon endpoint for SQL administration and the pooled endpoint for the Render connection in Npgsql format. Never expose either URL to Vite or commit credentials.
