# ZenTail

ZenTail is a veterinary clinic web application built with **React + Vite**, **Flask**, and **PostgreSQL**. Public pages retain the existing visual identity. The administrative workspace manages appointments, products, breeds and aggregate activity.

## Local setup

Requires Python 3.12+ and Node.js 22.12+ (24 recommended). Local `python app.py` or `flask --app app run` uses a SQLite database under `instance/` automatically when `DATABASE_URL` is unset. Production uses PostgreSQL and requires `DATABASE_URL`.

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Set a unique SECRET_KEY in .env. Leave DATABASE_URL unset for local SQLite.
# For local HTTP only, set SESSION_COOKIE_SECURE=false.
npm ci --prefix frontend
npm run build --prefix frontend
flask --app app run --port 5000
```

For production PostgreSQL, set `DATABASE_URL` and run `flask --app app init-db` to create the schema. The local SQLite database is only for development and is not migrated automatically. To move existing MongoDB records, install `requirements-migration.txt`, back up both databases, set `MONGO_SOURCE_URI` and `MONGO_SOURCE_DB`, then run `flask --app app import-mongo --dry-run` followed by `flask --app app import-mongo`. The target must be empty. Verify account, booking, catalog and analytics counts before retiring MongoDB. Keep both backups until verified.

During frontend development run Flask on port 5000 and `npm run dev --prefix frontend` in another terminal. Vite proxies API requests to Flask; the production build is served by Flask directly.

Register a normal account through the site, then grant its administrator role with `flask --app app set-admin staff@example.com`. Revoke it with `flask --app app set-admin --revoke staff@example.com`. The word “admin” in an email address grants no privileges.

## Structure

```text
app.py                   WSGI/development entry point
zentail/                 Flask factory, security and persistence
  routes/                Authentication, catalogs, bookings, analytics, pages
frontend/src/
  components/            Shared public UI
  pages/                 Public React pages
  admin/                 Administrative React workspace
  lib/                   Shared API/CSRF client
static/                  Existing images and public styles
tests/                  Isolated regression tests
```

## Verification

```sh
pip install -r requirements-dev.txt
python -m pytest -q
npm ci --prefix frontend
npm run build --prefix frontend
```

Tests use an isolated SQL database and never use a production database. CI runs backend tests and the production frontend build. Isolated tests do not replace staging checks against your PostgreSQL deployment, mail provider or external map services.

## Operations

- Deploy behind HTTPS with a unique secret, secure cookies and a shared Redis rate-limit store.
- Back up any existing data, create the PostgreSQL schema, and verify imported records before switching traffic.
- Store uploaded images on persistent storage; they are not committed to Git.
- Public registration cannot assign roles. Every administrative API checks the current stored role.
- Optional Firebase sign-in requires server token verification and explicit account linking; the old raw-email endpoint is no longer trusted.
- Booking duplicate protection is per user and slot. Multi-veterinarian capacity scheduling is not modeled.

The v2.0.0 release notes remain attached to the GitHub release. Browser map tiles use fixtures in automated checks; verify live map, mail, and PostgreSQL integrations in staging.
