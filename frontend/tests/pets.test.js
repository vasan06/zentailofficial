import assert from "node:assert/strict";
import test from "node:test";
import { destination, matches, nearby } from "../src/lib/pets.js";

test("location stays opt-in and a missing position never becomes zero distance", () => {
  const clinics = [
    { name: "Unknown", lat: null, lng: null },
    { name: "Further", lat: 1, lng: 0 },
    { name: "Nearby", lat: 0, lng: 0 },
  ];
  assert.equal(nearby(clinics, null), clinics);
  const sorted = nearby(clinics, { latitude: 0, longitude: 0 });
  assert.deepEqual(
    sorted.map((row) => row.name),
    ["Nearby", "Further", "Unknown"],
  );
  assert.equal(sorted[0].km, 0);
  assert.ok(Math.abs(sorted[1].km - 111.195) < 0.01);
  assert.equal(sorted[2].km, undefined);
  assert.ok(clinics.every((c) => !("km" in c)));
});

test("search covers species labels, city, address, merchant and free text", () => {
  assert.ok(matches({ species: "small-mammal" }, "  Small PETS "));
  assert.ok(matches({ city: "Coimbatore" }, "coim"));
  assert.ok(matches({ address: "5th street" }, "5TH"));
  assert.ok(matches({ merchant: "Sample Store" }, "store"));
  assert.ok(matches({ summary: "A walk" }, "walk"));
  assert.equal(matches({ name: "Milo" }, "rabbit"), false);
});

test("login redirects allow private booking and account only", () => {
  const url =
    "/book-slot?clinic=ABC12345-0123-4567-abc1-0123456789ab".toLowerCase();
  for (const allowed of ["/account", "/book-slot", url])
    assert.equal(destination(allowed), allowed);
  for (const invalid of [
    "//other.test",
    "/admin",
    "https://example.test",
    "/book-slot?clinic=bad",
    "/account#x",
    url + "&next=/other",
    null,
  ]) {
    assert.equal(destination(invalid), "");
  }
});
