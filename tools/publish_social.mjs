// Shares stories written on the site (posts.js) to her Instagram, Facebook Page and YouTube.
// Stories that came FROM social media (they have an "instagram" or "link" field) are never re-posted,
// and a story with  share: false  stays on the site only.
// What has been published is recorded per platform in tools/published.json, so each story goes out once
// and a platform that failed is retried on the next run without repeating the others.
//
// Environment (set the platforms she wants; others are skipped):
//   SITE_URL or REPO                 live site address (same as build_pages.mjs)
//   IG_ACCESS_TOKEN                  Instagram token with instagram_business_content_publish
//   FB_PAGE_ID, FB_PAGE_TOKEN        Page token with pages_manage_posts
//   YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN   YouTube upload access (only used for stories with a video)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPosts, siteUrl } from "./build_pages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER = path.join(ROOT, "tools", "published.json");
const GRAPH_IG = "https://graph.instagram.com/v21.0";
const GRAPH_FB = "https://graph.facebook.com/v21.0";
const TAGS = {
  "Nutrition": "#nutrition #clinicalnutrition #healthyeating #arogyaveda",
  "Gut Health": "#guthealth #microbiome #digestion #arogyaveda",
  "Recipes": "#healthyrecipes #indianfood #homecooking #arogyaveda",
  "Mind": "#mentalhealth #psychology #healing #arogyaveda",
};

export const http = { fetch: (...a) => fetch(...a), sleep: ms => new Promise(r => setTimeout(r, ms)) };

async function call(url, { method = "GET", form, json, headers = {}, body } = {}) {
  const init = { method, headers: { ...headers } };
  if (form) { init.body = new URLSearchParams(form); init.method = method === "GET" ? "POST" : method; }
  if (json) { init.body = JSON.stringify(json); init.headers["Content-Type"] = "application/json"; }
  if (body) init.body = body;
  const r = await http.fetch(url, init);
  const text = await r.text();
  if (!r.ok) throw new Error(`${init.method} ${url.split("?")[0]} -> ${r.status}: ${text.slice(0, 300)}`);
  return { data: text ? JSON.parse(text) : {}, headers: r.headers };
}

export function caption(p, storyUrl, withLink = true) {
  return [p.title, "", p.summary, "", withLink ? `Read the full story: ${storyUrl}` : "Full story on the Arogyaveda blog (link in bio).", "", TAGS[p.category] || "#arogyaveda"].join("\n");
}

// Instagram and Facebook fetch photos and videos from the live site, so wait until it's deployed.
async function waitLive(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const r = await http.fetch(url, { method: "HEAD" }).catch(() => null);
    if (r && r.ok) return;
    await http.sleep(15000);
  }
  throw new Error(`not live yet: ${url}`);
}

async function toInstagram(p, env, urls) {
  if (!urls.video && !urls.image) return "skipped: Instagram needs a photo or video";
  const me = (await call(`${GRAPH_IG}/me?fields=user_id&access_token=${env.IG_ACCESS_TOKEN}`)).data.user_id;
  const params = { caption: caption(p, urls.story, false), access_token: env.IG_ACCESS_TOKEN };
  if (urls.video) Object.assign(params, { media_type: "REELS", video_url: urls.video });
  else params.image_url = urls.image;
  const container = (await call(`${GRAPH_IG}/${me}/media`, { form: params })).data.id;
  for (let i = 0; urls.video && i < 40; i++) {  // videos are processed before they can be published
    const st = (await call(`${GRAPH_IG}/${container}?fields=status_code&access_token=${env.IG_ACCESS_TOKEN}`)).data.status_code;
    if (st === "FINISHED") break;
    if (st === "ERROR" || i === 39) throw new Error(`Instagram video processing: ${st}`);
    await http.sleep(15000);
  }
  return (await call(`${GRAPH_IG}/${me}/media_publish`, { form: { creation_id: container, access_token: env.IG_ACCESS_TOKEN } })).data.id;
}

async function toFacebook(p, env, urls) {
  const auth = { access_token: env.FB_PAGE_TOKEN };
  const text = caption(p, urls.story);
  if (urls.video) return (await call(`${GRAPH_FB}/${env.FB_PAGE_ID}/videos`, { form: { ...auth, file_url: urls.video, title: p.title, description: text } })).data.id;
  if (urls.image) return (await call(`${GRAPH_FB}/${env.FB_PAGE_ID}/photos`, { form: { ...auth, url: urls.image, message: text } })).data.id;
  return (await call(`${GRAPH_FB}/${env.FB_PAGE_ID}/feed`, { form: { ...auth, message: text, link: urls.story } })).data.id;
}

async function toYouTube(p, env, urls) {
  if (!p.videoFile) return "skipped: no video";
  const token = (await call("https://oauth2.googleapis.com/token", { form: {
    grant_type: "refresh_token", client_id: env.YT_CLIENT_ID, client_secret: env.YT_CLIENT_SECRET, refresh_token: env.YT_REFRESH_TOKEN } })).data.access_token;
  const file = fs.readFileSync(path.join(ROOT, p.videoFile));
  const start = await call("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(file.length) },
    json: { snippet: { title: p.title.slice(0, 100), description: caption(p, urls.story), categoryId: "26", tags: (TAGS[p.category] || "").replace(/#/g, "").split(" ") },
            status: { privacyStatus: "public", selfDeclaredMadeForKids: false } } });
  const up = await call(start.headers.get("location"), { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "video/mp4" }, body: file });
  return up.data.id;
}

const PLATFORMS = {
  instagram: { ready: e => e.IG_ACCESS_TOKEN, send: toInstagram },
  facebook: { ready: e => e.FB_PAGE_ID && e.FB_PAGE_TOKEN, send: toFacebook },
  youtube: { ready: e => e.YT_CLIENT_ID && e.YT_CLIENT_SECRET && e.YT_REFRESH_TOKEN, send: toYouTube },
};

export async function publish(site, env, posts = loadPosts()) {
  const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : {};
  const save = () => fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
  const mine = posts.filter(p => !p.instagram && !p.link && p.share !== false && /^[\w-]+$/.test(p.id));
  let failures = 0;
  for (const p of mine.sort((a, b) => a.date.localeCompare(b.date))) {
    const todo = Object.entries(PLATFORMS).filter(([name, pf]) => pf.ready(env) && !(ledger[p.id] || {})[name]);
    if (!todo.length) continue;
    const urls = { story: `${site}/stories/${p.id}.html`, image: p.image && `${site}/${p.image}`, video: p.videoFile && `${site}/${p.videoFile}` };
    await waitLive(urls.video || urls.image || urls.story);
    for (const [name, pf] of todo) {
      try {
        const id = await pf.send(p, env, urls);
        (ledger[p.id] ||= {})[name] = id;
        console.log(`${p.id} -> ${name}: ${id}`);
      } catch (err) {
        failures++;
        console.error(`${p.id} -> ${name} failed (will retry next run): ${err.message}`);
      }
      save();  // record each success straight away so nothing is posted twice
    }
  }
  return failures;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, "tools", "publish_social.mjs")) {
  const env = process.env;
  const site = siteUrl();
  if (!Object.values(PLATFORMS).some(pf => pf.ready(env))) { console.log("No social accounts set up for publishing; skipped."); process.exit(0); }
  const failures = await publish(site, env);
  process.exit(failures ? 1 : 0);  // a red run in Actions shows something needs attention
}
