# SuHi school dashboard prototype

High-fidelity interactive prototype based on the supplied landing-page PRD v2 (17 November 2026 amendment) and navy/purple visual reference. Start with `dist/index.html` through a static HTTP server. No dependency installation or build step is required.

## Publish on GitHub Pages

Use **the contents of this `suhi-dashboard` folder as your GitHub repository root**. The root must contain `.github/`, `dist/`, `tests/` and this README. Do not upload the outer Desktop/Dashboard folder or the old `suhi-dashboard.tar.gz` deployment archive.

1. Create a GitHub repository and upload/commit this folder's contents to its `main` branch. Include the hidden `.github` folder and `.gitignore`. You can omit `.openai` and the local `.git` directory when copying into a new repository.
2. In the GitHub repository, open **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Open **Actions → Deploy SuHi to GitHub Pages → Run workflow**. Later pushes to `main` deploy automatically. If your branch has another name, update `branches: [main]` in `.github/workflows/deploy-pages.yml`.
4. After deployment succeeds, the URL appears in the workflow's `github-pages` environment and under Settings → Pages. For a project repository it normally has the form `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.

The workflow checks the JavaScript, runs the existing prototype tests and publishes **only `dist/`**. No package installation, bundler, API keys, server or custom domain is required. Alternatively, **Deploy from a branch → main → / (root)** is supported: the root `index.html` loads the same prototype assets from `dist/`. The root `.nojekyll` prevents README/Jekyll rendering. The Actions workflow remains the recommended option and publishes `dist/` directly.

All scripts, styles and the logo use relative paths. Screen navigation uses query parameters while preserving the repository path, so dashboard links and refreshes work beneath a GitHub Pages project URL without server rewrites. Google Fonts is the only external visual dependency, with system-font fallbacks.

The login remains a demo: use a valid email and OTP **123456**. Data stays in the current browser session; SMS, authentication and imports are simulated. GitHub Pages does not add real authentication to the prototype.

Official reference: [Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Preview

Run `python3 -m http.server 4173 --directory dist` from this directory and open http://localhost:4173.

## Deliverables

- Overview: programme snapshots, attention list, configurable screening matrix / distribution, upcoming calendar events, school-wide licences, screening awareness and resources.
- Shared student drill-down with combined filters, search, pagination, selection and privacy fallback to counts by section.
- Local scheduling and consent reminder simulation, including eligibility validation and three-day cooldown.
- Calendar, reports empty state, screening details, resource outlines and role management with last-admin protection.
- Design notes inside the app: PRD analysis, information architecture, flows, reusable tokens, unresolved questions and state review controls.
- Responsive layout with collapsed navigation, mobile student cards and day-grouped calendar.

## Scope and integration

All school, child and account records are fictional. Changes persist in sessionStorage only. No contacts are messaged, no real users are provisioned, no biometric data is collected, and no actual reports or videos are published. Registration and support remain explicit integration handoffs because their services and approved content were not supplied. Scheduling now follows the supplied Scheduler PRD v1 in a browser-local implementation; live feeds and server enforcement remain production integrations.

A production implementation needs backend authorization, the shared screening state engine, message idempotency and cooldown ledger, real catalogue/resources, historical snapshots and server pagination. Named child lists require DPO approval. The in-app Design notes document further conflicts and pending decisions.

## Checks

Run `node --check dist/app.js` and `node tests/check.cjs`.

The data checks cover the 1,200-record fixture, all eight stage-state partitions, distribution reconciliation, filtered count/list consistency, period activity counts, screen rendering, view-only restrictions and interface states. These are prototype checks, not a substitute for browser accessibility or integration testing.

## Login and school setup

New browser sessions now open the email sign-in screen. Enter any valid email and use demo OTP `123456` (10-minute expiry, five-attempt limit, 30-second resend cooldown). This is a prototype gate, not production authentication; no email is sent.

After verification: download a student or non-student CSV template, acknowledge permission, upload and validate a CSV (or use the provided sample), confirm the review, then enter the dashboard. CSV validation checks the schema, required fields, duplicate IDs, email formats, grade values, row count and size. Uploaded row contents are never persisted or transmitted. Only setup progress and the entered email persist in sessionStorage. The existing fictional dashboard dataset is not replaced by uploads.

The supplied official SuHi logo appears throughout. The dashboard header has an explicit role selector for School admin and School user previews. Profile actions allow setup review and sign-out; signing out resets filters and the entry flow.

Run `node tests/entry.cjs` for the login/onboarding checks. Before production, connect email/OTP authentication, account-authorised roles, real templates and import services. Confirm the final acknowledgement wording with the product owner and DPO.


## SuHi Calendar Scheduler v1

Implemented from the frozen 17 November 2026 Scheduler PRD. Six connected views: Plan, Calendar, Screening day, After the day, Messages and Setup.

- Manual, Assisted and Auto-draft planning; whole-school, class, section and named-child selection. Draft reservations do not change Due counts.
- Shared hard-rule validation for consent, Session 0, screening sequence, minimum gap, one screening per day and existing assignments. S1 is eligible immediately after registration.
- Kiosk capacity subtracts breaks, avoided periods, overlapping bookings and blocking events. Holidays, exams, capacity, batch size, mixed sections, location changes and far-out bookings require logged reasons.
- Publish review with counts, date range and exceptions. Published slots update dashboard upcoming events and shared student states.
- Month, week and day views; kiosk, screening, grade and section filters; explicit draft/published/backup states. Week view opens around today.
- Slot/child moves, backup switching, cancellation, section swaps and day shifts, with history and rule checks.
- Operator batch view for today's published slots on a selected kiosk; no scheduling edits for school users.
- Explicit simulated sync: no false absences before a post-slot sync, completion clocks, remaining-task backups, expired-backup re-allotment and held invalid results.
- School setup with academic-year dates, working days, hours, breaks, avoided periods, kiosks, editable/importable holidays and exams, batch size and language. Existing published slots are flagged, never moved automatically.
- Read-only parent message guide. Local consent-reminder simulation shares the dashboard cooldown timestamps; one parent per child is a demo assumption. No real SMS, app notification or DLT submission occurs.

Run `node tests/scheduler.cjs`. The rule suite complements the dashboard and entry-flow checks. Desktop calendar, planning, assisted suggestions and draft validation were also inspected in Chrome.

Open Calendar → Scheduler rules & assumptions for product analysis, interpretation decisions and integration boundaries. The forecast is an earliest completion estimate, not a throughput guarantee. The demo clock is fixed at noon IST on 30 November 2026. Catalogue durations are illustrative 6–10-minute values. Copy-last-year provides explicitly labelled illustrative defaults because historical setup is not connected.

Production still needs the shared backend state engine, server-side authorization, idempotent concurrent mutations, verified per-child kiosk timestamps, consent-at-screening-time records, durable jobs and approved DLT templates. CTO decisions remain for clock skew, device-failure timeout, offline consent handling, review ownership, concurrency and supported languages.
