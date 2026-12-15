// Builds one real page per story (stories/<id>.html), plus sitemap.xml and robots.txt.
// WhatsApp, Facebook and Google read these pages' titles, summaries and photos; they don't run the
// site's JavaScript, so the #/post/... addresses alone all look like the home page to them.
// Each story page is a copy of index.html with that story's details in <head>; the page script then
// opens straight on the story. Run by the GitHub workflow after every change:
//   SITE_URL=https://name.github.io/arogyaveda node tools/build_pages.mjs
// (or REPO=owner/name, which the workflow passes, to work the address out).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const [owner, name] = (process.env.REPO || "").split("/");
  if (!owner || !name) throw new Error("Set SITE_URL, or REPO=owner/name");
  return name.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${name}` : `https://${owner}.github.io/${name}`;
}

// Drafts and posts scheduled for later aren't public yet: pages, sharing and emails only ever see live posts.
export const live = (p, now = new Date()) => !p.draft && (!p.publishAt || new Date(p.publishAt) <= now);
export function loadPosts() {
  const ig = fs.existsSync(path.join(ROOT, "instagram-posts.js")) ? read("instagram-posts.js") : "const IG_POSTS = [];";
  return vm.runInNewContext(`${read("posts.js")}\n${ig}\n;[...POSTS, ...IG_POSTS]`, {}).filter(p => live(p));
}

const attr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const json = o => JSON.stringify(o).replace(/</g, "\\u003c");  // safe inside <script>

function headTags({ title, description, url, image, type, imageAlt = "", extra = "" }) {
  return `<!-- og:start -->
  <link rel="canonical" href="${attr(url)}">
  <meta property="og:site_name" content="Arogyaveda">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${attr(title)}">
  <meta property="og:description" content="${attr(description)}">
  <meta property="og:url" content="${attr(url)}">
  <meta property="og:image" content="${attr(image)}">${imageAlt ? `\n  <meta property="og:image:alt" content="${attr(imageAlt)}">` : ""}
  <meta name="twitter:card" content="summary_large_image">${extra}
  <!-- og:end -->`;
}
const fillHead = (html, tags) => html.replace(/<!-- og:start -->[\s\S]*?<!-- og:end -->/, tags);

export function build(site) {
  const index = read("index.html");
  if (!index.includes("<!-- og:start -->")) throw new Error("index.html is missing the <!-- og:start --><!-- og:end --> marker");
  const posts = loadPosts();
  const NAME = vm.runInNewContext(read("settings.js") + ";SETTINGS", {}).name || "Ghayathri Ganapathy";
  const AUTHOR = { "@type": "Person", name: NAME };

  // home page
  const home = fillHead(index, headTags({
    title: "Arogyaveda · Clinical Nutrition, Gut Health & Mind",
    description: "Evidence-based clinical nutrition, gut health, recipes and mental wellbeing by " + NAME + ".",
    url: site + "/", image: site + "/images/logo.png", type: "website" }));
  if (home !== index) fs.writeFileSync(path.join(ROOT, "index.html"), home);

  // story pages
  const dir = path.join(ROOT, "stories");
  fs.mkdirSync(dir, { recursive: true });
  const keep = new Set(), urls = [], LANGS = ["ta", "hi", "te"];
  for (const p of posts) {
    if (!/^[\w-]+$/.test(p.id)) { console.warn(`skipped story with unusual id: ${p.id}`); continue; }
    const url = `${site}/stories/${p.id}.html`;
    const image = site + "/" + (p.image || "images/logo.png"), description = p.seo || p.summary;
    const ld = { "@context": "https://schema.org", "@type": p.category === "Recipes" ? "Recipe" : "BlogPosting",
      headline: p.title, name: p.title, description, image, author: AUTHOR, datePublished: p.posted || p.date,
      mainEntityOfPage: url, publisher: { "@type": "Organization", name: "Arogyaveda", logo: { "@type": "ImageObject", url: site + "/images/logo.png" } } };
    if (p.ingredients) {
      ld.recipeIngredient = p.ingredients; ld.recipeInstructions = (p.steps || []).map(text => ({ "@type": "HowToStep", text }));
      if (p.servings) ld.recipeYield = `${p.servings} servings`;
      if (p.prepMins) ld.prepTime = `PT${+p.prepMins}M`;
      if (p.cookMins) ld.cookTime = `PT${+p.cookMins}M`;
      if (p.prepMins || p.cookMins) ld.totalTime = `PT${(+p.prepMins || 0) + (+p.cookMins || 0)}M`;
    }
    if (p.reviewedBy?.name) { ld.reviewedBy = { "@type": "Person", name: p.reviewedBy.name, ...(p.reviewedBy.credential ? { jobTitle: p.reviewedBy.credential } : {}) }; if (p.reviewedOn) ld.lastReviewed = p.reviewedOn; }
    if (p.updatedOn) ld.dateModified = p.updatedOn;
    if (p.sources?.length) ld.citation = p.sources.map(s => s.url ? { "@type": "CreativeWork", name: s.text, url: s.url } : s.text);
    // One page per language (English plus any Tamil, Hindi, Telugu version), linked to each other for Google.
    const langs = ["en", ...LANGS.filter(l => p[l]?.title && p[l]?.body)], href = l => `${site}/stories/${p.id}${l === "en" ? "" : "." + l}.html`;
    const alts = langs.length > 1 ? langs.map(l => `\n  <link rel="alternate" hreflang="${l}" href="${attr(href(l))}">`).join("") : "";
    for (const l of langs) {
      const t = l === "en" ? p : p[l], d = l === "en" ? description : t.summary || description;
      const page = fillHead(home, headTags({ title: t.title, description: d, url: href(l), image, imageAlt: p.imageAlt, type: "article",
          extra: alts + `\n  <script type="application/ld+json">${json({ ...ld, headline: t.title, name: t.title, description: d, mainEntityOfPage: href(l), inLanguage: l })}</script>` }))
        .replace("<head>", '<head>\n  <base href="../">')
        .replace('<html lang="en">', `<html lang="${l}">`)
        .replace(/<title>[^<]*<\/title>/, `<title>${attr(t.title)} · Arogyaveda</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(d)}`)
        .replace("<body>", `<body data-post="${p.id}"${l === "en" ? "" : ` data-lang="${l}"`}>`);
      const file = `${p.id}${l === "en" ? "" : "." + l}.html`;
      fs.writeFileSync(path.join(dir, file), page);
      keep.add(file);
      if (l !== "en") urls.push([href(l), p.updatedOn || p.date]);
    }
  }
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".html") && !keep.has(f)) fs.unlinkSync(path.join(dir, f));  // deleted stories

  urls.unshift([site + "/", new Date().toISOString().slice(0, 10)], ...posts.filter(p => keep.has(`${p.id}.html`)).map(p => [`${site}/stories/${p.id}.html`, p.updatedOn || p.date]));
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `  <url><loc>${attr(u)}</loc><lastmod>${d}</lastmod></url>`).join("\n")}
</urlset>
`);
  fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: ${site}/sitemap.xml\n`);
  return keep.size;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, "tools", "build_pages.mjs")) {
  const site = siteUrl();
  console.log(`Built ${build(site)} story pages for ${site}`);
}
