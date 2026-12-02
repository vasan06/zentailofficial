# ZenTail refurbishment design

User-authorized scope: modularize the existing project, migrate HTML pages to a frontend framework, retain Flask, fix identified frontend/backend/database/security defects, preserve public UI, redesign admin UI, and publish a refurb branch, PR, release and version notes. Seven active owners include the integration lead.

## Architecture and decisions
React/Vite provides checked-in JSX components with existing public CSS, text and assets. Flask remains the same-origin server and JSON API, organized through an application factory and feature blueprints. MongoDB remains the persistence layer with explicit non-destructive migration/index commands and injected test databases. Admin uses an independent responsive teal clinical workspace.

Alternatives considered: Angular adds unnecessary framework migration surface; React Native targets native apps rather than the existing web experience. React preserves browser routes/assets and offers straightforward modular components. This is the implementation lead's choice under the user's framework discretion.

No production database or exposed credential is used during development. Authentication trusts server-verified credentials, never browser-supplied roles/email alone. All mutations require CSRF and administrative operations require current database authorization. Existing bcrypt hashes remain supported. Optional Firebase requires verified tokens and configuration.

Appointment uniqueness prevents duplicate active submissions by the same user for a clinic/date/time. Clinic capacity is not inferred: the original data has no clinician/resource model. Preserve existing data and fail migration preflight on ambiguous duplicates rather than delete records.

## Success criteria
Public routes preserve layout/content/assets and working interactions. Admin workflows cover triage, statuses, catalogs and analytics. Regression checks cover authorization, ownership, malformed input, uploads, transitions and ID compatibility; production frontend builds; browser checks cover routes and viewport behavior. Release notes explicitly state deployment prerequisites and verification limits. No claim of universally bug-free software.
