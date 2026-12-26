# FORMA Studio full-stack requirements

## Scope and users

EquaStack needs a reusable single-business demo. Visitors browse, estimate, enquire and request consultations without accounts. Provisioned administrators manage leads, scheduling, public content, pricing and settings. Public demos use isolated fictional data or read-only administration. The existing public typography, layout, motion, responsive behavior and keyboard interactions are acceptance criteria.

## Public workflows

| Workflow | Acceptance criteria |
| --- | --- |
| Projects | Preserve the homepage lead feature and project disclosures. Add a paginated category-filterable listing and individual pages. Return published, non-archived records only. Support featured order, long copy, project facts, cover and ordered gallery, alt text and SEO. |
| Services | Render active ordered services in the existing interactive section. Provide service detail and metadata when written. Retain mobile and reduced-motion behavior and handle an empty list. |
| Enquiry | Collect name, phone, optional email, property type, location, area in square feet, services, INR budget range, timeline, requirements and explicit contact consent. Capture allowlisted attribution. Validate on both sides, save as New, return a unique reference and expose accessible pending, error and success states. Retry safely. Notify the owner and acknowledge a supplied email after saving. |
| Consultation | Collect name, phone, optional email, type, location, requirements and preferred date and time. Explain that the slot is a request. Confirmation, rescheduling, completion and cancellation are owner-controlled. Link confidently matched leads and allow manual linking for ambiguous matches. |
| Estimator | Use active Essential, Premium and Luxury demo packages and configurable scope, area, rates, minimums and estimate bands. Show an approximate INR range and the pricing disclaimer. Carry choices into the enquiry and save a server-calculated snapshot. Demo prices are visibly identified. |
| WhatsApp | Show configured click-to-chat links with context for general, project, service and estimate enquiries. Hide links when the number is unavailable. Keep private customer data out of public links. |
| Testimonials | Publish only approved entries and sort by featured status and display order. Show customer image, rating and published project link where applicable. Label fictional entries. |

## Administration

- Use a responsive shadcn/ui shell with sidebar, mobile navigation, breadcrumbs, account menu, loading skeletons, empty and error states, Sonner feedback and confirmation dialogs.
- Leads support search, filtering by status, source, date and budget, sorting, pagination, manual creation, editing, notes, follow-up dates, activity history, contact links, archiving and filtered CSV export. Statuses are New, Contacted, Qualified, Consultation Scheduled, Proposal Sent, Converted and Lost.
- Consultations support a searchable date-based view, details, lead links and internal notes. Statuses are Pending, Confirmed, Rescheduled, Completed and Cancelled. Confirmation and rescheduling check collisions under concurrency. Present business times in Asia/Kolkata and store UTC.
- Content controls cover project draft, publish, unpublish, preview and archive, categories, gallery order and replacement, service activation and features, testimonial moderation and feature order, and image upload progress.
- Manage package rates, minimums, inclusions, estimate bands and activation. Manage business identity, description, logo, contacts, address, hours, social and map links, consultation types, private notification address and default SEO.
- Overview shows total, new, qualified and converted enquiries, conversion rate, pending consultations, upcoming confirmed consultations, published projects, trends, statuses, sources, recent enquiries and due follow-ups. Use real database data with date-range filters and zero-data states.

## Release criteria

Every protected read or mutation performs server-side authorization. Public payloads use explicit projections. No self-registration or customer accounts. Protect reset, login, submissions and upload operations with validation, bounded inputs and abuse controls. Media stays in Cloudinary with signed authorization and verified asset metadata. Email errors preserve successful business writes. Public content has canonical URLs, metadata, sitemap and targeted cache invalidation. Private pages and unpublished content stay outside shared caches and search indexes.

Automated tests cover validation, pricing, authorization, idempotency and scheduling. Integration and browser checks cover login/logout/reset, anonymous denial, enquiry and consultation flows, lead operations, CMS publishing and portfolio behavior, uploads/deletion, settings, email failure and responsive administration. Phase reports list files, dependencies, database changes, commands/results, configuration, unresolved issues and the next phase.

The approved stack is Next.js App Router, TypeScript, Tailwind, native MongoDB, Better Auth, Cloudinary, shadcn/ui, Lucide, TanStack Table, Recharts, Sonner, React Hook Form, Zod, date-fns and Resend. External CRM, WhatsApp automation, n8n, AI features, customer accounts, payments, automated quotations, advanced project tracking, multi-tenancy, microservices, Redis and CAPTCHA are outside scope.
