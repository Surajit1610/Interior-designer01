# FORMA Studio implementation plan

## Phase 0 repository findings

- The repository has one App Router homepage. Layout and styles are in `app/layout.tsx` and `app/globals.css`. The header and footer use same-page anchors. Preserve those anchors and provide root-qualified links from new routes.
- `app/page.tsx` destructures the first static project, assumes it exists, and uses it for the Before & After image. Stillwood also links to a fixed slug. Give editorial features explicit settings references with their own media and graceful missing/unpublished states. Select the homepage lead from ordered featured projects and handle zero records.
- `components/services.tsx` directly imports five static entries and keeps selection by array index. Pass server-projected active records as props, key selection by stable ID and handle empty data. Keep crossfades and mobile inline images. `components/visual.tsx` currently assumes local WebP names. Extend it for validated local/Cloudinary sources with a scoped remote allowlist.
- `components/inquiry.tsx` performs browser-only validation, requires email and treats phone as optional. Change those requirements, add explicit consent and qualification fields, and preserve its layout and INR terminology. Add real submit states when persistence exists. Static studio contact and metadata are placeholders. Keep editorial process, journal and hero copy in source unless required by the settings scope. Retain the labelled AI imagery.
- Existing typography uses Cormorant Garamond and Manrope. Motion uses GSAP ScrollTrigger and Motion for React with reduced-motion handling. Contract checks should cover the menu, project disclosures, Stillwood, service switching and mobile layout.
- Installed baseline from `npm ls`: Node 22.14.0, Next 16.5.0, React/React DOM 19.3.1, Tailwind/PostCSS 4.3.5, TypeScript 5.9.3, GSAP 3.15.1, Motion 12.43.0 and Lucide 0.468.0. Strict TypeScript and a lockfile exist. There is no lint script, test runner, database, auth, API, admin dashboard or deployment configuration in the tracked tree. Keep the current lockfile baseline and verify new package engines and peers before locking each phase.

## Architecture

Keep App Router pages and thin actions/handlers under `app/`. Add `features/<domain>/` for validation, public DTOs and server-side service/repository code. Keep Mongo client, authorization and provider clients in server-only modules. Server Components call services directly. Client forms use shared Zod schemas and React Hook Form for complex state. Server Actions and Route Handlers enforce input and authorization and call the same services. Public reads explicitly project safe fields. Use one pooled MongoClient per server process and a replica set for transactions. No separate API server.

Use bounded queries and public cache tags for projects, categories, services, testimonials and settings. Invalidate affected lists, slugs and metadata after successful writes. Admin pages, drafts, PII and authenticated previews remain dynamic and private. Source a validated canonical base URL from configuration. Add sitemap/robots and admin noindex; robots rules are advisory. Use nonce-based CSP only if needed after compatibility testing with existing scripts and motion, and verify security headers in production.

## Proposed routes and operations

| Entry point | Operations and domain services |
| --- | --- |
| `/`, `/projects`, `/projects/[slug]`, `/services/[slug]` | `listPublicProjects`, `getPublicProject`, `listPublicCategories`, `listActiveServices`, `getPublicService`, `listPublishedTestimonials`, `getPublicSettings`. Apply category, featured/order and publication rules in repositories. |
| `/#contact`, `/consultation`, `/estimate` | Server Actions `submitEnquiry`, `requestConsultation`, `calculateEstimate`. Call `createEnquiry`, `createConsultationRequest`, `quoteEstimate` with shared validation. Public responses return only confirmation references or estimate data. |
| `/admin/login`, `/admin/forgot-password`, `/admin/reset-password`, `/api/auth/[...all]` | Better Auth Next.js handler, email/password sessions, reset and logout. Public sign-up disabled. Provision the first admin with a controlled local script calling the supported server API. Gate the actual admin role, not merely session existence. |
| `/admin`, `/admin/leads`, `/admin/leads/[id]` | `getDashboardOverview`, `listLeads`, `getLead`. Actions for manual create, edit, status transition, note, follow-up and archive. |
| `/admin/consultations`, `/admin/consultations/[id]` | `listConsultations`, `getConsultation`; actions for confirm, reschedule, complete, cancel, note and lead linking. Centralize allowed transitions and collision enforcement. |
| `/admin/projects`, `/admin/projects/[id]`, `/admin/projects/[id]/preview`, `/admin/categories` | Project/category create, edit, publish, unpublish, archive and media reorder via domain services. Preview uses the admin guard and private no-store responses. |
| `/admin/services`, `/admin/testimonials`, `/admin/budget`, `/admin/settings` | Manage status, order and content, set rates/limits, update business settings and return scoped validation errors. |
| `POST /api/admin/media/sign`, `POST /api/admin/media/complete`, `DELETE /api/admin/media/[id]` | Reserve ID and sign approved parameters, verify provider metadata before attachment, and safely delete unreferenced assets. All routes require admin. |
| `GET /api/admin/leads/export`, `/sitemap.xml`, `/robots.txt` | Export using the same validated filters as the lead table, stream bounded batches and neutralize spreadsheet formula cells. Include approved published URLs in the sitemap. |

Every admin action and handler calls a shared `requireAdmin` guard. A guard in the admin layout improves navigation but does not authorize individual operations. Use a separate demo database with outbound notifications disabled or a read-only dashboard. Production origin, secure cookie settings and password-reset redirect allowlists must be validated. Derive rate-limit identity from trusted deployment metadata, not arbitrary forwarded headers. Apply origin checks and bounded body handling before processing and redact contact details and reset URLs from logs.

## Integrity and provider boundaries

- Enquiries use per-attempt idempotency keys backed by unique indexes. Keep the same key for a retry and reject conflicting reuse. Capture explicit consent time and safe UTM values. Use bounded validation and shared MongoDB-backed public rate limits.
- Consultations retain requested and confirmed instants separately. Treat the submitted local date/time as Asia/Kolkata. Acquire unique slot records transactionally across all intervals covered by a confirmed request, replacing old locks on rescheduling and releasing them on cancellation. Keep administrative notes private.
- Estimate whole rupees deterministically. Proposed default formula is the greater of area × package rate × configured scope multiplier and the package minimum, then apply lower/upper band factors. Store integer basis points for multipliers and ranges. Server compares the displayed package version with current pricing and asks for reconfirmation on change before saving a receipt snapshot.
- Resend notifications use fixed templates, a verified sender, stable event IDs and idempotency keys. Persist the business write and notification intents in the same MongoDB transaction, then attempt delivery after commit. Provide an authenticated retry workflow with bounded attempts and sanitized failure details. Password reset remains within Better Auth and avoids persisting reset URLs in a general outbox.
- Configure Cloudinary signed presets with an image format allowlist and client upload progress. Enforce an upload limit at finalization with provider-reported bytes; use deployment/provider size controls or a bounded signed server upload path if pre-storage enforcement is required. Bind each upload to a reserved ID and check provider metadata server-side. Stage assets before linking them. Use a transaction and a shared asset record to serialize attaching versus marking an asset for deletion. Retry deletion safely and use an age-based cleanup job or controlled script for abandoned uploads.
- Use literal/allowlisted filters, bounded date ranges and cursor pagination with deterministic sort keys. Overview conversion rate is converted divided by all non-archived leads created within the selected range, based on current status, returning zero when the denominator is zero. Upcoming confirmed and follow-ups are current operational views; show which cards the date filter affects.

## Dependencies and configuration

| Phase | Planned additions |
| --- | --- |
| 1 | `mongodb`, `zod`, `server-only` where applicable, `tsx` for scripts and Node’s built-in test runner for TypeScript unit tests, `eslint` and a Next-compatible `eslint-config-next`. |
| 2 | `better-auth`, `@better-auth/mongo-adapter`, shadcn/ui generated components and their scoped dependencies, `sonner`, `resend` for the password-reset flow. Reuse installed Lucide. |
| 3–6 | `cloudinary`, `react-hook-form`, `@hookform/resolvers`, `date-fns` with a verified timezone helper as needed, `@tanstack/react-table`, `recharts`. Consider `@playwright/test` for critical browser workflows; defer TanStack Query while server-rendered navigation and actions suffice. |

Phase 1 adds placeholder-only `.env.example` for `MONGODB_URI`, `MONGODB_DB_NAME`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `BUSINESS_NOTIFICATION_EMAIL` and `NEXT_PUBLIC_APP_URL`, plus documented demo and provisioning inputs as implemented. Validate feature-specific integrations server-side. Fix supported dependency versions in each implementation phase after checking package metadata and integration tests. Next’s installed guides are the baseline for the app; recheck provider APIs at implementation.

Official references: [Better Auth MongoDB adapter](https://better-auth.com/docs/adapters/mongo) · [Better Auth Next.js](https://better-auth.com/docs/integrations/next) · [Better Auth CLI](https://better-auth.com/docs/concepts/cli) · [MongoDB Node.js transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/) · [Cloudinary signed presets](https://cloudinary.com/documentation/upload_presets) · [Resend idempotency](https://www.resend.com/blog/engineering-idempotency-keys)

## Phases and exit checks

| Phase | Deliverable and exit check |
| --- | --- |
| 0 | Repository audit, requirements, plan and proposed schema. Obtain plan approval before implementation. |
| 1 | Environment validation, connection, index installer, demo seed, typed repositories, lint/test scripts. Run seed twice against an isolated replica-set database and verify no duplicates or overwritten edits. |
| 2 | Better Auth, admin provisioning, protected shell, login/logout and Resend reset foundation. Test anonymous, non-admin and admin access, direct action/handler denial, reset and responsive navigation. |
| 3 | CMS and public content migration, private previews, SEO routes and Cloudinary. Seed existing local assets, test empty data, publishing, filtering and invalidation, file limits and references, compare homepage against desktop/mobile baseline. |
| 4 | Real enquiry and consultation flows, lead workspace, notes and follow-ups. Test concurrent submission and slot conflicts, retry safety, filtering basics and persistence with provider failures. |
| 5 | Packages, estimator, enquiry snapshots and remaining transactional email templates. Test pricing boundaries and stale quotes, provider failure and retry, verify sender domain and controlled delivery. |
| 6 | Aggregated overview, date filters, full search/sort/pagination and CSV. Validate metrics against seeded records including zero-data and test CSV injection and authorization. |
| 7 | Re-run lint, typecheck, unit/integration/browser tests and production build. Audit public caching, PII, rate limits, responsive/dashboard accessibility and deployment configuration. Finalize README setup and update schema docs to match actual implementation. |

After each phase report functionality, files, dependencies, database changes, checks actually run, unresolved issues, required setup and the next recommended phase. A MongoDB replica-set test URI and Cloudinary/Resend test credentials will be needed for live provider verification in their respective phases.
