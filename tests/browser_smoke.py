"""Real-browser smoke against an ephemeral SQLite database.

Build frontend first; run: PLAYWRIGHT_BROWSERS_PATH=/workspace/work/playwright \
.venv/bin/python tests/browser_smoke.py
No deployment credentials are used and all records disappear at exit.
"""

import sys
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import expect, sync_playwright
from werkzeug.security import generate_password_hash
from werkzeug.serving import make_server

from zentail import create_app
from zentail.database import metadata

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "work/browser-smoke"


def run():
    OUT.mkdir(parents=True, exist_ok=True)
    app = create_app(
        {
            "TESTING": True,
            "DATABASE_URL": f"sqlite:///{OUT / f'smoke-{uuid4()}.sqlite3'}",
            "SECRET_KEY": "isolated-browser-fixture-only",
            "SESSION_COOKIE_SECURE": False,
            "RATELIMIT_ENABLED": False,
            "MAIL_SERVER": "",
            "MAIL_SUPPRESS_SEND": True,
            "FIREBASE_ENABLED": False,
            "UPLOAD_FOLDER": str(OUT / "uploads"),
        }
    )
    db = app.extensions["zentail_db"]
    metadata.create_all(db.engine)
    for role in ("user", "admin"):
        db.users.insert_one(
            {
                "name": "Smoke Owner",
                "email": f"{role}@example.test",
                "role": role,
                "password_hash": generate_password_hash("SmokePass123!"),
            }
        )
    product = db.products.insert_one(
        {
            "name": "Smoke Dog Food",
            "category": "Dog",
            "type": "Food",
            "brand": "Smoke",
            "quantity": 2,
            "unit": "kg",
            "price": 450,
            "image": "/static/images/10.jpg",
            "marketplaces": [],
        }
    ).inserted_id
    db.breeds.insert_one(
        {
            "name": "Smoke Retriever",
            "species": "Dog",
            "purpose": "Companion",
            "lifespan": "10–12 years",
            "about": "Friendly family companion.",
        }
    )
    appointment = db.appointments.insert_one(
        {
            "owner_name": "Smoke Owner",
            "email": "user@example.test",
            "phone": "+919876543210",
            "pet_name": "Smoke Milo",
            "pet_type": "Dog",
            "clinic_name": "Smoke Clinic",
            "reason": "Routine checkup",
            "date": (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d"),
            "time": "10:30",
            "status": "pending",
            "active": True,
            "created_at": datetime.now(timezone.utc),
        }
    ).inserted_id
    server = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    errors = []
    console_errors = []
    failed_requests = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context()
            # Third-party map availability/TLS is not part of isolated app verification.
            # Serve a valid neutral tile; staging must verify live OSM/OSRM separately.
            from io import BytesIO

            from PIL import Image

            tile = BytesIO()
            Image.new("RGB", (256, 256), "#e7eeea").save(tile, format="PNG")
            context.route(
                "https://*.tile.openstreetmap.org/**",
                lambda route: route.fulfill(
                    status=200, content_type="image/png", body=tile.getvalue()
                ),
            )
            context.add_init_script(
                "window.cspViolations=[]; document.addEventListener('securitypolicyviolation', e => window.cspViolations.push(e.violatedDirective + ': ' + e.blockedURI));"
            )
            page = context.new_page()
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )
            page.on(
                "requestfailed",
                lambda req: failed_requests.append({"url": req.url, "failure": req.failure}),
            )

            def ready():
                page.wait_for_load_state("networkidle")
                page.evaluate("Array.from(document.images).forEach(i => i.loading = 'eager')")
                page.wait_for_function("Array.from(document.images).every(i => i.complete)")
                page.evaluate("document.fonts.ready")
                broken = page.evaluate(
                    "Array.from(document.images).filter(i => new URL(i.src).origin === location.origin && !i.naturalWidth).map(i => i.src)"
                )
                assert not broken, f"Broken local images: {broken}"
                assert not page.evaluate("window.cspViolations"), page.evaluate(
                    "window.cspViolations"
                )

            page.on(
                "pageerror",
                lambda err: (errors.append(str(err)), print("BROWSER ERROR:", err, flush=True)),
            )

            def visit(path, label, mobile=False):
                page.set_viewport_size(
                    {"width": 390 if mobile else 1440, "height": 844 if mobile else 1000}
                )
                response = page.goto(base + path)
                assert response.status == 200, (path, response.status)
                ready()
                assert page.locator("body").inner_text().strip(), path
                overflow = page.evaluate(
                    "Array.from(document.querySelectorAll('body *')).filter(e => e.getBoundingClientRect().right > innerWidth + 2 && getComputedStyle(e).position !== 'fixed').slice(0,20).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))"
                )
                page.screenshot(
                    path=str(OUT / f"{label}-{'mobile' if mobile else 'desktop'}.png"),
                    full_page=True,
                )
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), (
                    f"Horizontal overflow: {path}: {overflow}"
                )
                page.screenshot(
                    path=str(OUT / f"{label}-{'mobile' if mobile else 'desktop'}.png"),
                    full_page=True,
                )

            def login(role):
                page.goto(base + "/")
                page.get_by_label("Email", exact=True).fill(f"{role}@example.test")
                page.get_by_label("Password", exact=True).fill("SmokePass123!")
                page.locator("button[type=submit]").click()
                page.wait_for_url(base + ("/admin" if role == "admin" else "/home"))
                ready()

            routes = [
                "/",
                "/create-account",
                "/home",
                "/products",
                "/breeds",
                "/about",
                "/privacy",
                "/vet-locator",
                f"/product-detail/{product}",
            ]
            for mobile in (False, True):
                for i, route in enumerate(routes):
                    visit(route, f"public-{i}", mobile)
            page.goto(base + "/create-account")
            page.get_by_label("Pet Parent Name").fill("Browser New Owner")
            page.get_by_label("Email", exact=True).fill("new@example.test")
            page.get_by_label("Choose Password").fill("SmokePass123!")
            page.locator("button[type=submit]").click()
            expect(page.get_by_role("status")).to_contain_text("Account created")
            assert db.users.count_documents({"email": "new@example.test"}) == 1
            login("user")
            for mobile in (False, True):
                visit("/book-slot", "booking", mobile)
                visit(f"/appointment-success/{appointment}", "confirmation", mobile)
            page.goto(base + "/book-slot")
            for name, value in {
                "owner_name": "Smoke Owner",
                "phone": "+919876543210",
                "pet_name": "Browser Luna",
                "breed": "Browser Retriever",
                "clinic_name": "Browser Clinic",
                "date": (datetime.now(timezone.utc) + timedelta(days=8)).strftime("%Y-%m-%d"),
                "reason": "Annual checkup",
            }.items():
                page.locator("#" + name).fill(value)
            page.locator("#pet_type").select_option("Dog")
            page.locator("#hour").select_option("11")
            page.locator("[name=minute]").select_option("30")
            page.locator("[name=meridiem]").select_option("AM")
            page.locator(".vet-appt-submit").click()
            expect(page.get_by_role("heading", name="Appointment Request Sent!")).to_be_visible()
            assert (
                db.appointments.count_documents(
                    {
                        "pet_name": "Browser Luna",
                        "email": "user@example.test",
                        "breed": "Browser Retriever",
                    }
                )
                == 1
            )
            login("admin")
            for mobile in (False, True):
                for i, route in enumerate(
                    [
                        "/admin",
                        "/admin/bookings",
                        "/admin/breeds",
                        "/admin/analytics",
                        "/add-product",
                    ]
                ):
                    visit(route, f"admin-{i}", mobile)
            page.goto(base + "/admin/bookings")
            page.locator("article").filter(has_text="Smoke Milo").get_by_role(
                "button", name="Approve", exact=True
            ).click()
            page.get_by_role("dialog").get_by_role("button", name="Approve", exact=True).click()
            expect(page.get_by_role("status")).to_contain_text("Saved successfully")
            assert db.appointments.find_one({"_id": appointment})["status"] == "confirmed"
            page.goto(base + "/add-product")
            page.get_by_role("button", name="Add product", exact=True).click()
            dialog = page.get_by_role("dialog")
            for label, value in {
                "Product name": "Browser Food",
                "Price (₹)": "200",
                "Pet category": "Dog",
                "Product type (optional)": "Food",
                "Brand (optional)": "QA",
                "Quantity": "1",
                "Unit (optional)": "kg",
                "Image URL": "/static/images/10.jpg",
            }.items():
                dialog.get_by_label(label, exact=True).fill(value)
            dialog.get_by_role("button", name="Add product", exact=True).click()
            expect(page.get_by_role("status")).to_contain_text("Product added successfully")
            assert db.products.count_documents({"name": "Browser Food"}) == 1
            page.locator("article").filter(has_text="Browser Food").get_by_role(
                "button", name="Delete product", exact=True
            ).click()
            page.get_by_role("dialog").get_by_role(
                "button", name="Delete product", exact=True
            ).click()
            expect(page.get_by_role("status")).to_contain_text("Browser Food deleted")
            assert db.products.count_documents({"name": "Browser Food"}) == 0
            page.goto(base + "/admin/breeds")
            page.get_by_role("button", name="Add breed", exact=True).click()
            dialog = page.get_by_role("dialog")
            dialog.get_by_label("Breed name", exact=True).fill("Browser Terrier")
            dialog.get_by_label("Species", exact=True).fill("Dog")
            dialog.get_by_label("Breed image (optional)", exact=True).set_input_files(
                str(ROOT / "static/images/10.jpg")
            )
            dialog.get_by_role("button", name="Add breed", exact=True).click()
            expect(page.get_by_role("status")).to_contain_text("Breed added successfully")
            uploaded = db.breeds.find_one({"name": "Browser Terrier"})
            assert uploaded and uploaded.get("image")
            ready()
            page.locator("article").filter(has_text="Browser Terrier").get_by_role(
                "button", name="Delete breed", exact=True
            ).click()
            page.get_by_role("dialog").get_by_role(
                "button", name="Delete breed", exact=True
            ).click()
            expect(page.get_by_role("status")).to_contain_text("Browser Terrier deleted")
            assert db.breeds.count_documents({"name": "Browser Terrier"}) == 0
            assert not errors, errors
            (OUT / "browser-diagnostics.json").write_text(
                __import__("json").dumps(
                    {"console_errors": console_errors, "failed_requests": failed_requests}, indent=2
                )
            )
            assert not console_errors, console_errors
            browser.close()
    finally:
        (OUT / "browser-diagnostics.json").write_text(
            __import__("json").dumps(
                {
                    "page_errors": errors,
                    "console_errors": console_errors,
                    "failed_requests": failed_requests,
                },
                indent=2,
            )
        )
        server.shutdown()
    print(f"Browser smoke passed; screenshots: {OUT}")


if __name__ == "__main__":
    run()
