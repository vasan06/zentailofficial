# ZenTail

ZenTail is a veterinary clinic web application built with **React + Vite**, **Flask**, and **MongoDB**. Public pages retain the existing visual identity. The administrative workspace manages appointments, products, breeds and aggregate activity.

## Local setup

Requires Python 3.12+, Node.js 22.12+ (24 recommended), and MongoDB.

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Set a unique SECRET_KEY and your own MONGO_URI in .env.
# For local HTTP only, set SESSION_COOKIE_SECURE=false.
npm ci --prefix frontend
npm run build --prefix frontend
flask --app app init-db
flask --app app run --port 5000
```

For an existing database, follow [deployment and migration](docs/DEPLOYMENT.md) before `init-db`. Never reuse credentials previously committed to this repository.

During frontend development run Flask on port 5000 and `npm run dev --prefix frontend` in another terminal. Vite proxies API requests to Flask; the production build is served by Flask directly.

Register a normal account through the site, then provision administrator access using the explicit Flask CLI described in the deployment guide. The word “admin” in an email address grants no privileges.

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
docs/                   Deployment, architecture and release notes
```

## Verification

```sh
pip install -r requirements-dev.txt
python -m pytest -q
npm ci --prefix frontend
npm run build --prefix frontend
```

Tests inject an isolated mock MongoDB and never use a production database. CI runs backend tests and the production frontend build. Mock tests do not replace staging checks against your MongoDB deployment, mail provider or external map services.

## Operations

- Deploy behind HTTPS with a unique secret, secure cookies and a shared Redis rate-limit store.
- Back up existing MongoDB data, pause writes, preflight migration, then create indexes.
- Store uploaded images on persistent storage; they are not committed to Git.
- Public registration cannot assign roles. Every administrative API checks the current stored role.
- Optional Firebase sign-in requires server token verification and explicit account linking; the old raw-email endpoint is no longer trusted.
- Booking duplicate protection is per user and slot. Multi-veterinarian capacity scheduling is not modeled.

See [deployment](docs/DEPLOYMENT.md), [security](SECURITY.md) and [release notes](docs/RELEASE_NOTES.md).
