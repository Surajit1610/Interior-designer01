# AGENTS.md

## Project Overview

This project is a full-stack interior design business
website and management dashboard developed by EquaStack.

The public-facing frontend already exists. The objective
is to transform it into a functional business solution
that generates qualified leads, manages consultations,
and allows the business owner to manage website content.

## Core Principles

- Inspect the existing repository before making changes.
- Preserve the existing public-facing design, typography,
  layouts, responsiveness, animations, and visual identity.
- Reuse existing components and conventions wherever possible.
- Do not introduce unnecessary dependencies or architectural
  complexity.
- Prefer maintainable, modular, production-oriented code.
- Do not implement features outside the approved requirements.
- Never expose credentials, secrets, or private customer data.
- Do not overwrite unrelated user changes.

## Technology Stack

- Next.js App Router for frontend and backend
- TypeScript with strict type checking
- Tailwind CSS
- shadcn/ui for the admin dashboard
- MongoDB using the native MongoDB driver unless
  otherwise approved
- Better Auth with MongoDB adapter
- Cloudinary for image storage and delivery
- React Hook Form for complex forms
- Zod for validation
- Native Next.js data fetching
- TanStack Query only where justified
- TanStack Table for complex dashboard tables
- Recharts for charts
- Sonner for toast notifications
- date-fns for date handling
- Resend for transactional emails

## Architecture

Use a modular monolith architecture within the existing
Next.js application.

Separate business logic, data access, validation,
authorization, and presentation.

Use Server Components for server-rendered data where
appropriate. Use Server Actions for application mutations
and Route Handlers for authentication endpoints, upload
signing, webhooks, and API consumers where appropriate.

Avoid duplicating business logic between Server Actions
and Route Handlers.

Adapt the folder structure to the existing repository.

## Database

- Reuse a cached MongoClient connection.
- Define consistent TypeScript types and Zod schemas.
- Use appropriate indexes, projections, pagination,
  and atomic updates.
- Store timestamps consistently in UTC.
- Keep authentication collections managed by Better Auth.
- Do not store image binaries in MongoDB.
- Store Cloudinary asset metadata and public IDs.
- Avoid unbounded embedded arrays.

## Authentication and Security

- Use Better Auth for admin authentication.
- Disable public admin registration.
- Customers do not require accounts.
- Verify authentication and authorization on the server
  for every protected operation.
- Use secure session cookies and appropriate trusted-origin
  configuration.
- Validate all untrusted input on the server.
- Keep database and third-party service credentials
  server-side.
- Use signed, authorized Cloudinary uploads.
- Restrict upload formats and sizes.
- Add basic request limits and rate limiting before
  public deployment.
- Do not add CAPTCHA or dedicated spam protection
  without approval.
- Use fictional customer data in public demos.
- Never expose real customer data through public APIs.

## UI and UX

Preserve the existing public website.

The admin dashboard should be clean, responsive,
accessible, and business-oriented.

Include loading, empty, error, and success states.

Use confirmation dialogs for destructive actions.

Ensure keyboard navigation and accessible form labels.

## Development Workflow

1. Analyze the existing codebase.
2. Review approved requirements.
3. Create an implementation plan and database schema.
4. Wait for approval before major implementation.
5. Implement in small, verifiable phases.
6. Run lint, type checks, tests, and production builds.
7. Document environment variables and setup instructions.
8. Report changes, limitations, and unfinished work.

Do not claim that tests or builds passed unless they
were actually executed successfully.

## Out of Scope

- External CRM integration
- WhatsApp Business API automation
- AI chatbots and agents
- Customer authentication
- Online payments
- Advanced project management portals
- Multi-tenant architecture
- Microservices
- Redis and dedicated workflow engines
- CAPTCHA

Do not introduce these features without explicit approval.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
