# FORMA Studio

A Next.js App Router portfolio, enquiry and consultation site, and private studio administration dashboard.

## Features at a glance

| Area | What it offers | How it works |
| --- | --- | --- |
| Portfolio and studio website | Selected work, Stillwood spotlight, Before & After, category-filtered project listings, project galleries, interactive services, testimonials, and contact links. | Next.js renders published projects, active services, approved testimonials and public studio settings from MongoDB. The homepage uses bundled concept content when both database variables are unset. Contextual WhatsApp links appear when a business number is configured. |
| Enquiries | A project enquiry with contact details, property and service requirements, an INR budget band and consent. Visitors receive a reference. | Server-side validation and request limits run before saving. An idempotency key prevents a retry from creating a second lead. |
| Consultations | Visitors request a time in India Standard Time. Admins can confirm, reschedule, complete or cancel, add notes, and link a lead. | A request starts as Pending. MongoDB transactions reserve time intervals on confirmation or rescheduling to prevent overlapping bookings. |
| Budget estimator | Configurable design packages, property types, scope options, and an approximate INR range. Visitors can carry their estimate into an enquiry. | The server applies the package rate, scope multiplier, minimum and range factors. On enquiry submission it recalculates the estimate, checks the pricing version and saves a snapshot. |
| Lead workspace | Search, filters, sorting, pagination, manual entry, editing, status updates, private notes, follow-up dates, activity history, archiving and CSV export. | Lead data stays in the private dashboard. CSV uses the current search, filters and sort across all result pages and is available to standard administrators. |
| Analytics | Enquiry counts, conversion rate, trends, status/source breakdowns, recent enquiries, upcoming consultations and due follow-ups. | MongoDB aggregates active leads created in the selected IST date range. Current operational counts and lists are independent of that range. |
| Content and studio management | Projects and categories, draft previews, publishing, ordered galleries, services, testimonials, business settings and pricing. | Admin-only server actions validate writes and refresh cached public content. Cloudinary stores uploaded images and MongoDB stores asset metadata and references. |
| Email | Enquiry acknowledgements, owner notifications, consultation updates and admin password reset. | Resend sends messages when configured. Business notifications are queued with the associated database write and can be retried from the dashboard. Password reset is handled separately by Better Auth. |

## Environment variables

Copy the example to a local file. Keep real values out of Git.

```powershell
Copy-Item .env.example .env.local
```

| Variable | When to set it | What it does |
| --- | --- | --- |
| `MONGODB_URI` | Required for database-backed features and admin sign-in | The connection string for your MongoDB server or cluster. It can include the database user's credentials and connection options. Use a replica set because enquiry, scheduling and CMS operations use transactions. |
| `MONGODB_DB_NAME` | Required alongside the URI | The database **inside** that cluster that FORMA uses for business and authentication collections, such as `forma_dev`, `forma_demo` or `forma_production`. The app explicitly selects this name. |
| `NEXT_PUBLIC_APP_URL` | Set for full local setup and deployment | Public browser origin for canonical URLs, sitemap and public form origin checks. Use `http://localhost:3000` locally and your actual HTTPS origin in production. |
| `BETTER_AUTH_URL` | Required for admin sign-in | Exact browser origin hosting authentication. In a normal single-site deployment this matches `NEXT_PUBLIC_APP_URL`. Use the same hostname in your browser that you configured here. |
| `BETTER_AUTH_SECRET` | Required for admin sign-in | Private, randomly generated session secret, at least 32 characters. Use a unique value per environment. For example, generate one locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. |
| `FORMA_ADMIN_NAME`, `FORMA_ADMIN_EMAIL`, `FORMA_ADMIN_PASSWORD` | Only while running `npm run admin:provision` | Creates the initial admin account. Use a 12–128 character password. Remove these values after provisioning. Changing them later does not reset an existing account's password. |
| `FORMA_ADMIN_MODE` | Optional, defaults to `standard` | `standard` enables authorized writes. `read-only-demo` requires a separate database ending in `_demo` and disables protected writes, CSV export, public submissions and password resets. |
| `FORMA_DEMO_SEED` | Set to `true` only when seeding fictional content | Allows `npm run db:seed` against a database ending in `_demo` or `_test`. Leave it `false` for production. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Required only for Cloudinary uploads and deletion | Identifies the Cloudinary environment and authorizes server-side media operations. Rebuild after changing the cloud name. Bundled images work without these values. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Required for email delivery and emailed password resets | Authorizes Resend and selects a sender on a verified domain. Enquiries and consultations can be saved without email delivery. |
| `BUSINESS_NOTIFICATION_EMAIL` | Optional | Owner notification fallback when no private notification address is set in Business settings. |
| `FORMA_AUTH_IP_HEADER` | Optional, only behind a trusted proxy | Name of the header that your proxy overwrites with the client's IP for request limits. Without it, visitors share a requester bucket. |
| `FORMA_TEST_MONGODB_URI` | Optional, for integration testing | Connection string for a disposable replica set. Integration tests create and remove isolated test databases. |

### MongoDB URI and name

For a local replica set named `rs0`, the pair can look like this:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0
MONGODB_DB_NAME=forma_demo
```

For MongoDB Atlas, copy the application's connection string from Atlas into `MONGODB_URI`, replace its placeholders with the MongoDB database user's credentials, and allow your development or deployment host to connect. Set `MONGODB_DB_NAME` separately, for example to `forma_dev`. The database name is neither the Atlas cluster name nor the MongoDB username. Run `npm run db:init` to initialize the selected database. Different names can use the same cluster URI. Use separate credentials or scoped database permissions to isolate environments.

### Who can sign in?

- **Visitors** browse, estimate, enquire and request consultations without an account. A submitted email or phone number becomes contact information in a lead or consultation record.
- **Administrators** are provisioned with `npm run admin:provision` and sign in at `/admin/login`. Better Auth verifies the password and issues a session cookie. Protected reads and mutations check for a valid session and the `admin` role on the server. Production cookies use HTTPS.
- **Non-admin accounts** have no customer dashboard or public registration flow. Better Auth distinguishes its internal `user` role from `admin`. A session with the `user` role cannot open the dashboard or call protected admin operations.
- **Passwords and credentials** serve different purposes. The MongoDB database user in the URI lets the application connect to MongoDB. The provisioned admin email and password let a person sign in to FORMA. Better Auth stores authentication records in MongoDB and uses Resend for admin reset emails when enabled.

## Run locally

Requires Node.js 20.19 or newer.

```sh
npm ci
npm run dev
```

Open [the local homepage](http://localhost:3000). Use `npm run build` for the production build and `npm start` to preview it.

## Phase 1 database setup

Use a MongoDB replica set and copy `.env.example` to `.env.local`. Set `MONGODB_URI` and `MONGODB_DB_NAME` for the target database. Keep live credentials in the local environment or deployment secret store. With both MongoDB settings unset, the public portfolio runs from bundled fictional content.

```sh
npm run db:init
npm run db:seed
```

`db:init` installs the business collection validators and indexes. Its database account needs permission to create collections and indexes and to modify validators. Run it before seeding. For fictional seed data, set `FORMA_DEMO_SEED=true` and choose an isolated database name ending in `_demo` or `_test`. The seed contains the current concept portfolio, five services, three fictional-priced packages, an unpublished fictional testimonial and studio defaults. Repeat runs preserve edits to existing seed records.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. The default test command runs every suite. To include database integration tests, set `FORMA_TEST_MONGODB_URI` to a disposable replica set before running `npm test`. Integration tests create separate, randomly named databases and remove them after each check. See [the database schema](docs/DATABASE_SCHEMA.md) for collection details.

## Phase 2 administrator setup

1. Configure the replica set using the Phase 1 settings. Set `BETTER_AUTH_SECRET` to a unique, cryptographically generated secret of at least 32 characters. Set `BETTER_AUTH_URL` to the exact origin used in the browser. HTTP is accepted for loopback previews. Deploy the dashboard behind HTTPS.
2. Supply `FORMA_ADMIN_NAME`, `FORMA_ADMIN_EMAIL` and `FORMA_ADMIN_PASSWORD` in the shell or an ignored environment file. Run `npm run admin:provision`. The command creates authentication indexes and provisions the requested admin using Better Auth. A repeat run preserves the existing password. Remove the three provisioning values from the deployment environment after use.
3. Open `/admin/login` and sign in. The dashboard and `/api/admin/session` check the admin role server-side. Public registration is disabled.
4. For password reset email, set `RESEND_API_KEY` and `EMAIL_FROM` using a sender from a verified Resend domain. Requests use a generic acknowledgment. Reset links expire after 30 minutes, and a successful reset revokes existing sessions.

Signed-in administrators can use **Account → Change password** and confirm their current password. The new password must be 12–128 characters. Saving signs out other sessions and keeps the current session active. This flow does not send email and is disabled in read-only demo mode.

For a public demo, use a separate database ending in `_demo` and set `FORMA_ADMIN_MODE=read-only-demo`. Provision demo credentials only in that database. The demo permits sign-in and sign-out and disables password resets. The runtime refuses read-only administration unless the configured database name ends in _demo. Use only fictional content and contacts in that separate database. Public submissions, protected writes and CSV export are disabled in demo mode.

If your trusted reverse proxy overwrites a request header with one client IP, set `FORMA_AUTH_IP_HEADER` to that header name. Otherwise the authentication rate limiter uses a shared bucket. Leave this setting unset through proxies that forward an untrusted client-supplied value.

Run `npm run test:auth` for auth verification. Set `FORMA_TEST_MONGODB_URI` to a disposable replica set to include the live credential, reset, and session tests.

## Phase 3 content management

Configure the MongoDB replica set with `npm run db:init`. For a new demo database, run the opt-in `npm run db:seed` to migrate the existing local portfolio and services. When no MongoDB environment variables are configured the public site still renders the original portfolio. A configured, empty database displays empty content until you publish records or seed the demo.

Sign in at `/admin/login` to manage projects, categories, services, testimonials and business settings. Project drafts can be opened using **Preview project** in the editor. Publishing makes a project available at `/projects/[slug]`. Archive or switch to Draft to remove it from public listings and page metadata. Set `NEXT_PUBLIC_APP_URL` to your deployed origin for canonical URLs and the sitemap.

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` on the server. Rebuild after changing the cloud name so Next Image uses the correct allowlist. The content editors accept JPEG, PNG and WebP files up to 4 MB. They send bytes through an authenticated, bounded Next.js endpoint and the server SDK signs the Cloudinary upload. The browser displays transfer progress and keeps provider credentials server-side. Cloudinary uploads use standard public delivery URLs. Admin previews protect unpublished pages and records.

Use **Media library** to remove unused uploads or retry a provider deletion that failed. A linked image can be removed from a record by saving its editor, then deleted after its reference count reaches zero. Expired upload reservations appear in the media library. Retain the bundled WebP files for seeded records that reference them. If using a serverless host, configure its request size limit to permit the 4 MB upload body.

Run `npm run test:content` to check content validation and set `FORMA_TEST_MONGODB_URI` to include the live publishing, category and asset-reference transaction test. A Cloudinary test product environment is required for a live upload and deletion check.

## Phase 4 enquiries and consultations

With the MongoDB replica set configured and initialized, the homepage enquiry form saves qualified requests. The public consultation page is at `/consultation`. Both return a reference on success. Consultation dates and times are shown in IST, and requested times require studio approval. Set consultation types and durations in Business settings. The seeded demo includes online consultations, studio visits and site visits.

Use **Leads** and **Consultations** in the admin dashboard. Leads support manual entry, status updates, notes, follow-up dates and archiving. Consultation requests are linked automatically only when an active lead matches unambiguously. Use the lead reference in the consultation editor to link or unlink a request. Notes and activity remain private. Confirmation and rescheduling reserve 15-minute intervals transactionally. Cancellation releases the intervals.

For a presentation, point at your isolated `_demo` or `_test` database, enable `FORMA_DEMO_SEED=true`, and run `npm run db:seed-office` after `npm run db:init`. It adds three fictional leads and two linked consultations and can be rerun without overwriting their existing records. It does not enqueue emails. The confirmed demo appointment reserves its time slots like any confirmed appointment.

Set the public email, phone, WhatsApp number, address, opening hours and Google Maps link in **Admin → Business settings**. The homepage contact section shows the configured fields. Email opens the visitor's mail app, the public phone opens their dialer, and WhatsApp opens a chat with the configured business number. Paste the public Google Maps share link into **Google Maps URL** to enable the location link. The private notification email stays in the admin settings.

Use `NEXT_PUBLIC_APP_URL` for the exact public origin. For production requester-specific submission limits, configure `FORMA_AUTH_IP_HEADER` only when a trusted proxy overwrites that header with a single client IP. Without a trusted header the public limiter uses a shared requester bucket, plus a separate limit per normalized phone. Previews without database settings and read-only demos disable submissions.

Notification intents are saved to MongoDB alongside business records. Set the private notification email in Business settings or `BUSINESS_NOTIFICATION_EMAIL` for owner notices. Run `npm run test:office` with `FORMA_TEST_MONGODB_URI` set to a disposable replica set for the complete integration case.

## Phase 5 budget estimator and email delivery

The public estimator is at `/estimate`. Admins manage packages at `/admin/budget`. Prices are whole INR, and range and scope factors use basis points. Configure rates, minimums, included services, property types and the visibility of each package. Seed packages have fictional demo pricing. The server calculates the range again when an enquiry is submitted, rejects a stale package version and keeps the accepted estimate snapshot with the lead.

Configure `RESEND_API_KEY` and `EMAIL_FROM` with a verified sender domain. After a business transaction commits, the app attempts delivery of its queued email. The authenticated **Email delivery** screen at `/admin/notifications` can process due notices and retry eligible failures. Failures use a bounded backoff and a stable provider idempotency key. There are at most five attempts within a 23-hour retry window from first delivery attempt. Queued messages remain pending when sending is unconfigured. Earlier confirmation or rescheduling notices are skipped if the appointment has since changed.

Run `npm run test:phase5`. With `FORMA_TEST_MONGODB_URI`, the tests exercise stale pricing, immutable receipts, a simulated provider rejection, idempotent retries and saved consultation state on a real replica set. Live delivery requires a real Resend test sender and recipient.

## Edit the homepage

| Change | Location |
| --- | --- |
| Section layout, editorial copy and image placement | `app/page.tsx` |
| Studio email, navigation, projects, services, process and journal entries | `data/studio.ts` |
| Palette, spacing, type scale, breakpoints and focus styles | `app/globals.css` |
| Cormorant Garamond and Manrope | `app/layout.tsx`, loaded with `next/font` |
| Project and studio concept imagery | `public/images/` and the image names in `data/studio.ts` or `app/page.tsx` |
| Cinematic duration, easing, stagger and showcase scroll range | `data/motion.ts` and `components/cinematic.tsx` |
| Inquiry fields and validation | `components/inquiry.tsx` |

The homepage renders most editorial sections on the server. Tailwind CSS v4 supplies the base layer, and authored CSS defines the editorial layouts and semantic color variables. Next Image serves responsive sizes from local WebP files. GSAP and ScrollTrigger animate the hero and the transition from Stillwood’s room view to its window detail. Motion for React crossfades the desktop service imagery. Lucide supplies directional and menu icons.

Set `cinematicMotion` to `false` in `data/motion.ts` to turn off the GSAP entrance and scroll effects. System reduced motion also removes service animation, CSS transitions and smooth anchor scrolling. The portfolio leads with The Ivory Residence and moves into a compact project index. The project index uses two columns at tablet widths and one on narrow phones. Mobile uses a native dialog menu, places the selected service image inside its expanded row and presents Stillwood as a static image sequence.

## Inquiry integration

The enquiry form validates and saves through the Phase 4 Server Action. Budget choices use INR. The admin lead list can filter by the selected budget band.

## Concept imagery

The built-in ImageGen tool created the concept visualizations. The originals were converted to WebP, with three contact sheets cropped into individual frames. Replace these assets and the example email when studio material becomes available. The studio image is a workspace visualization. The Before & After section uses `public/images/ivory-before.webp` and `public/images/ivory.webp` as a labeled concept pair. Replace both with matched project photographs when available.

### ImageGen prompts

1. Use case photorealistic-natural. Hero photograph for FORMA interior architecture website. Wide landscape 3:2. Editorial architectural photography, sprawling refined Mediterranean contemporary living room, large arched openings and garden on right, olive branches, buttery warm lime plaster, dark walnut ceiling beams, cream low linen sofa, oval dark oak coffee table, hand thrown ceramic vessels, golden late afternoon light coming in strongly from right. Camera eye level wide architectural lens, straight quiet lines. Left half is largely calm darker plaster and subdued foreground allowing white website headline. Strong sculptural perspective. Warm earth tones and true realism, no people, no text, no graphics.
2. Use case photorealistic-natural. A 2 by 2 contact sheet, exact edge to edge rectangular quadrants, zero gap, no white lines, no framing, no text. Four separate editorial architectural photographs for a luxury interiors portfolio. Top left: Ivory Residence, sun-filled sculptural cream living room with low curved textured sofa and limestone columns, wide window. Top right: Walnut House, walnut cabinetry and broad travertine kitchen island, low pendants and morning light. Bottom left: Stillwood Retreat, minimalist moody living space with deep oak window reveals, forest view, handmade furniture and fireside seating. Bottom right: The Atelier, a modern residential-feeling boutique hotel lounge with terracotta walls, olive seating and amber light. Natural texture, subdued premium color, straight perspectives. Each exact quadrant is an independent usable photo with no text.
3. Use case photorealistic-natural. Wide landscape editorial photograph of Stillwood Retreat, quiet minimalist retreat living room in a forest with floor-to-ceiling oak-framed vista, forest at the back and right, low linen sofa, coffee table carved from thick dark walnut, cool shaded forest greens counterbalanced by pale stone and dark oak. Calm architectural photography and soft overcast daylight, no text or people. Broad panoramic composition.
4. Use case photorealistic-natural. 2 by 2 contact sheet with exact edge-to-edge rectangular quadrants, no gutters, no border, no text. Four independent usable architectural editorial photographs. Top left: cropped detail of a hand thrown dark ceramic vase with flowering branches on a stone ledge, light and shadows on warm plaster. Top right: warm oak studio desk with layout drawings and square stone material samples, no people. Bottom left: close photograph of warm natural linen draped over honed travertine and brushed wood. Bottom right: sunlit walnut atelier workspace with table, pinboard and fabric samples, no people. Very warm nuanced natural daylight. No writing, no logos.
5. Use case photorealistic-natural. 2 by 2 contact sheet with exact edge-to-edge rectangular quadrants, no gutters or borders. Four independent professional architectural editorial pictures. Top left: a beautifully composed cream residential bedroom in natural daylight with walnut headboard and linen. Top right: high end commercial boutique lobby with a veined stone desk and dark olive seating. Bottom left: contemporary renovated apartment looking through a graceful plaster arch into a bright living room. Bottom right: bespoke solid timber lounge chair and stone side table with cream upholstery, bathed in soft sunlight. Quiet luxury, tonal natural texture, no text or people.
6. Use case photorealistic-natural. FORMA architectural editorial detail photograph, landscape composition. View from just inside a contemporary minimalist oak forest retreat. Close architectural composition of a large deep oak window ledge, charcoal hand-thrown bowl and wool throw, weathered pale stone floor and soft evergreen forest beyond. Quiet sculptural framing, diffuse morning light and true textures. No people, no text.

7. Use case photorealistic-natural. Landscape architectural editorial photograph of an interior design consultation table with two chairs, light linen curtain, unmarked small fabric swatches, layered oak stain samples and a lamp on walnut tabletop, shallow natural shadows and warm daylight. Residential studio mood, no people, no letters, no graphics.

8. Use case: precise-object-edit. Edit target: the supplied Ivory Residence concept image. Create the matching before-renovation view. Lock the camera, exact framing, aspect ratio, perspective, daylight direction, window mullions, exterior trees, round columns and the arched doorway in exactly the same pixel positions for comparison. Change only the interiors: remove furniture, artwork and styling, use plain off-white walls, unfinished concrete flooring and unfinished plaster columns. Clean vacant pre-renovation condition, photoreal architectural photography. No people, text or watermark.

## Phase 6 dashboard analytics and lead export

The overview defaults to the last 30 calendar days in India Standard Time. The enquiry metrics and breakdowns use active leads created within the selected range and their current status. Conversion rate is converted leads divided by the total for that range. Pending consultations, upcoming confirmed or rescheduled appointments, published projects and due follow-ups reflect current operations. Due follow-ups exclude converted, lost and archived leads.

Lead and consultation results support date ranges up to 366 days and navigate with stable cursors. If only one date is provided, it anchors a 366-day window. The lead CSV follows the selected search, filters and sort order across all result pages. It contains customer contact details and is restricted to standard administrators. Internal notes and free-text requirements are excluded, and dates in the export are UTC.

Run `npm run db:init` on an existing deployment to create the Phase 6 index. No new environment variables are required. Run `npm run test:phase6` with `FORMA_TEST_MONGODB_URI` pointed at a disposable replica set to exercise the database-backed reporting and export tests.

## Deployment verification

Set the browser origins explicitly and use HTTPS in production. Configure a trusted proxy to overwrite the client IP header before enabling FORMA_AUTH_IP_HEADER. The estimator allows 60 valid calculation attempts per requester every 10 minutes. Media operations allow 60 requests per administrator every 10 minutes across reservation, upload and deletion. Without a trusted header, visitors share the requester quota. Limits are persisted in MongoDB and use the existing TTL index.

Check response headers and authorization through the actual hosting proxy. Admin and auth routes carry restrictive referrer, frame and indexing headers. Keep the provider test environment separate. The media library is the manual cleanup path for expired reservations and unreferenced assets. Uploaded images use public delivery URLs, including when attached to drafts, so confidential assets should stay out of this media library. Email retries are available in the dashboard and do not depend on a background scheduler.

See the [release audit](docs/RELEASE_AUDIT.md) for verification results and remaining limitations.
