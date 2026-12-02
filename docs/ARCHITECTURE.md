# Architecture

## Request flow

Flask serves the built React application on an explicit list of navigation routes. Administrative documents require an authenticated administrator; API endpoints independently enforce authorization, so hiding controls is never a security boundary. React renders public and admin components separately, keeping administrative styling out of public pages.

The shared frontend API helper sends same-origin session cookies, obtains a CSRF token before mutations, and handles token rotation after login/logout. A CSRF rejection can refresh the token once because the server rejected the request before its action ran. Ordinary failed mutations are not automatically replayed.

## Server responsibilities

- `zentail/__init__.py`: environment configuration, extension/blueprint wiring, consistent errors and liveness.
- `security.py`: current identity from stored user ID, current role checks, CSRF, throttling and response policy.
- `routes/auth.py`: validated account registration, password verification, session creation/logout and operator role CLI.
- `routes/catalog.py`: catalog reads and admin writes, typed validation and safe image processing.
- `routes/appointments.py`: owner-scoped booking requests, staff state transitions and optional cancellation notifications.
- `routes/analytics.py`: aggregate activity and bounded event ingestion without raw visitor IP storage.
- `routes/pages.py`: known frontend paths, protected documents and built/static file delivery.
- `database.py`: lazy/injected Mongo access, explicit migration preflight and indexes.
- `repositories.py`: BSON serialization and compatible legacy numeric/ObjectId parsing.

Modules use Flask's application context and injected database extension rather than import-time network connections. Backend tests pass a mock database into the factory. No test requires deployment credentials.

## Data contracts

Catalog IDs are serialized for JSON and accepted as legacy numeric IDs or ObjectIds. New records use MongoDB ObjectIds. User emails normalize before uniqueness checks; production indexes are required for concurrent request correctness.

Appointments have `pending`, `confirmed`, `completed`, or `cancelled` status. Consultation is a flag on a confirmed appointment until completion. Mutations compare the observed state to avoid overwriting concurrent transitions. Reopening a closed appointment respects the active per-user-slot unique index.

The database remains the source of truth. UI errors/loading/empty states are explicit. Optional external email delivery failures do not undo saved cancellation; the staff interface reports the failure.
