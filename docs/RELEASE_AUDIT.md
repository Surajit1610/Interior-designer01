# Phase 7 release audit

Reviewed the implementation against AGENTS.md, the approved requirements and the implementation plan. Coverage included public content and caching, CMS and media lifecycle, authorization and authentication, enquiry and consultation transactions, pricing, email delivery, analytics, and CSV exports.

## Findings addressed

- Runtime authentication now rejects read-only demo mode against a database without the isolated demo suffix. Provisioning uses the same guard. Admin and auth responses add crawler, framing and referrer protections.
- Estimate and media endpoints now share the existing MongoDB request limiter. Public settings use an allowlist projection. Public listings avoid fetching galleries and long-form project content, and the unfiltered portfolio uses the featured-order index.
- Added contextual WhatsApp entry points for projects, services and estimates, using only public context and the configured business number.
- Added dashboard breadcrumbs and active navigation state. The default test command now covers every test suite.

## Verification

- Lint, strict type checking and production build passed. All 21 automated tests passed against an isolated MongoDB replica set. npm's configured advisory registry reported zero known dependency vulnerabilities at audit time.
- Database coverage includes authentication roles and reset token behavior, validation, seed idempotency, CMS transactions and media reference protection, enquiry replay, scheduling collisions, stale prices, provider failure simulation, analytics and CSV formula handling.

- Playwright against the production build verified mobile reduced-motion homepage content and layout, sign-in and logout, anonymous denial, no-store and noindex controls, settings privacy, WhatsApp context, unpublishing and republishing including sitemap invalidation, estimate-to-enquiry entry, consultation submission, dashboard rendering and filtered CSV download.

## Remaining release limits

- Live Cloudinary upload/deletion and live Resend reset and transactional delivery require provider test credentials and were not verified. Standard Cloudinary delivery URLs can be accessed by anyone who has the URL, including for assets attached to drafts.
- Media cleanup and missed email dispatches require an administrator to process them. No automatic cleanup or retry worker runs in this deployment.
- The production proxy, HTTPS cookies, request limits and cache policy require verification on the deployed origin. No production-scale benchmark or cross-browser visual baseline comparison was performed.
- Lead contact search uses bounded literal input with a case-insensitive substring match and can scan candidate records. Analytics and CSV should be benchmarked on representative production volumes. Editorial selectors have bounded lists and do not provide a full media or project picker search.
- The dashboard uses native tables and simple server-driven controls. It does not use TanStack Table or date-fns. Full keyboard, screen-reader and cross-browser acceptance testing is outstanding.
