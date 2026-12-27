"""Exercise the production bundle against an isolated Flask instance.

Build the frontend, then run python tests/browser_smoke.py. Set CHROMIUM_PATH
to use a system browser instead of the one installed by Playwright.
Add --playroom for the isolated Chromium software WebGL checks.
Only local test accounts, requests and messages are created.
"""

import argparse
import json
import os
import re
import sys
import threading
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from werkzeug.security import generate_password_hash
from werkzeug.serving import make_server

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from zentail import create_app  # noqa: E402
from zentail.database import metadata  # noqa: E402

OUT = ROOT / "work/browser-smoke"
OWNER = "owner@example.test"
STAFF = "staff@example.test"
PASSWORD = "BrowserTest42!"
MOBILE = {"width": 390, "height": 844}
DESKTOP = {"width": 1440, "height": 960}


def application(directory):
    app = create_app(
        {
            "TESTING": True,
            "DATABASE_URL": f"sqlite:///{directory / 'smoke.sqlite3'}",
            "SECRET_KEY": "isolated-browser-fixture-only",
            "SESSION_COOKIE_SECURE": False,
            "RATELIMIT_ENABLED": False,
            "MAIL_SERVER": "",
            "MAIL_SUPPRESS_SEND": True,
            "FIREBASE_ENABLED": False,
            "UPLOAD_FOLDER": str(directory / "uploads"),
        }
    )
    db = app.extensions["zentail_db"]
    metadata.create_all(db.engine)
    db.users.insert_one(
        {
            "name": "Test Staff",
            "email": STAFF,
            "role": "admin",
            "password_hash": generate_password_hash(PASSWORD),
        }
    )
    return app, db


def new_page(browser, diagnostics, *, mobile=False):
    context = browser.new_context(
        viewport=MOBILE if mobile else DESKTOP,
        has_touch=mobile,
        is_mobile=mobile,
        reduced_motion="reduce" if mobile else "no-preference",
        permissions=[],
    )
    context.add_init_script("""
        window.cspViolations = [];
        document.addEventListener("securitypolicyviolation", e => {
          window.cspViolations.push(e.violatedDirective + " " + e.blockedURI);
        });
    """)
    page = context.new_page()
    page.set_default_timeout(30000)
    page.on("pageerror", lambda err: diagnostics["errors"].append(str(err)))
    page.on(
        "console",
        lambda msg: diagnostics["console"].append(msg.text) if msg.type == "error" else None,
    )
    page.on(
        "requestfailed",
        lambda req: diagnostics["failed"].append({"url": req.url, "failure": req.failure}),
    )
    return page


def check_layout(page, label):
    page.evaluate("Array.from(document.images).forEach(i => i.loading = 'eager')")
    page.wait_for_function("Array.from(document.images).every(i => i.complete)")
    page.evaluate("document.fonts.ready")
    broken = page.evaluate("""
        Array.from(document.images)
          .filter(i => new URL(i.src).origin === location.origin && !i.naturalWidth)
          .map(i => i.src)
    """)
    assert not broken, (page.url, broken)
    assert not page.evaluate("window.cspViolations"), page.evaluate("window.cspViolations")
    if label:
        page.screenshot(path=OUT / f"{label}.png", full_page=True, animations="disabled")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), (
        f"Horizontal overflow at {page.url}, viewport {page.viewport_size}"
    )


def visit(page, base, path, label=None):
    response = page.goto(base + path)
    assert response.status == 200 and urlsplit(page.url).path == urlsplit(path).path, page.url
    expect(page.locator("h1").first).to_be_visible(timeout=15000)
    check_layout(page, label)


def fill(page, **fields):
    for key, value in fields.items():
        page.locator(f'[name="{key}"]').fill(value)


def submit(page, name, path, *, method="POST", status=200):
    with page.expect_response(
        lambda r: urlsplit(r.url).path == path and r.request.method == method
    ) as saved:
        page.get_by_role("button", name=name, exact=True).click()
    assert saved.value.status == status, (path, saved.value.status)


def sign_in(page, base, email):
    visit(page, base, "/login")
    fill(page, email=email, password=PASSWORD)
    submit(page, "Log in", "/api/user/login")
    page.wait_for_url(base + ("/admin" if email == STAFF else "/account"))
    expect(page.locator("main h1")).to_be_visible()


def library(page, base, catalog):
    for path, key, action in [
        ("/care", "guides", "Read guide"),
        ("/breeds", "breeds", "Read profile"),
    ]:
        item = catalog[key][0]
        visit(page, base, path, key)
        search = page.locator('input[type="search"]')
        search.fill("no such animal xyz")
        expect(page.locator("main article")).to_have_count(0)
        search.fill(item["name"])
        result = page.locator("main article")
        expect(result).to_have_count(1)
        expect(result.locator("h2")).to_have_text(item["name"])
        result.get_by_text(action, exact=True).click()
        expect(page.get_by_text(item["body"].split("\n")[0], exact=False).first).to_be_visible()
        expect(page.locator(f'a[href="{item["source"]}"]').first).to_be_visible()

    visit(page, base, "/products", "products")
    product = catalog["products"][0]
    page.locator('input[type="search"]').fill(product["name"])
    link = page.locator('article a[rel~="sponsored"]')
    expect(link).to_have_count(1)
    expect(link).to_have_attribute("href", product["url"])
    assert urlsplit(product["url"]).scheme == "https"
    assert "noopener" in link.get_attribute("rel").split()
    # Inspect the outgoing link without submitting anything to a retailer.


def directory(page, base, catalog):
    visit(page, base, "/vet-locator", "clinics")
    request_location = page.get_by_role("button", name="Use my location")
    # Explicit denial. City search must remain usable without a location grant.
    request_location.click()
    page.locator('input[type="search"]').fill("Chennai")
    cards = page.locator("main article")
    expect(cards.first).to_contain_text("Valasaravakkam")
    expect(cards.first.locator('a[href^="tel:"]').first).to_be_visible()
    clinic = catalog["clinics"][1]
    page.context.set_geolocation({"latitude": clinic["lat"], "longitude": clinic["lng"]})
    page.context.grant_permissions(["geolocation"], origin=base)
    visit(page, base, "/vet-locator")
    request_location.click()
    expect(cards.first).to_contain_text(clinic["name"])
    expect(cards.first.locator("small")).to_contain_text("0.0 km")
    return clinic


def owner_flow(page, base, db, clinic):
    visit(page, base, "/create-account")
    fill(page, name="Browser Owner", email=OWNER, password=PASSWORD)
    submit(page, "Create account", "/api/user/register", status=201)
    page.wait_for_url(base + "/login*")
    expect(page.get_by_role("status")).to_contain_text("Your account is ready")
    assert db.users.find_one({"email": OWNER})["role"] == "user"
    sign_in(page, base, OWNER)

    page.get_by_role("button", name="Add a pet").click()
    fill(page, name="Browser Luna", breed="Labrador")
    page.locator('select[name="species"]').select_option("dog")
    submit(page, "Save pet", "/api/pets", status=201)
    expect(page.locator("main article")).to_contain_text("Browser Luna")
    visit(page, base, "/vet-locator")
    page.locator('input[type="search"]').fill(clinic["name"])
    page.locator("main article").get_by_role("link", name="Request visit").click()
    page.wait_for_url(base + "/book-slot?clinic=" + clinic["id"])
    expect(page.locator('[name="owner_name"]')).to_have_value("Browser Owner")
    page.get_by_label("Saved pet").select_option(label="Browser Luna")
    expect(page.locator('[name="pet_name"]')).to_have_value("Browser Luna")
    expect(page.locator('[name="breed"]')).to_have_value("Labrador")
    fill(
        page,
        contact="+919876543210",
        date=(date.today() + timedelta(days=8)).isoformat(),
        time="11:30",
        reason="Annual checkup",
    )
    page.locator('[name="pet_type"]').select_option("dog")
    check_layout(page, "booking")
    submit(page, "Send request", "/api/appointments", status=201)
    page.wait_for_url(base + "/account*")
    expect(page.locator("main")).to_contain_text("Browser Luna")
    expect(page.locator("main")).to_contain_text(re.compile("pending", re.I))
    query = {"email": OWNER, "pet_name": "Browser Luna", "clinic_name": clinic["name"]}
    assert db.appointments.count_documents(query) == 1
    booking = db.appointments.find_one(query)
    assert booking["status"] == "pending"
    return booking["_id"]


def staff_flow(page, base, db, booking_id):
    sign_in(page, base, STAFF)
    expect(page.get_by_role("region", name="Published content")).to_be_visible()
    expect(page.get_by_text("Past 24 hours")).to_be_visible()
    expect(page.locator("main")).to_contain_text("Browser Luna")
    visit(page, base, "/admin/bookings", "bookings")
    row = page.locator("article").filter(has_text="Browser Luna")
    row.get_by_role("button", name="Approve", exact=True).click()
    with page.expect_response(base + "/admin/appointments/approve/" + booking_id) as response:
        page.get_by_role("dialog").get_by_role("button", name="Approve", exact=True).click()
    assert response.value.ok
    expect(row).to_contain_text(re.compile("confirmed", re.I))
    assert db.appointments.find_one({"_id": booking_id})["status"] == "confirmed"

    visit(page, base, "/admin/messages")
    expect(page.locator("main")).to_contain_text("Please add a new clinic")
    visit(page, base, "/admin/site", "editor")
    page.get_by_label("Headline", exact=True).fill("Gentle care for")
    submit(page, "Publish changes", "/api/studio/site", method="PUT")
    for path in ["users", "analytics", "clinics", "audit", "products", "breeds", "guides"]:
        visit(page, base, f"/admin/{path}")


def playroom_fallback(browser, base, diagnostics):
    page = new_page(browser, diagnostics, mobile=True)
    visit(page, base, "/play")
    expect(page.locator(".zt-unavailable")).to_be_visible()
    expect(page.locator(".zt-playroom-poster")).to_be_visible()
    expect(page.locator(".zt-playroom-actions")).to_have_count(0)
    page.get_by_role("link", name="Explore dog care").click()
    page.wait_for_url(base + "/care?pet=dog")
    expect(page.locator("main article").first).to_be_visible()
    page.context.close()


def playroom_controls(browser, base, diagnostics):
    page = new_page(browser, diagnostics, mobile=True)
    visit(page, base, "/play")
    resume = page.get_by_role("button", name="Resume animation")
    expect(resume).to_be_visible(timeout=20000)
    canvas = page.locator(".zt-playroom canvas")
    status = page.locator(".zt-playroom-status")
    # Reduced motion shows each result as a still, even before the animation runs.
    frame = canvas.screenshot()
    for action, feedback in [
        ("Pet pup", "enjoyed"),
        ("Toss ball", "rolled"),
        ("Give water", "full"),
    ]:
        page.get_by_role("button", name=action).click()
        expect(status).to_contain_text(feedback)
        next_frame = canvas.screenshot()
        assert frame != next_frame, f"No visible response to {action}"
        frame = next_frame
    # Put the browser in keyboard mode first so both frames have the focus ring.
    canvas.press("Home")
    front = canvas.screenshot()
    canvas.press("ArrowRight")
    assert canvas.screenshot() != front, "The keyboard did not rotate the scene"
    canvas.press("Home")
    assert canvas.screenshot() == front, "The camera did not reset"
    resume.click()
    page.get_by_role("button", name="Pause animation").click()
    expect(resume).to_be_visible()
    check_layout(page, "phone-playroom")
    page.context.close()


def exercise(browser, base, db, diagnostics):
    page = new_page(browser, diagnostics)
    catalog = page.request.get(base + "/api/studio").json()
    visit(page, base, "/", "home")
    expect(page.locator("h1")).to_contain_text(catalog["site"]["headline"])
    expect(page.get_by_role("banner").get_by_role("link", name="Clinics")).to_be_visible()
    library(page, base, catalog)
    playroom_fallback(browser, base, diagnostics)
    clinic = directory(page, base, catalog)
    visit(page, base, "/contact")
    fill(page, name="Guest", email="guest@example.test", message="Please add a new clinic")
    submit(page, "Send message", "/api/contact", status=201)
    booking_id = owner_flow(page, base, db, clinic)

    phone = new_page(browser, diagnostics, mobile=True)
    for path in [
        "/",
        "/about",
        "/privacy",
        "/contact",
        "/care",
        "/breeds",
        "/products",
        "/vet-locator",
        "/login",
        "/create-account",
    ]:
        visit(phone, base, path, "phone-" + (path[1:] or "home"))
    phone.get_by_role("button", name="Open menu").click()
    phone.get_by_role("link", name="Clinics", exact=True).click()
    expect(phone.locator("main h1")).to_have_text("Find a clinic")
    phone.context.close()
    staff = new_page(browser, diagnostics)
    staff_flow(staff, base, db, booking_id)
    staff.set_viewport_size(MOBILE)
    for path in ["", "/bookings", "/site", "/messages", "/clinics"]:
        visit(staff, base, "/admin" + path, "phone-admin" + path.replace("/", "-"))

    page.set_viewport_size(MOBILE)
    visit(page, base, "/account", "phone-account")
    expect(page.locator("main")).to_contain_text(re.compile("confirmed", re.I))
    page.set_viewport_size(DESKTOP)
    submit(page, "Log out", "/api/user/logout")
    page.wait_for_url(base + "/")
    assert page.request.get(base + "/api/my-appointments").status == 401
    expect(page.locator("h1")).to_contain_text("Gentle care for")


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--playroom", action="store_true", help="Exercise the 3D renderer")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    diagnostics = {"errors": [], "console": [], "failed": []}
    with TemporaryDirectory() as directory:
        app, db = application(Path(directory))
        server = make_server("127.0.0.1", 0, app, threaded=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                base = f"http://127.0.0.1:{server.server_port}"
                executable = os.getenv("CHROMIUM_PATH") or None
                # Keep the software GPU worker out of form and navigation tests.
                browser = playwright.chromium.launch(
                    headless=True,
                    executable_path=executable,
                    args=["--disable-webgl"],
                )
                try:
                    exercise(browser, base, db, diagnostics)
                finally:
                    browser.close()
                if args.playroom:
                    renderer = playwright.chromium.launch(
                        headless=True,
                        executable_path=executable,
                        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
                    )
                    try:
                        playroom_controls(renderer, base, diagnostics)
                    finally:
                        renderer.close()
                assert not diagnostics["errors"], diagnostics["errors"]
                assert not diagnostics["console"], diagnostics["console"]
        finally:
            (OUT / "browser-diagnostics.json").write_text(json.dumps(diagnostics, indent=2))
            server.shutdown()
            thread.join()
            server.server_close()
            db.engine.dispose()
    print(f"Browser smoke passed. Screenshots in {OUT}")


if __name__ == "__main__":
    run()
