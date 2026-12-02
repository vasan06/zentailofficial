# ZenTail 2.0.0 — Refurbishment

## Changes

- Migrate public pages from standalone templates/scripts to modular React components with the existing public styles, content and image assets.
- Introduce a responsive administrative workspace for appointment triage, catalog management and aggregate activity.
- Retain Flask as the same-origin server, split into an application factory, authentication/catalog/appointment/analytics/page blueprints, security helpers and persistence modules.
- Replace trusted-email login and email-derived administrative privileges with verified credentials and database-backed roles.
- Protect mutations with CSRF tokens, enforce appointment ownership and administrative authorization, limit authentication attempts and add response security headers.
- Validate catalog fields, numeric IDs, appointment dates/status transitions and image contents. Re-encode uploaded images under randomized filenames.
- Add explicit non-destructive legacy normalization, unique normalized-email and active per-user-slot indexes, isolated regression tests and CI.
- Remove hardcoded configuration and the tracked compiled original application; document environment configuration and deployment.

## Upgrade requirements

This is a major upgrade. Build the React frontend before starting Flask. Configure fresh secrets, MongoDB, HTTPS cookies and a shared Redis rate-limit store. Back up the database and pause writes before `migrate-db --dry-run`, `migrate-db`, and `init-db`.

Existing MongoDB bcrypt accounts remain usable. Firebase-only identities need an explicitly verified recovery/linking plan; the new web form uses local credentials. Grant administrator access with `flask --app app set-admin EMAIL`, never through email naming conventions.

Rotate the database, mail and session credentials exposed in the original repository. Removing current-source values does not revoke them or erase Git history.

Persist the upload directory across deployments. Verify mail and external map services with your own provider configuration. Booking uniqueness is per account/clinic/date/time; clinic capacity is not modeled.

## Verification

The final verification record is maintained in `docs/VERIFICATION.md`. Automated checks use isolated mock data and do not certify production infrastructure or guarantee the absence of all defects.

This release points to the reviewed `refurb` branch commit. The accompanying pull request targets `main`; publication does not merge or deploy it.
