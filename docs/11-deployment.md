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
