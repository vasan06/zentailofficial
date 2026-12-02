# Deployment and migration

## Prepare configuration

Use Python 3.12+ and Node.js 24. Copy `.env.example` to `.env` locally; configure the same variables in your hosting provider in production. Never commit `.env`.

Set a long random `SECRET_KEY`, your own `MONGO_URI`, and `MONGO_DB_NAME`. Set `SESSION_COOKIE_SECURE=true` behind HTTPS. Set `RATELIMIT_STORAGE_URI` to a shared Redis URL for multi-worker deployments; `memory://` is suitable only for local development. Configure mail variables only if cancellation emails should be sent.

**Rotate the MongoDB, mail and session credentials exposed in the original repository before deployment.** The refurbishment removes them from current source but does not rewrite Git history or revoke credentials. Rotate in the respective provider accounts; then update deployment secrets. Changing the session secret invalidates old sessions.

## Existing MongoDB data

Back up the database and pause application writes during migration. No migration runs automatically at import or server startup.

```sh
pip install -r requirements.txt
flask --app app migrate-db --dry-run
flask --app app migrate-db
flask --app app init-db
```

Preflight checks all records before applying normalization. It rejects missing/duplicate normalized user emails, invalid legacy appointment times/dates/statuses and duplicate active bookings for the same user, clinic and slot. Resolve ambiguous records manually against the backup; migration never merges or deletes them. If interrupted, rerun preflight; the normalization is idempotent. These commands are not a cross-collection transaction, so keep writes paused until indexes finish.

The unique active-booking index prevents one account from submitting the same clinic/date/time twice. It does not limit clinic-wide capacity: there is no clinician/resource capacity model in the original application.

## Accounts and administrators

Existing MongoDB bcrypt password hashes remain supported. New accounts use Werkzeug scrypt. Login uses the normalized stored email. Browser-supplied roles and email prefixes never confer administrative permission.

After registering the intended staff account, an operator with server access can grant or revoke its role:

```sh
flask --app app set-admin staff@example.com
flask --app app set-admin --revoke staff@example.com
```

The command requires an existing active account; it does not create users or print passwords. Role changes are checked against the database on subsequent requests.

Firebase-only accounts are not automatically converted into password accounts. Optional `/firebase-login` requires `FIREBASE_ENABLED=true`, the separately installed `firebase-admin` package, service credentials configured through `GOOGLE_APPLICATION_CREDENTIALS`, and an explicit `firebase_uid` link on the existing local account. The new web login uses local credentials; a Firebase client integration is not enabled by default. Do not link a privileged account based only on a claimed email. Plan account recovery/linking with verified identity before switching existing Firebase-only users.

## Build and serve

```sh
npm ci --prefix frontend
npm run build --prefix frontend
# Configure secrets and complete migrations/indexes before this command.
gunicorn --bind 0.0.0.0:3000 --workers 2 app:app
```

Build `frontend/dist` during deployment; it is deliberately excluded from source control. Flask serves built assets and known React navigation routes from the same origin. The `Procfile` retains the Gunicorn entry point. `/health` is a process liveness check, not proof of MongoDB connectivity.

Persist `static/uploads` (or the configured upload directory) on durable storage. Images are decoded and re-encoded to randomized WebP files; application requests are size-limited. Use persistent/shared storage across instances. Existing static image assets remain in the repository.

Behind a reverse proxy, configure HTTPS and forwarding intentionally. The application does not blindly trust arbitrary forwarded client headers. Rate limiting uses the direct request address; ensure your deployment's proxy/client identity policy is appropriate before scaling.

## Validate staging before traffic

Run `python -m pytest -q` after installing `requirements-dev.txt`, and build the frontend. In staging with your own MongoDB, verify account login, staff role, booking creation/status changes, uploads and mail delivery. Check external map tiles/routing in your deployment's network policy. Keep the database backup and previous release available for rollback; restoring old vulnerable code to public traffic is not recommended.
