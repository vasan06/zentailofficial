# Verification — 2.0.0

Validated on Python 3.12 and Node.js 24 with isolated data.

- `python -m pytest -q`: **40 passed**. Authentication, legacy password compatibility, role revocation, CSRF, appointment ownership/validation/transitions, numeric/ObjectId catalog access, uploads and migration/index behavior.
- `npm test --prefix frontend`: **3 passed**. CSRF refresh/retry, no replay of ordinary failed mutations, bounded retry on persistent CSRF rejection.
- `npm run build --prefix frontend`: production build succeeds.
- `ruff check app.py zentail tests`: passes.
- `npm run format:check --prefix frontend`: passes.
- `pip-audit -r requirements.txt` and `npm audit`: no known vulnerabilities reported for checked dependency versions at verification time.
- `python tests/browser_smoke.py`: headless Chromium exercises public/admin desktop and mobile routes, local image/font readiness, no horizontal overflow, signup/login, booking creation, admin approval, product add/delete and breed upload/delete. The harness creates an ephemeral mock database and cleans up its server.

## Boundaries

Browser map tiles are neutral test fixtures. Live OpenStreetMap tile requests encountered certificate trust failures in this execution environment; production tile/routing availability must be checked in staging. No TLS verification was disabled. Public page and admin screenshots were visually inspected; this is not a claim of pixel-perfect equivalence across every browser/device.

No production MongoDB, real account credentials or SMTP provider was accessed. Mock MongoDB tests cannot prove production topology, concurrency or infrastructure behavior. Run documented migration/index preflight and staging checks before traffic. Existing Firebase-only accounts need an explicit verified linking/recovery plan.

Credentials exposed in the original repository require provider-side rotation. Removing them from current source does not revoke them or remove their history. These checks do not guarantee the absence of every possible defect.
