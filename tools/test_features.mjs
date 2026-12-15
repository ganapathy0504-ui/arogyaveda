// Quick checks for the live-post filter, the weekly digest and the welcome email's free download:  node tools/test_features.mjs
import assert from "node:assert/strict";
import { live } from "./build_pages.mjs";
import { run, http, welcomeEmail } from "./send_email.mjs";

const now = new Date("2026-12-15T12:00:00+05:30");
assert.equal(live({}, now), true);
assert.equal(live({ draft: true }, now), false);
assert.equal(live({ publishAt: "2026-12-16T09:00:00+05:30" }, now), false);
assert.equal(live({ publishAt: "2026-12-15T09:00:00+05:30" }, now), true);

const settings = { name: "Test Writer", contact: { email: "hello@example.com" }, newsletter: { supabaseUrl: "https://db.example.com", digest: true },
  leadMagnet: { title: "meal plan", file: "downloads/plan.pdf" } };
assert.match(welcomeEmail(settings, "https://site.example.com", "t").html, /downloads\/plan\.pdf/);

const sent = [];
http.sleep = async () => {};
http.fetch = async (url, o = {}) => {
  if (url.includes("/rest/v1/subscribers")) return new Response(JSON.stringify([{ email: "a@example.com", token: "t1", interests: [] }, { email: "b@example.com", token: "t2", interests: ["Recipes"] }]));
  if (url.includes("outbox")) { sent.push(JSON.parse(o.body)); return new Response("{}"); }
  if (url.includes("TOKEN_URL")) return new Response(JSON.stringify({ value: "id" }));
  throw new Error("unexpected " + url);
};
process.env.ACTIONS_ID_TOKEN_REQUEST_URL = "https://TOKEN_URL/?x=1"; process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = "x";
const recent = new Date(Date.now() - 2 * 864e5).toISOString(), old = new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10);
const posts = [{ id: "fresh-one", title: "Fresh", summary: "New", category: "Mind", date: recent.slice(0, 10), publishAt: recent }, { id: "old-one", title: "Old", summary: "x", category: "Mind", date: old }];
const fs = await import("node:fs"), ledgerPath = new URL("./newsletter-sent.json", import.meta.url), before = fs.existsSync(ledgerPath) ? fs.readFileSync(ledgerPath) : null;
try {
  assert.equal(await run({ kind: "digest", settings, posts, site: "https://site.example.com", serviceKey: "k" }), 0);
  assert.equal(sent.length, 1, "the Recipes-only reader gets no Mind digest");
  assert.equal(sent[0].to, "a@example.com");
  assert.match(sent[0].html, /Fresh/); assert.doesNotMatch(sent[0].html, /Old/);
  assert.equal(await run({ kind: "digest", settings, posts, site: "https://site.example.com", serviceKey: "k" }), 0);
  assert.equal(sent.length, 1, "a story goes in one digest only");
  assert.equal(await run({ kind: "digest", settings: { ...settings, newsletter: { ...settings.newsletter, digest: false } }, posts: [{ ...posts[0], id: "another" }], site: "x", serviceKey: "k" }), 0);
  assert.equal(sent.length, 1, "digest off sends nothing");
} finally { before ? fs.writeFileSync(ledgerPath, before) : fs.rmSync(ledgerPath, { force: true }); }
console.log("feature checks passed");
