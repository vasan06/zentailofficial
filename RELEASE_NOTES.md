# ZenTail v3.0.0

ZenTail opens with a public pet library, a local clinic finder and a 3D garden. Sign in to save pets and track visit requests. Staff can update the public site without a new deployment.

## What's new

- Meet Biscuit in the garden. Pat the corgi, toss a bouncing ball, fill the water bowl and rotate the scene. Motion controls, keyboard access and a fallback illustration keep the page usable across devices.
- Search 28 animal profiles and eight care guides across eight pet groups. Each entry links to further reading.
- Find a clinic by city or opt into local distance sorting. The starter directory includes ten clinics in four Tamil Nadu cities. Eight have coordinates.
- Save private pet profiles, fill a visit request from a profile and withdraw a pending request. Staff check availability directly with the clinic before confirmation.
- Open eight product listings at third-party retailers. Affiliate tracking begins only after staff supply approved links.
- Edit the home page and directory copy, manage listings, process requests, read contact messages, moderate members and review activity in the staff workspace.

## Upgrade from v2

1. Back up PostgreSQL and uploads. Build the frontend and install the server dependencies from this release.
2. Set the production database URL, secret, secure cookie policy, clinic time zone and shared rate limiter as described in the README.
3. Run `flask --app app init-db` before switching traffic. This adds `studio_content`, `studio_audit`, `contact_messages` and `pet_profiles`. Starter content is inserted only when the content table is created.
4. Verify the directory, existing sign-ins and past appointments. Test an appointment with an isolated account in staging. Staff should review public contacts and retailer destinations before launch.

The public catalog is now served by `GET /api/studio`. The previous product and breed APIs require staff access. Their existing records remain in `/admin/archive`. New appointment requests must include a listed `clinic_id`. The server resolves the name. Clients should refresh their session after account or role changes.

To roll back, pause writes, preserve new data and restore the previous service and frontend together. Keep the additional tables for reconciliation. Invalidate existing sessions when reverting to older authorization code. Verify the earlier public catalog and appointment counts before reopening access.

## Verification

| Check | Before the rebuild | Release candidate |
| --- | --- | --- |
| Python regression suite | 47 passed and one conditional PostgreSQL check skipped, then passed against a disposable database | 64 passed including the PostgreSQL schema and index check |
| JavaScript tests | 3 passed | 6 passed |
| Production build | Passed | Passed with separate on-demand 3D bundles |
| Chromium | Original workflow passed | Phone and desktop journeys passed |
| Upgrade | Existing local schema with sample data | Account, appointment and archived breed survived two setup runs |

### Acceptance cases

| Action | Expected result |
| --- | --- |
| Deny geolocation, search by city, then grant a test position | Search remains available. The closest geocoded clinic sorts first. |
| Find an animal and open a guide, then try an unmatched query | The article links to a source. An empty search result can be cleared. |
| Inspect a product destination | The link opens the retailer over HTTPS with sponsored link attributes. |
| Create a pet and request a visit as its owner | The form fills from the pet, the request starts pending and staff approval appears in the owner's account. |
| Attempt another owner's pet edit or open the staff API as a member | The API rejects the request and preserves the record. |
| Suspend and restore a member or change a staff role | The previous session cannot regain access. |
| Submit a contact message and publish a headline as staff | The message appears in the private inbox and the new heading appears publicly. |
| Disable WebGL or request reduced motion | The fallback still leads to care guides. With WebGL, paused controls change the scene and the Home key resets the camera. |

The README lists repeatable commands. Browser tests use isolated accounts, simulated location data and local booking records. They do not contact clinics, place orders or verify live SMTP delivery.
