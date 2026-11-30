# SuHi school dashboard prototype

High-fidelity interactive prototype based on the supplied landing-page PRD v2 (17 November 2026 amendment) and navy/purple visual reference. Start with `dist/index.html` through a static HTTP server. No dependency installation or build step is required.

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

All school, child and account records are fictional. Changes persist in sessionStorage only. No contacts are messaged, no real users are provisioned, no biometric data is collected, and no actual reports or videos are published. Registration and support remain explicit integration handoffs because their services and approved content were not supplied. Scheduling is a reviewable flow, not a complete implementation of the separate, unsupplied Scheduler PRD.

A production implementation needs backend authorization, the shared screening state engine, message idempotency and cooldown ledger, real catalogue/resources, historical snapshots and server pagination. Named child lists require DPO approval. The in-app Design notes document further conflicts and pending decisions.

## Checks

Run `node --check dist/app.js` and `node tests/check.cjs`.

The data checks cover the 1,200-record fixture, all eight stage-state partitions, distribution reconciliation, filtered count/list consistency, period activity counts, screen rendering, view-only restrictions and interface states. These are prototype checks, not a substitute for browser accessibility or integration testing.
