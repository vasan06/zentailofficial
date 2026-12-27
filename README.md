# ZenTail

<img src="static/pets/friends.webp" width="290" align="right" alt="A corgi in a teal scarf, a kitten, a rabbit and a budgie">

ZenTail helps people find veterinary clinics, request visits and care for their pets. It brings together private pet profiles, illustrated breed and species guides, retailer links and an interactive 3D garden.

The starting collection covers dogs, cats, birds, rabbits, fish, small mammals, reptiles and horses. Owners can also save other types of pets. Visitors can explore the site before creating an account.

[Release notes](RELEASE_NOTES.md) · [Report an issue](https://github.com/vasan06/zentailofficial/issues)

<br clear="right">

## Explore the site

| Page | What you can do |
| --- | --- |
| `/` and `/play` | Meet Biscuit, rotate the garden, pat the pup, throw a ball or refill the water bowl. |
| `/care` and `/breeds` | Search eight care guides and 28 animal profiles by name or group. Each article links to its source. |
| `/vet-locator` | Search ten clinics in Coimbatore, Tiruppur, Chennai and Madurai. Call, get directions or follow a clinic's own booking link where available. |
| `/account` and `/book-slot` | Save a pet, request a visit, check its status or withdraw a pending request. |
| `/products` | Browse supplies by animal and open a retailer's product page. The retailer handles prices, payment and delivery. |
| `/about`, `/privacy` and `/contact` | Learn how the site works or send a correction to the staff inbox. |
| `/admin` | Edit public copy, artwork, clinic details, articles and referral links. Manage appointments, review messages, suspend member access and inspect activity. |

**Clinic coverage.** The directory starts with curated listings in Tamil Nadu. Location access is optional. The browser calculates straight-line distances locally for the eight listings with coordinates. The other two appear after them. City search works with location access turned off.

**Visit requests.** A request stays pending until staff check availability with the clinic and approve it. ZenTail does not reserve time in a third-party calendar. Duplicate checks cover one owner's active requests at a given time. For urgent care, contact a veterinary clinic directly.

**Retail links.** The eight initial product URLs are untagged. Staff can replace them with approved affiliate links in `/admin/products`. The catalog discloses referrals and marks outbound links as sponsored. There is no local cart, checkout or payment collection.

## Run locally

Use Python 3.12 and Node.js 24. From the repository root in a POSIX shell, start with a new environment.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
cp -n .env.example .env
python -c 'import secrets; print(secrets.token_hex(32))'
```

Set `SECRET_KEY` in `.env` to the generated value. For local HTTP, set `SESSION_COOKIE_SECURE=false`. Leave `DATABASE_URL` unset to create the local database at `instance/zentail-dev.sqlite3`.

```sh
npm ci --prefix frontend
npm run build --prefix frontend
flask --app app run --port 5000
```

Open [ZenTail locally](http://127.0.0.1:5000/). For live frontend edits, leave Flask running and start `npm run dev --prefix frontend` in another terminal. Vite proxies the API to Flask.

## Set up staff access

Register an account at `/create-account`. Verify the account owner before granting access. Run the relevant command in the environment connected to that account's database.

```sh
flask --app app set-admin staff@example.com
```

Sign in again and open `/admin`. To remove staff access, run `flask --app app set-admin --revoke staff@example.com`. Role changes and account suspension invalidate earlier sessions. Registration creates a regular member. The web editor cannot grant administrator privileges.

The site editor publishes changes as soon as they are saved. It controls the brand, page titles and introductions, homepage artwork, notice, contact details, About text and footer. The collection editors manage public content. Changes to those records and account moderation appear in the audit history. Keep credentials, clinical records and personal information out of public fields and uploaded images.

## Deploy or upgrade

1. Back up PostgreSQL and persistent uploads. Install `requirements.txt`, run `npm ci --prefix frontend` and build the frontend.
2. Set a unique production `SECRET_KEY`, a PostgreSQL `DATABASE_URL` using `postgresql+psycopg://`, `SESSION_COOKIE_SECURE=true` and a shared Redis `RATELIMIT_STORAGE_URI`. Serve over HTTPS. The default clinic time zone is `Asia/Kolkata`.
3. Run `flask --app app init-db` once **before serving traffic**. Check the public catalog and existing account and appointment counts, then start `gunicorn app:app`.
4. Check `/health`, `/api/studio`, staff sign-in and the booking flow in staging. Verify clinic contact details, operating procedures and destinations before launch. Configure SMTP if cancellation emails are required.

The upgrade adds four tables alongside the previous schema. Starter data in [zentail/content](zentail/content) is inserted when `studio_content` is created. Running setup again preserves staff edits and removals. Existing breed and product records remain in the staff archive at `/admin/archive`. Uploaded files under `static/uploads` are public and need persistent storage.

Local SQLite data is separate from production. For a legacy MongoDB import, back up both databases and use an empty target. Install `requirements-migration.txt`, set `MONGO_SOURCE_URI` and `MONGO_SOURCE_DB`, then run `flask --app app import-mongo --dry-run` before `flask --app app import-mongo`. Compare record counts before retiring the source.

## Verify a change

```sh
python -m pytest -q
ruff check zentail tests
npm test --prefix frontend
npm run format:check --prefix frontend
npm run build --prefix frontend
python -m playwright install chromium
python tests/browser_smoke.py
```

The suite uses isolated fixtures. Set `TEST_POSTGRES_URL` only for a disposable PostgreSQL database named `zentail` to include the schema and index check. Never point it at production. Set `CHROMIUM_PATH` to use another local Chromium executable.

Run `python tests/browser_smoke.py --playroom` for the additional 3D checks on a local software renderer. The default run also simulates unavailable WebGL. Browser screenshots and diagnostics stay under the ignored `work/browser-smoke/` directory.

## Implementation

- [React and Vite](frontend/src) serve the public routes and a separate staff workspace. The [Three.js garden](frontend/src/play) loads near the viewport, pauses offscreen and supports touch, keyboard rotation, Home to reset and reduced motion. Without WebGL 2, visitors see an illustration and a link to dog care.
- [Flask routes](zentail/routes) use SQLAlchemy, server-side role and ownership checks, password hashing, session cookies, CSRF tokens, rate limits and a content security policy. The staff interface and private APIs check the current stored role.
- [Tests](tests) cover API permissions, persistence and complete local browser journeys. [Frontend tests](frontend/tests) cover requests, distance sorting, filtering and safe sign-in destinations.

Licensed under the [MIT License](LICENSE).
