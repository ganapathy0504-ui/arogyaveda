// Site features beyond the stories: series, tags, Tamil versions, tools, Ask, booking, "This helped me",
// story views and unsubscribe. Loaded before the page script; its helpers (esc, posts, S, grid, card, head…)
// are shared globals that exist by the time any of these functions run.

const slugify = t => String(t).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");

// ---------- her Supabase database (same project as the newsletter) ----------
function dbConf() {
  const N = (typeof S !== "undefined" && S.newsletter) || {};
  return N.supabaseUrl && N.supabaseAnonKey ? { url: N.supabaseUrl.replace(/\/+$/, ""), key: N.supabaseAnonKey } : null;
}
async function db(path, body) {
  const d = dbConf(); if (!d) throw new Error("not set up");
  const r = await fetch(d.url + path, { method: "POST",
    headers: { apikey: d.key, Authorization: "Bearer " + d.key, "Content-Type": "application/json", ...(path.includes("/rpc/") ? {} : { Prefer: "return=minimal" }) },
    body: JSON.stringify(body) });
  if (!r.ok) throw new Error("db " + r.status);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

// ---------- series and tags ----------
const seriesList = () => (S.series || []).filter(s => s.name);
const inSeries = name => posts.filter(p => p.series === name).sort((a, b) => (a.part || 99) - (b.part || 99) || a.date.localeCompare(b.date));
function seriesBox(p) {
  if (!p.series) return "";
  const list = inSeries(p.series), at = list.findIndex(x => x.id === p.id);
  if (at < 0) return "";  // a draft in preview isn't in the list yet
  return `<aside class="series-box"><span class="kicker">Series · Part ${at + 1} of ${list.length}</span>
    <h2><a href="#/series/${slugify(p.series)}">${esc(p.series)}</a></h2>
    <ol>${list.map(x => `<li class="${x.id === p.id ? "on" : ""}">${x.id === p.id ? esc(x.title) : `<a href="#/post/${x.id}">${esc(x.title)}</a>`}</li>`).join("")}</ol>
    ${list[at + 1] ? `<a class="more" href="#/post/${list[at + 1].id}">Next: ${esc(list[at + 1].title)}</a>` : ""}</aside>`;
}
const tagChips = p => (p.tags || []).length ? `<div class="tags">${p.tags.map(t => `<a href="#/tag/${slugify(t)}">#${esc(t)}</a>`).join("")}</div>` : "";
const careNote = p => p.category === "Mind" ? `<p class="care">If you're going through a hard time, you don't have to carry it alone. In India, Tele-MANAS is free and open 24×7: call <a href="tel:14416">14416</a>. In an emergency, call <a href="tel:112">112</a>.</p>` : "";

// ---------- story extras: Tamil / Hindi / Telugu versions, helped button, view count ----------
const LANGS = { en: ["English", "en-IN"], ta: ["தமிழ்", "ta-IN"], hi: ["हिन्दी", "hi-IN"], te: ["తెలుగు", "te-IN"] };
const langsOf = p => ["en", ...["ta", "hi", "te"].filter(l => p[l] && p[l].body)];
const langInner = x => `${x.title ? `<h2>${esc(x.title)}</h2>` : ""}${x.summary ? `<p class="lead">${esc(x.summary)}</p>` : ""}${paras(x.body)}`;
const storyText = p => `<div class="lang-block lang-en" data-l="en">${paras(p.body)}</div>` +
  langsOf(p).slice(1).map(l => `<div class="lang-block" data-l="${l}" lang="${l}" hidden>${langInner(p[l])}</div>`).join("") + membersBox(p);
const langSwitch = p => langsOf(p).length > 1 ? `<div class="lang-switch" role="group" aria-label="Language">${langsOf(p).map(l => `<button type="button" data-lang="${l}" lang="${l}" aria-pressed="false">${LANGS[l][0]}</button>`).join("")}</div>` : "";
const savedLang = p => langsOf(p).includes(localStorage.getItem("av-lang")) ? localStorage.getItem("av-lang") : "en";
const helpedBtn = p => dbConf() ? `<button type="button" class="helped" data-helped="${esc(p.id)}"><svg class="icon"><use href="#i-heart"/></svg><span>This helped me</span><b></b></button>` : "";
function storyAfter(p, preview) {
  const art = page.querySelector(".post");
  const setLang = l => {
    art.querySelectorAll(".lang-block").forEach(d => d.hidden = d.dataset.l !== l);
    art.querySelectorAll(".lead:not(.lang-block .lead)").forEach(x => x.hidden = l !== "en");
    pressOn(art, "data-lang", l); localStorage.setItem("av-lang", l);
    const sel = art.querySelector(".listen select"); if (sel && sel.value !== LANGS[l][1]) { sel.value = LANGS[l][1]; sel.dispatchEvent(new Event("change")); }
  };
  // stories/<id>.<lang>.html pages set <body data-lang>: open in that language, as if the reader chose it
  const B = document.body.dataset;
  if (art.querySelector(".lang-switch")) setLang(B.post === p.id && langsOf(p).includes(B.lang) ? B.lang : savedLang(p));
  art.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => setLang(b.dataset.lang));
  listenInit(art, p); saveInit(art); pollInit(art, p, preview); commentsInit(p, preview); membersInit(art, p, preview);
  if (preview) return art.querySelectorAll("[data-helped]").forEach(b => b.disabled = true);  // preview: nothing is counted
  if (!dbConf()) return;
  track(p.id);
  const seen = "av-view-" + p.id;
  if (!sessionStorage.getItem(seen)) { sessionStorage.setItem(seen, 1); db("/rest/v1/rpc/bump", { p: p.id, k: "view" }).catch(() => {}); }
  const b = art.querySelector("[data-helped]"); if (!b) return;
  const done = "av-helped-" + p.id, show = n => b.querySelector("b").textContent = n > 0 ? n : "";
  if (localStorage.getItem(done)) { b.classList.add("on"); b.disabled = true; }
  db("/rest/v1/rpc/helped_count", { p: p.id }).then(show, () => {});
  b.onclick = async () => {
    b.disabled = true; b.classList.add("on"); localStorage.setItem(done, 1);
    show((+b.querySelector("b").textContent || 0) + 1);
    db("/rest/v1/rpc/bump", { p: p.id, k: "helped" }).catch(() => {});
  };
}

// ---------- only live posts are shown (not drafts, not ones scheduled for later) ----------
const live = p => !p.draft && (!p.publishAt || new Date(p.publishAt) <= new Date());
async function dbGet(path) {
  const d = dbConf(); if (!d) throw new Error("not set up");
  const r = await fetch(d.url + path, { headers: { apikey: d.key, Authorization: "Bearer " + d.key } });
  if (!r.ok) throw new Error("db " + r.status);
  return r.json();
}
const dateOf = iso => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });

// ---------- traffic: where readers came from, counted once per page view ----------
// utm_source wins, else the referring site; our own pages and no referrer count as "direct".
const trackSrc = (() => {
  const u = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
  let h = ""; try { h = new URL(document.referrer).hostname.toLowerCase(); } catch {}
  if (!u && (!h || h === location.hostname)) return "direct";
  const s = u || h;  // mail.google.com is email, so email is checked before google
  return ([["email", /mail|newsletter/], ["instagram", /instagram|^ig$/], ["whatsapp", /whatsapp|wa\.me|^wa$/], ["facebook", /facebook|^fb$|fb\.(com|me)/],
    ["youtube", /youtube|youtu\.be|^yt$/], ["google", /google/]].find(([, r]) => r.test(s)) || ["other"])[0];
})();
const track = id => dbConf() && db("/rest/v1/rpc/track", { p: id, src: trackSrc }).catch(() => {});

// ---------- Listen: the browser reads the story aloud (English, or Tamil when there's a Tamil version) ----------
const listenBtn = p => "speechSynthesis" in window ? `<div class="listen" role="group" aria-label="Listen to this story">
    <button type="button" class="listen-play"><svg class="icon" aria-hidden="true"><use href="#i-sound"/></svg><span>Listen</span></button>
    <button type="button" class="listen-stop" hidden>Stop</button>
    ${langsOf(p).length > 1 ? `<select aria-label="Reading language">${langsOf(p).map(l => `<option value="${LANGS[l][1]}" lang="${l}">${LANGS[l][0]}</option>`).join("")}</select>` : ""}
    <span class="listen-msg" role="status"></span></div>` : "";
let listenRun = 0;
function listenInit(art, p) {
  const box = art.querySelector(".listen"); if (!box) return;
  const synth = speechSynthesis, play = box.querySelector(".listen-play"), stop = box.querySelector(".listen-stop"), sel = box.querySelector("select"), msg = box.querySelector(".listen-msg");
  let state = "idle";
  const set = s => { state = s; play.querySelector("span").textContent = s === "playing" ? "Pause" : s === "paused" ? "Resume" : "Listen"; stop.hidden = s === "idle"; };
  const halt = () => { listenRun++; synth.cancel(); set("idle"); };
  if (sel) sel.value = LANGS[savedLang(p)][1];
  play.onclick = () => {
    if (state === "playing") { synth.pause(); return set("paused"); }
    if (state === "paused") { synth.resume(); return set("playing"); }
    const lang = sel ? sel.value : "en-IN", code = lang.slice(0, 2), run = ++listenRun;
    const voices = synth.getVoices(), voice = voices.find(v => v.lang.replace("_", "-").toLowerCase().startsWith(code === "en" ? "en-in" : code));
    msg.textContent = code !== "en" && voices.length && !voice ? `This device has no ${LANGS[code][0]} voice, so the reading may not sound right.` : "";
    // one sentence per utterance: some browsers stop reading long texts part-way (members' full text replaces the teaser once loaded)
    const parts = (code === "en" ? [p.title, p._full || p.body] : [p[code].title || p.title, (p._fullLang || {})[code] || p[code].body]).join("\n").split(/(?<=[.!?।])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    synth.cancel();
    parts.forEach((s, i) => { const u = new SpeechSynthesisUtterance(s); u.lang = lang; if (voice) u.voice = voice;
      if (i === parts.length - 1) u.onend = () => run === listenRun && set("idle"); synth.speak(u); });
    set("playing");
  };
  stop.onclick = () => { halt(); play.focus(); };
  if (sel) sel.onchange = halt;
}

// ---------- recipe card, saved recipes ----------
const SAVED = "av-saved-recipes";
const savedIds = () => { try { return JSON.parse(localStorage.getItem(SAVED)) || []; } catch { return []; } };
function recipeCard(p) {
  if (!(p.ingredients || []).length) return "";
  const meta = [["Serves", p.servings, ""], ["Prep", p.prepMins, " min"], ["Cook", p.cookMins, " min"]].filter(m => +m[1] > 0);
  return `<section class="recipe" aria-labelledby="rc-h"><span class="kicker">Recipe</span><h2 id="rc-h">${esc(p.title)}</h2>
    ${meta.length ? `<ul class="recipe-meta">${meta.map(([k, v, u]) => `<li>${k} <b>${+v}${u}</b></li>`).join("")}</ul>` : ""}
    <h3>Ingredients</h3><ul>${p.ingredients.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
    ${(p.steps || []).length ? `<h3>Method</h3><ol>${p.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
    ${nutritionBox(p.nutrition)}
    <div class="recipe-actions"><button type="button" class="btn-pill light" data-print><svg class="icon" aria-hidden="true"><use href="#i-print"/></svg>Print</button>
      <button type="button" class="btn-pill light" data-save="${esc(p.id)}" aria-pressed="false"><svg class="icon" aria-hidden="true"><use href="#i-heart"/></svg><span>Save recipe</span></button></div></section>`;
}
function saveInit(art) {
  const b = art.querySelector("[data-save]"); if (!b) return;
  const id = b.dataset.save, show = on => { b.setAttribute("aria-pressed", on); b.querySelector("span").textContent = on ? "Saved" : "Save recipe"; };
  show(savedIds().includes(id));
  b.onclick = () => { const list = savedIds().filter(x => x !== id), on = b.getAttribute("aria-pressed") !== "true";
    localStorage.setItem(SAVED, JSON.stringify(on ? [id, ...list] : list)); show(on); };
}
function savedStrip() {
  const list = savedIds().map(id => posts.find(p => p.id === id)).filter(Boolean);
  return list.length ? `<section class="saved" aria-labelledby="sv-h"><h2 id="sv-h">Your saved recipes</h2><div class="saved-row">${list.map(p => `<a href="#/post/${esc(p.id)}">${esc(p.title)}</a>`).join("")}</div></section>` : "";
}

// ---------- poll or quiz (one vote per browser) ----------
function pollBox(p) {
  const q = p.poll, opts = ((q || {}).options || []).slice(0, 6);
  if (!q || !q.question || opts.length < 2) return "";
  return `<section class="poll" aria-labelledby="poll-h"><span class="kicker">${q.kind === "quiz" ? "Quick quiz" : "Quick poll"}</span><h2 id="poll-h">${esc(q.question)}</h2>
    <div class="poll-opts">${opts.map((o, i) => `<button type="button" data-opt="${i}" aria-pressed="false"><i class="poll-bar"></i><span class="poll-t">${esc(o.text)}</span><span class="poll-n"></span></button>`).join("")}</div>
    <p class="poll-msg" role="status"></p></section>`;
}
function pollInit(art, p, preview) {
  const box = art.querySelector(".poll"); if (!box) return;
  const quiz = p.poll.kind === "quiz", key = "av-vote-" + p.id, btns = [...box.querySelectorAll("[data-opt]")], msg = box.querySelector(".poll-msg");
  const show = async i => {
    btns.forEach(b => { b.disabled = true; b.classList.toggle("on", +b.dataset.opt === i); b.setAttribute("aria-pressed", +b.dataset.opt === i); });
    if (quiz) return msg.textContent = p.poll.options[i].result || "Thanks for answering!";
    if (preview) return msg.textContent = "Preview: votes aren't counted.";
    try {
      const rows = await db("/rest/v1/rpc/poll_counts", { p: p.id }) || [];
      const n = btns.map((_, j) => +(rows.find(r => +r.option === j) || {}).n || 0), total = n.reduce((a, b) => a + b, 0);
      if (!total) throw 0;
      btns.forEach((b, j) => { const pc = Math.round(n[j] / total * 100); b.querySelector(".poll-n").textContent = pc + "%"; b.style.setProperty("--pc", pc + "%"); });
      box.classList.add("counted");
      msg.textContent = `Thanks for voting! ${total} ${total === 1 ? "vote" : "votes"} so far.`;
    } catch { msg.textContent = "Thanks for voting!"; }
  };
  const had = localStorage.getItem(key);
  if (!preview && had !== null && btns[+had]) return show(+had);
  btns.forEach(b => b.onclick = async () => {
    const i = +b.dataset.opt; btns.forEach(x => x.disabled = true);
    if (!preview) { localStorage.setItem(key, i); await db("/rest/v1/rpc/vote", { p: p.id, o: i }).catch(() => {}); }
    show(i);
  });
}

// ---------- sources ----------
function sourcesBox(p) {
  const list = (p.sources || []).filter(s => s && s.text);
  return list.length ? `<section class="sources" aria-labelledby="src-h"><h2 id="src-h">Sources</h2><ol>${list.map(s =>
    `<li>${/^https?:\/\//i.test(s.url || "") ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.text)}</a>` : esc(s.text)}</li>`).join("")}</ol></section>` : "";
}

// ---------- comments: visitors post, she approves in the console; only approved ones are readable ----------
const commentsBox = p => dbConf() ? `<section class="comments wrap narrow" aria-labelledby="cm-h"><div class="section-head"><h2 id="cm-h">Comments</h2></div>
    <div class="cm-list" aria-live="polite"></div>
    <form class="ask cm-form"><h3>Leave a comment</h3>
      <label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
      <label>Your comment<textarea name="body" required minlength="3" maxlength="2000" rows="5"></textarea></label>
      <p class="tool-note">Comments appear once I've read them. Please don't share private medical details.</p>
      <div><button class="btn-pill" type="submit">Post comment</button></div><p class="news-msg" role="status"></p></form></section>` : "";
async function commentsInit(p, preview) {
  const box = page.querySelector(".comments"); if (!box) return;
  const list = box.querySelector(".cm-list"), f = box.querySelector(".cm-form"), msg = f.querySelector(".news-msg"), btn = f.querySelector("button");
  if (preview) { [...f.elements].forEach(e => e.disabled = true); return msg.textContent = "Comments are turned off in preview."; }
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)), name = d.name.trim(), body = d.body.trim();
    if (!name || body.length < 3 || body.length > 2000) return msg.textContent = "Please add your name and a comment of 3 to 2000 characters.";
    btn.disabled = true; msg.textContent = "Sending…";
    try { await db("/rest/v1/comments", { post: p.id, name: name.slice(0, 80), body }); f.reset(); msg.textContent = "Thanks! Your comment will appear once it's approved."; }
    catch { msg.textContent = "Sorry, that didn't send. Please try again later."; }
    btn.disabled = false;
  };
  const who = (S.name || "Ghayathri").split(" ")[0];
  try {
    const rows = await dbGet(`/rest/v1/comments?post=eq.${encodeURIComponent(p.id)}&select=id,name,body,reply,created_at&order=created_at`);
    list.innerHTML = rows.length ? `<ol class="cm-items">${rows.map(c => `<li class="cm"><p class="cm-by"><b>${esc(c.name)}</b> · <time datetime="${esc(c.created_at)}">${dateOf(c.created_at)}</time></p>${paras(c.body)}
      ${c.reply ? `<div class="cm-reply"><p class="cm-by"><b>${esc(who)} replied</b></p>${paras(c.reply)}</div>` : ""}</li>`).join("")}</ol>`
      : `<p class="muted-line">No comments yet. Be the first to share your thoughts.</p>`;
  } catch { list.innerHTML = ""; }
}

// ---------- preview of an unpublished post, written by the console ----------
function previewPost() {
  try { const p = JSON.parse(localStorage.getItem("av-preview")); return p && p.title ? { id: "preview", category: "Nutrition", summary: "", body: "", ...p, date: p.date || new Date().toISOString().slice(0, 10) } : null; }
  catch { return null; }
}
addEventListener("storage", e => { if (e.key === "av-preview" && /^#\/preview/.test(location.hash)) route(); });  // the console updated the draft

// ---------- home additions ----------
const PILLARS = [["nutrition", "Nutrition", "Everyday clinical nutrition for Indian kitchens."], ["gut-health", "Gut Health", "Digestion, the microbiome and the gut–brain link."],
  ["mind", "Mind", "Stress, emotions and healing, gently explained."], ["recipes", "Recipes", "Traditional food, made nourishing and simple."]];
function homeExtras() {
  const ser = seriesList().filter(s => inSeries(s.name).length);
  return `${seasonStrip()}<section class="pillars"><p class="promise">${esc(S.promise || "Food for the body, care for the mind.")}</p><div class="pillar-row">
      ${PILLARS.map(([slug, name, line]) => `<a class="pillar" href="#/${slug}" style="--tint:${LOOK[name][0]}"><svg class="icon"><use href="#i-${LOOK[name][1]}"/></svg><b>${name}</b><span>${line}</span></a>`).join("")}
    </div></section>
    ${ser.length ? `<section><div class="section-head"><h2>Series</h2></div><div class="series-row">${ser.map(s => `<a class="series-card" href="#/series/${slugify(s.name)}"><span class="kicker">${inSeries(s.name).length} parts</span><h3>${esc(s.name)}</h3><p>${esc(s.intro || "")}</p></a>`).join("")}</div></section>` : ""}
    <section class="tools-teaser"><div><span class="kicker">Free tools</span><h2>Check in with your plate and your mind</h2><p>Build a balanced Indian plate, work out your water and protein needs, or start a gentle 7-day reset.</p></div><a class="btn-pill" href="#/tools">Explore the tools</a></section>`;
}

// ---------- tools ----------
const num = (el, id) => parseFloat(el.querySelector("#" + id).value);
const caution = `<p class="tool-note">General guidance for healthy adults, not medical advice. If you're pregnant, breastfeeding, under 18, or have kidney, heart, liver or other conditions, please ask your doctor or dietitian.</p>`;

const FOODS = {   // approximate protein per everyday serving
  "Dal, 1 katori cooked": 7, "Chana or rajma, 1 katori cooked": 10, "Curd, 1 cup": 7, "Milk, 1 glass": 6, "Paneer, 50 g": 9,
  "Egg, 1": 6, "Chicken, 100 g cooked": 25, "Fish, 100 g cooked": 22, "Soya chunks, 25 g dry": 13, "Peanuts, a handful (30 g)": 7,
  "Idli, 2": 4, "Roti, 1": 3, "Rice, 1 cup cooked": 4 };
// Plate groups: name, colour, rough share of the plate (ICMR-NIN "My Plate for the Day"), foods.
// Each food: name, approx protein g, approx fibre g per medium serving, kind
// (p plant · r plant but usually avoided in Jain food: roots, onion, sprouts · d dairy · e egg · m fish/meat).
const PLATE = {
  veg: ["Vegetables & greens", "#6f9b5a", 35, [["Palak / keerai, 1 katori", 3, 3, "p"], ["Bhindi sabzi, 1 katori", 2, 3, "p"], ["Beans or cabbage poriyal", 2, 3, "p"],
    ["Mixed veg sabzi", 2, 3, "p"], ["Lauki / gourd curry", 1, 2, "p"], ["Cauliflower or broccoli", 2, 2.5, "p"], ["Cucumber-tomato salad", 1, 1.5, "p"], ["Carrot-beetroot salad", 1, 2.5, "r"]]],
  fruit: ["Fruit", "#a9c46c", 15, [["Guava, 1", 1, 5, "p"], ["Apple, 1", 0.5, 4, "p"], ["Orange or mosambi, 1", 1, 3, "p"], ["Papaya, 1 cup", 1, 2.5, "p"], ["Banana, 1", 1, 2.5, "p"], ["Seasonal fruit bowl", 1, 3, "p"]]],
  grain: ["Cereals & millets", "#d2a65a", 25, [["Ragi mudde or roti", 2, 3, "p"], ["Jowar roti, 1", 3, 3, "p"], ["Bajra roti, 1", 3, 3, "p"], ["Foxtail / little millet, 1 cup", 4, 3, "p"],
    ["Brown or red rice, 1 cup", 5, 3.5, "p"], ["Whole-wheat chapati, 1", 3, 2, "p"], ["Oats or dalia, 1 bowl", 5, 4, "p"], ["Idli, 2", 4, 1.5, "p"], ["Dosa, 1", 3, 1, "p"],
    ["Poha, 1 cup", 3, 1.5, "r"], ["Upma, 1 cup", 4, 1.5, "r"], ["White rice, 1 cup", 4, 0.6, "p"]]],
  pulse: ["Dals & legumes", "#b8734f", 15, [["Dal (toor / moong), 1 katori", 7, 4, "p"], ["Rajma, 1 katori", 8, 6, "p"], ["Chana / chole, 1 katori", 8, 6, "p"], ["Sambar, 1 katori", 4, 3, "p"],
    ["Sundal, 1 small bowl", 6, 5, "p"], ["Moong sprouts, 1 cup", 4, 2, "r"], ["Besan or moong chilla, 2", 8, 3, "p"], ["Soya chunks, 25 g dry", 13, 3, "p"]]],
  dairy: ["Dairy, eggs, fish & meat", "#8fa7b8", 7, [["Curd, 1 cup", 7, 0, "d"], ["Buttermilk, 1 glass", 3, 0, "d"], ["Milk, 1 glass", 6, 0, "d"], ["Paneer, 50 g", 9, 0, "d"],
    ["Tofu, 100 g", 10, 1, "p"], ["Egg, 1", 6, 0, "e"], ["Fish, 100 g cooked", 22, 0, "m"], ["Chicken, 100 g cooked", 25, 0, "m"]]],
  fat: ["Fats, nuts & seeds", "#c9a27e", 3, [["Handful of nuts (30 g)", 6, 3, "p"], ["Seeds (flax, sesame), 1 tbsp", 2, 2.5, "p"], ["Coconut or peanut chutney, 2 tbsp", 2, 1.5, "p"], ["Ghee or oil, 1 tsp", 0, 0, "p"]]] };
const PLATE_FOOD = Object.fromEntries(Object.entries(PLATE).flatMap(([g, x]) => x[3].map(([f, p, fi, k]) => [f, { g, p, fi, k }])));
const DIETS = { veg: ["Vegetarian", "prd", "dal, rajma, chana, paneer or curd"], egg: ["Eggetarian", "prde", "dal, chana, egg, paneer or curd"],
  non: ["Non-vegetarian", "prdem", "dal, egg, fish or chicken"], vegan: ["Vegan", "pr", "dal, rajma, chana, tofu, soya or sprouts"], jain: ["Jain", "pd", "dal, chana, paneer or curd"] };
const PORTION = { s: [0.75, "small"], m: [1, "medium"], l: [1.5, "large"] };
const pressOn = (el, attr, v) => el.querySelectorAll(`[${attr}]`).forEach(b => { const on = b.getAttribute(attr) === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
const foodButtons = (attr, extra = () => "") => Object.entries(PLATE).map(([g, [name, col, , foods]]) =>
  `<h3 style="--c:${col}">${name}</h3><div class="food-row">${foods.map(([f]) => `<button type="button" ${attr}="${esc(f)}">${esc(f)}${extra(f)}</button>`).join("")}</div>`).join("");

const TOOLS = {
  plate: { name: "Indian plate builder", icon: "recipe", group: "Food & nutrition", blurb: "Build a breakfast, lunch, dinner or snack plate and see how balanced it is.",
    html: () => `<p>Choose the meal and how you eat, then tap what's on your plate, one tap per serving. The ring compares it with India's ICMR-NIN "My Plate for the Day": about half vegetables, greens and fruit, a quarter cereals or millets, a quarter dals, legumes and other protein foods, and just a little fat.</p>
      <div class="reset-tabs" role="group" aria-label="Meal">${["breakfast", "lunch", "dinner", "snack"].map(m => `<button type="button" data-meal="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join("")}</div>
      <div class="form-grid"><label>How do you eat?<select id="diet">${Object.entries(DIETS).map(([k, d]) => `<option value="${k}">${d[0]}</option>`).join("")}</select></label>
      <label>Portion for the next tap<select id="size">${Object.entries(PORTION).map(([k, p]) => `<option value="${k}" ${k === "m" ? "selected" : ""}>${p[1][0].toUpperCase() + p[1].slice(1)} (${p[0]} serving)</option>`).join("")}</select></label></div>
      <div class="plate-tool"><div class="plate-wrap"><div class="plate" id="plate" role="img"></div><div class="plate-legend" id="legend"></div></div>
      <div>${foodButtons("data-food")}
      <div class="tool-actions"><button type="button" class="btn-pill light" id="undo">Undo last</button><button type="button" class="btn-pill light" id="clear">Clear plate</button></div></div></div>
      <div class="result" id="advice" aria-live="polite"></div>
      <p class="tool-note">Protein and fibre are rough estimates for typical home portions. A guide to balance, not a diet plan: for a plan made for you, see a registered dietitian.</p>`,
    init(el) {
      const items = [], $ = s => el.querySelector(s); let meal = "lunch";
      const draw = () => {
        const n = Object.fromEntries(Object.keys(PLATE).map(g => [g, 0])); let prot = 0, fib = 0;
        items.forEach(({ f, s }) => { const d = PLATE_FOOD[f], x = PORTION[s][0]; n[d.g] += x; prot += d.p * x; fib += d.fi * x; });
        const total = Object.values(n).reduce((a, b) => a + b, 0), sh = v => total ? v / total * 100 : 0;
        let at = 0; const stops = [];
        for (const g in n) { const share = sh(n[g]); if (share) stops.push(`${PLATE[g][1]} ${at}% ${at + share}%`); at += share; }
        $("#plate").style.background = total ? `conic-gradient(${stops.join(",")})` : "";
        const legend = Object.entries(PLATE).map(([g, [name, col, aim]]) => [col, name, Math.round(sh(n[g])), aim]);
        $("#plate").setAttribute("aria-label", total ? "Your plate: " + legend.map(([, name, p]) => `${name} ${p}%`).join(", ") : "Empty plate");
        $("#legend").innerHTML = legend.map(([col, name, p, aim]) => `<span><i style="background:${col}"></i>${name}: <b>${p}%</b> <small>(aim ~${aim}%)</small></span>`).join("");
        if (!total) return $("#advice").innerHTML = `<p>Your ${meal} plate is empty. Tap a food to start.</p>`;
        const main = meal !== "snack", diet = $("#diet").value, tips = [];
        if (sh(n.veg + n.fruit) < 40) tips.push("Fill about half the plate with vegetables, greens and fruit: add a sabzi, a salad or a fruit.");
        if (sh(n.grain) > 35) tips.push("Cereals are more than a quarter of the plate. Try a smaller rice or roti portion and more vegetables.");
        if (main && !n.grain) tips.push("A little cereal or millet (a roti, a small cup of rice or some ragi) gives steady energy.");
        if (sh(n.pulse + n.dairy) < 15) tips.push(`Add a protein-rich food: ${DIETS[diet][2]}.`);
        if (sh(n.fat) > 10) tips.push("Go easy on oil, ghee and chutneys: a little fat is enough.");
        if (!tips.length) tips.push("Lovely balance! This plate is close to the suggested proportions.");
        if (items.some(i => i.f.startsWith("White rice"))) tips.push(`Some days, try brown rice or a millet instead of white rice: see the <a href="#/tools/millet">millet swap guide</a>.`);
        if (fib < (main ? 8 : 3)) tips.push("For more fibre, pick whole grains, millets, dals and whole fruit like guava or apple.");
        if (!main && total > 3) tips.push("That's a big snack! If you're often this hungry between meals, add more protein to your main meals.");
        if (diet === "vegan") tips.push("Eating vegan? Include calcium-rich ragi, sesame and tofu, and ask your doctor about vitamin B12.");
        $("#advice").innerHTML = `<p><b>Your ${meal}:</b> ${items.map(({ f, s }) => esc(f) + (s === "m" ? "" : ` (${PORTION[s][1]})`)).join(" + ")}</p>
          <p>About <b>${Math.round(prot)} g protein</b> and <b>${Math.round(fib)} g fibre</b>. For a ${main ? "main meal, around 15–20 g protein and 8 g or more of fibre" : "snack, around 5–10 g protein and a few grams of fibre"} is a comfortable aim (the day's fibre goal is 25–30 g).</p>
          <ul>${tips.map(t => `<li>${t}</li>`).join("")}</ul>`;
      };
      const setDiet = () => {
        const ok = DIETS[$("#diet").value][1];
        el.querySelectorAll("[data-food]").forEach(b => b.hidden = !ok.includes(PLATE_FOOD[b.dataset.food].k));
        for (let i = items.length; i--;) if (!ok.includes(PLATE_FOOD[items[i].f].k)) items.splice(i, 1);
        draw();
      };
      el.querySelectorAll("[data-meal]").forEach(b => b.onclick = () => { meal = b.dataset.meal; pressOn(el, "data-meal", meal); draw(); });
      el.querySelectorAll("[data-food]").forEach(b => b.onclick = () => { items.push({ f: b.dataset.food, s: $("#size").value }); draw(); });
      $("#diet").onchange = setDiet;
      $("#undo").onclick = () => { items.pop(); draw(); };
      $("#clear").onclick = () => { items.length = 0; draw(); };
      pressOn(el, "data-meal", meal); setDiet();
    } },

  bmi: { name: "BMI & waist check", icon: "plus", group: "Food & nutrition", blurb: "Body mass index with the cut-offs used for Indians.",
    html: () => `<div class="form-grid"><label>Height (cm)<input id="h" type="number" min="100" max="230" inputmode="decimal"></label>
      <label>Weight (kg)<input id="w" type="number" min="25" max="300" inputmode="decimal"></label>
      <label>Waist (cm, optional)<input id="waist" type="number" min="40" max="200" inputmode="decimal"></label>
      <label>Sex<select id="sex"><option value="f">Woman</option><option value="m">Man</option></select></label></div>
      <div class="result" id="out"><p>Fill in your height and weight.</p></div>
      <p class="tool-note">Uses the Asian cut-offs recommended for Indians (healthy BMI 18.5–22.9), because health risks start at a lower BMI than in Western charts. BMI doesn't see muscle or where fat sits, so waist size is a useful second check. It's a screen, not a diagnosis.</p>`,
    init(el) {
      const go = () => {
        const h = num(el, "h") / 100, w = num(el, "w"), waist = num(el, "waist"), man = el.querySelector("#sex").value === "m";
        if (!(h > 1 && w > 20)) return el.querySelector("#out").innerHTML = "<p>Fill in your height and weight.</p>";
        const bmi = w / (h * h);
        const [label, cls] = bmi < 18.5 ? ["Below the healthy range", "warn"] : bmi < 23 ? ["In the healthy range", "ok"] : bmi < 25 ? ["Above the healthy range (overweight for Asians)", "warn"] : ["In the obese range for Asians", "warn"];
        const limit = man ? 90 : 80;
        el.querySelector("#out").innerHTML = `<div class="big ${cls}">${bmi.toFixed(1)}</div><p><b>${label}.</b> A healthy weight for your height is about ${(18.5 * h * h).toFixed(0)}–${(22.9 * h * h).toFixed(0)} kg.</p>
          ${waist > 0 ? `<p>Waist ${waist} cm: ${waist < limit ? "within" : "above"} the suggested limit for Indian ${man ? "men" : "women"} (under ${limit} cm).${waist >= limit ? " Extra fat around the middle is linked to diabetes and heart risk, even at a normal BMI." : ""}</p>` : ""}`;
      };
      el.querySelectorAll("input,select").forEach(i => i.oninput = go);
    } },

  water: { name: "Daily water needs", icon: "gut", group: "Gut", blurb: "A starting point for how much to drink each day.",
    html: () => `<div class="form-grid"><label>Weight (kg)<input id="w" type="number" min="25" max="300" inputmode="decimal"></label>
      <label>Exercise today (minutes)<input id="ex" type="number" min="0" max="600" value="0" inputmode="numeric"></label>
      <label class="check"><input id="hot" type="checkbox" checked> Hot or humid day</label></div>
      <div class="result" id="out"><p>Fill in your weight.</p></div>${caution}`,
    init(el) {
      const go = () => {
        const w = num(el, "w"), ex = num(el, "ex") || 0, hot = el.querySelector("#hot").checked;
        if (!(w > 20)) return el.querySelector("#out").innerHTML = "<p>Fill in your weight.</p>";
        const ml = Math.round((w * 35 + ex * 10 + (hot ? 500 : 0)) / 50) * 50;
        el.querySelector("#out").innerHTML = `<div class="big ok">${(ml / 1000).toFixed(1)} L</div><p>About <b>${Math.round(ml / 250)} glasses</b> (250 ml) across the day, from all drinks plus watery foods like buttermilk, rasam, fruit and vegetables. Pale-yellow urine is a simple sign you're drinking enough.</p>`;
      };
      el.querySelectorAll("input").forEach(i => i.oninput = go);
    } },

  protein: { name: "Protein needs", icon: "nutrition", group: "Food & nutrition", blurb: "Your daily protein target, with Indian foods to reach it.",
    html: () => `<div class="form-grid"><label>Weight (kg)<input id="w" type="number" min="25" max="300" inputmode="decimal"></label>
      <label>Which fits you?<select id="goal"><option value="0.83">Adult, mostly inactive</option><option value="1.0">Over 60, or active most days</option><option value="1.2">Regular strength training</option></select></label></div>
      <div class="result" id="out"><p>Fill in your weight.</p></div>
      <h3>Build your day</h3><p>Tap what you eat in a day to see how close you get. Numbers are approximate.</p>
      <div class="food-row">${Object.keys(FOODS).map(f => `<button type="button" data-f="${esc(f)}">${esc(f)} <small>~${FOODS[f]} g</small></button>`).join("")}</div>
      <div class="result" id="day"></div><div class="tool-actions"><button type="button" class="btn-pill light" id="clear">Start over</button></div>
      <p class="tool-note">0.83 g per kg is India's recommended daily allowance for healthy adults (ICMR-NIN 2020); older and active people often benefit from a little more.</p>${caution}`,
    init(el) {
      let total = 0; const picked = [];
      const target = () => Math.round(num(el, "w") * parseFloat(el.querySelector("#goal").value));
      const go = () => {
        const t = target();
        el.querySelector("#out").innerHTML = t > 0 ? `<div class="big ok">${t} g</div><p>of protein a day, ideally spread over breakfast, lunch and dinner.</p>` : "<p>Fill in your weight.</p>";
        el.querySelector("#day").innerHTML = picked.length ? `<p>${picked.map(esc).join(" + ")}</p><div class="bar"><i style="width:${t > 0 ? Math.min(100, total / t * 100) : 0}%"></i></div><p><b>~${total} g</b>${t > 0 ? ` of ${t} g${total >= t ? " — target reached!" : ""}` : ""}</p>` : "";
      };
      el.querySelectorAll("input,select").forEach(i => i.oninput = go);
      el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { picked.push(b.dataset.f); total += FOODS[b.dataset.f]; go(); });
      el.querySelector("#clear").onclick = () => { picked.length = 0; total = 0; go(); };
      go();
    } },

  checkin: { name: "Mood & food check-in", icon: "mind", group: "Mind & sleep", blurb: "Five quick questions, gentle ideas for this week.",
    html: () => `<p>Answer honestly; nothing is saved or sent anywhere. This is a reflection, not a diagnosis.</p>
      <form id="ck">${CHECK.map((q, i) => `<fieldset><legend>${q[0]}</legend>${q[1].map((a, j) => `<label><input type="radio" name="q${i}" value="${j}" required> ${a}</label>`).join("")}</fieldset>`).join("")}
      <fieldset><legend>Over the last two weeks, have you often felt down, hopeless, or that things aren't worth it?</legend><label><input type="radio" name="low" value="1" required> Yes</label><label><input type="radio" name="low" value="0"> No</label></fieldset>
      <button class="btn-pill" type="submit">See my ideas</button></form><div class="result" id="out" hidden></div>`,
    init(el) {
      el.querySelector("#ck").onsubmit = e => {
        e.preventDefault();
        const f = new FormData(e.target), ideas = [];
        CHECK.forEach((q, i) => { const a = +f.get("q" + i); if (a > 0) ideas.push(q[2]); });
        const low = f.get("low") === "1";
        const out = el.querySelector("#out"); out.hidden = false;
        out.innerHTML = (low ? `<div class="care big-care"><b>Thank you for being honest.</b> Feeling this way for two weeks or more deserves real support, and it can get better. Please talk to a doctor or someone you trust, or call Tele-MANAS on <a href="tel:14416">14416</a> (free, 24×7, in Indian languages). If you're thinking of harming yourself, call <a href="tel:112">112</a> now.</div>` : "") +
          (ideas.length ? `<h3>Gentle ideas for this week</h3><ul>${ideas.map(i => `<li>${i}</li>`).join("")}</ul>` : `<h3>You're doing well</h3><p>Keep the habits that are working. The 7-day resets are there whenever you want a fresh focus.</p>`) +
          `<p><a class="more" href="#/tools/reset">Try a 7-day reset</a> · <a class="more" href="#/mind">Read about the mind</a></p>`;
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    } },

  reset: { name: "7-day gentle resets", icon: "heart", group: "Mind & sleep", blurb: "Small daily steps for your gut, sleep or sugar habits.",
    html: () => `<p>Pick one reset and do one small step a day. Ticks are saved on this device only.</p>
      <div class="reset-tabs">${Object.entries(RESETS).map(([k, r]) => `<button type="button" data-r="${k}">${r[0]}</button>`).join("")}</div>
      <div id="plan"></div>`,
    init(el) {
      const show = k => {
        const [name, intro, days] = RESETS[k], key = "av-reset-" + k, done = JSON.parse(localStorage.getItem(key) || "[]");
        el.querySelectorAll("[data-r]").forEach(b => b.classList.toggle("on", b.dataset.r === k));
        el.querySelector("#plan").innerHTML = `<h2>${name}</h2><p>${intro}</p><div class="bar"><i style="width:${done.length / 7 * 100}%"></i></div><p class="muted-line">${done.length} of 7 days done</p>
          <ol class="days">${days.map((d, i) => `<li><label><input type="checkbox" data-d="${i}" ${done.includes(i) ? "checked" : ""}> <b>Day ${i + 1}.</b> ${d}</label></li>`).join("")}</ol>
          <div class="tool-actions"><button type="button" class="btn-pill" data-print>Print this plan</button><button type="button" class="btn-pill light" id="restart">Start again</button></div>`;
        el.querySelectorAll("[data-d]").forEach(c => c.onchange = () => {
          const set = new Set(JSON.parse(localStorage.getItem(key) || "[]")); c.checked ? set.add(+c.dataset.d) : set.delete(+c.dataset.d);
          localStorage.setItem(key, JSON.stringify([...set])); show(k);
        });
        el.querySelector("#restart").onclick = () => { localStorage.removeItem(key); show(k); };
        localStorage.setItem("av-reset", k);
      };
      el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => show(b.dataset.r));
      show(RESETS[localStorage.getItem("av-reset")] ? localStorage.getItem("av-reset") : "gut");
    } },

  calories: { name: "Calorie needs", icon: "nutrition", group: "Food & nutrition", blurb: "A daily energy range for your body and routine.",
    html: () => `<div class="form-grid"><label>Age (years)<input id="age" type="number" min="18" max="100" inputmode="numeric"></label>
      <label>Height (cm)<input id="h" type="number" min="100" max="230" inputmode="decimal"></label>
      <label>Weight (kg)<input id="w" type="number" min="25" max="300" inputmode="decimal"></label>
      <label>Sex<select id="sex"><option value="f">Woman</option><option value="m">Man</option></select></label>
      <label>A usual day<select id="act"><option value="1.2">Mostly sitting (desk work, little walking)</option><option value="1.375" selected>Lightly active (daily walks, housework)</option>
        <option value="1.55">Moderately active (exercise 3–5 days, or on your feet at work)</option><option value="1.725">Very active (hard physical work or daily training)</option></select></label></div>
      <div class="result" id="out" aria-live="polite"><p>Fill in your age, height and weight.</p></div>
      <p class="tool-note">Uses the Mifflin-St Jeor equation, a well-tested estimate of the energy your body uses at rest, multiplied by your activity. Real needs vary by a few hundred calories, so treat it as a range, and let hunger, energy and weight over weeks guide you. For comparison, ICMR-NIN (2020) puts a sitting adult Indian woman at about 1,660 kcal and man at about 2,110 kcal a day.</p>${caution}`,
    init(el) {
      const go = () => {
        const age = num(el, "age"), h = num(el, "h"), w = num(el, "w"), man = el.querySelector("#sex").value === "m";
        if (!(age >= 18 && h > 100 && w > 20)) return el.querySelector("#out").innerHTML = `<p>${age < 18 ? "This calculator is for adults (18+). Growing bodies have different needs: please ask a paediatrician or dietitian." : "Fill in your age, height and weight."}</p>`;
        const bmr = 10 * w + 6.25 * h - 5 * age + (man ? 5 : -161), day = bmr * parseFloat(el.querySelector("#act").value), r50 = x => Math.round(x / 50) * 50;
        el.querySelector("#out").innerHTML = `<div class="big ok">${r50(day * 0.9).toLocaleString("en-IN")}–${r50(day * 1.1).toLocaleString("en-IN")} kcal</div>
          <p>a day to keep your weight steady. Your body uses about <b>${r50(bmr).toLocaleString("en-IN")} kcal</b> just at rest.</p>
          <p>Spread over the day, that's roughly ${r50(day * 0.28)} kcal at each main meal and ${r50(day * 0.08)} kcal per snack. If a doctor or dietitian has suggested losing weight, a small cut of about 300–500 kcal a day is usually considered gentle; very low intakes are best done only with their guidance.</p>`;
      };
      el.querySelectorAll("input,select").forEach(i => i.oninput = go);
    } },

  millet: { name: "Millet swap guide", icon: "recipe", group: "Food & nutrition", blurb: "Pick an everyday dish and find its millet version.",
    html: () => `<p>Millets (ragi, jowar, bajra, foxtail, little, kodo, barnyard) are traditional Indian grains with more fibre and minerals than polished rice or maida. Start small: swap one meal a few times a week.</p>
      <div class="form-grid"><label>I usually eat…<select id="dish">${MILLETS.map((m, i) => `<option value="${i}">${m[0]}</option>`).join("")}</select></label></div>
      <div class="result" id="out" aria-live="polite"></div>
      <h3>Tips for cooking millets</h3><ul><li>Start with half-and-half: half rice or atta, half millet.</li><li>Rinse and soak whole millets for a few hours; they cook softer and are easier to digest.</li>
      <li>Rotate different millets through the week rather than eating just one.</li><li>Pair millets with dal and vegetables, just like rice, for a balanced plate.</li></ul>
      <p class="tool-note">If you have a thyroid condition, kidney stones or a sensitive gut, check with your doctor or dietitian about how much millet suits you.</p>`,
    init(el) {
      const go = () => { const [dish, swap, why] = MILLETS[el.querySelector("#dish").value];
        el.querySelector("#out").innerHTML = `<p class="kicker">Instead of ${dish.toLowerCase()}</p><h3>${swap}</h3><p>${why}</p>`; };
      el.querySelector("#dish").onchange = go; go();
    } },

  ironcal: { name: "Iron & calcium helper", icon: "heart", group: "Food & nutrition", blurb: "Indian food sources, and the pairings that help you absorb them.",
    html: () => `<div class="reset-tabs" role="group" aria-label="Mineral">${Object.entries(MINERALS).map(([k, m]) => `<button type="button" data-min="${k}">${m[0]}</button>`).join("")}</div>
      <div id="out" aria-live="polite"></div>`,
    init(el) {
      const show = k => {
        const [name, need, src, help, avoid, note] = MINERALS[k], list = a => `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
        pressOn(el, "data-min", k);
        el.querySelector("#out").innerHTML = `<h2>${name}</h2><p>${need}</p><div class="info-cards"><div class="result"><h3>Good Indian sources</h3>${list(src)}</div>
          <div class="result"><h3>Helps you absorb it</h3>${list(help)}</div><div class="result"><h3>Gets in the way</h3>${list(avoid)}</div></div><p class="tool-note">${note}</p>`;
      };
      el.querySelectorAll("[data-min]").forEach(b => b.onclick = () => show(b.dataset.min));
      show("iron");
    } },

  snacks: { name: "Healthy snack ideas", icon: "recipe", group: "Food & nutrition", blurb: "Craving something sweet, salty or crunchy? Try these.",
    html: () => `<p>What are you craving right now?</p>
      <div class="reset-tabs" role="group" aria-label="Craving">${Object.entries(SNACKS).map(([k, s]) => `<button type="button" data-crave="${k}">${s[0]}</button>`).join("")}</div>
      <div class="result" id="out" aria-live="polite"><p>Pick a craving to see ideas.</p></div>
      <p class="tool-note">A snack with some protein or fibre keeps you full for longer. Hungry soon after a meal? Drink a glass of water and wait 10 minutes: thirst and boredom often feel like hunger.</p>`,
    init(el) {
      el.querySelectorAll("[data-crave]").forEach(b => b.onclick = () => { const [name, ideas] = SNACKS[b.dataset.crave]; pressOn(el, "data-crave", b.dataset.crave);
        el.querySelector("#out").innerHTML = `<h3>${name}</h3><ul>${ideas.map(i => `<li>${i}</li>`).join("")}</ul>`; });
    } },

  fibre: { name: "Fibre tracker", icon: "gut", group: "Gut", blurb: "Tap what you ate today and see how close you are to 25–30 g.",
    html: () => `<p>Tap each serving you've eaten today. Most adults are advised to aim for about 25–30 g of fibre a day; many Indian diets based on polished rice and maida fall short.</p>
      <div class="food-groups">${foodButtons("data-fib", f => PLATE_FOOD[f].fi ? ` <small>~${PLATE_FOOD[f].fi} g</small>` : ` <small>0 g</small>`)}</div>
      <div class="result" id="out" aria-live="polite"></div><div class="tool-actions"><button type="button" class="btn-pill light" id="undo">Undo last</button><button type="button" class="btn-pill light" id="clear">Start over</button></div>
      <p class="tool-note">Numbers are rough estimates per everyday serving. Add fibre slowly over a week or two and drink enough water, or you may feel bloated. If you have a gut condition, ask your doctor or dietitian what suits you.</p>`,
    init(el) {
      const picked = [];
      const go = () => {
        const total = picked.reduce((a, f) => a + PLATE_FOOD[f].fi, 0), g = Math.round(total);
        const ideas = Object.entries(PLATE_FOOD).filter(([f, d]) => d.fi >= 4 && !picked.includes(f)).map(([f]) => f.split(",")[0].toLowerCase()).slice(0, 5);
        el.querySelector("#out").innerHTML = picked.length ? `<div class="bar"><i style="width:${Math.min(100, total / 30 * 100)}%"></i></div>
          <p><b>~${g} g</b> of fibre so far${total >= 25 ? " — you've reached the daily goal. Well done!" : `, about ${25 - g}–${30 - g} g to go.`}</p>
          ${total < 25 && ideas.length ? `<p>Fibre-rich ideas: ${ideas.join(", ")}.</p>` : ""}` : "<p>Nothing yet. Tap a food to start.</p>";
      };
      el.querySelectorAll("[data-fib]").forEach(b => b.onclick = () => { picked.push(b.dataset.fib); go(); });
      el.querySelector("#undo").onclick = () => { picked.pop(); go(); };
      el.querySelector("#clear").onclick = () => { picked.length = 0; go(); };
      go();
    } },

  gutfoods: { name: "Gut-friendly food check", icon: "gut", group: "Gut", blurb: "Tick what you had this week, get gentle ideas for your gut.",
    html: () => `<p>Tick everything that was true for you on most days this week. Nothing is saved or sent.</p>
      <div class="days">${GUT.map((g, i) => `<label><input type="checkbox" data-gut="${i}"> ${g[0]}</label>`).join("")}</div>
      <div class="result" id="out" aria-live="polite"></div>
      <h3>Easy fermented foods to try</h3><p>Homemade curd and curd rice, buttermilk (chaas / neer mor), idli, dosa, appam, dhokla, and kanji. Homemade versions usually have more live cultures than shelf-stable packaged ones.</p>
      <p class="tool-note">Ongoing pain, blood in the stool, unplanned weight loss, or a change in bowel habits lasting more than a few weeks needs a doctor's check, not a food fix.</p>`,
    init(el) {
      const go = () => {
        const miss = GUT.filter((g, i) => !el.querySelector(`[data-gut="${i}"]`).checked), have = GUT.length - miss.length;
        el.querySelector("#out").innerHTML = `<div class="bar"><i style="width:${have / GUT.length * 100}%"></i></div><p><b>${have} of ${GUT.length}</b> gut-friendly habits.</p>` +
          (miss.length ? `<h3>Ideas for next week</h3><ul>${miss.slice(0, 3).map(g => `<li>${g[1]}</li>`).join("")}</ul>${miss.length > 3 ? "<p>Pick just one or two: small changes that stick matter more than many at once.</p>" : ""}` : "<p>Lovely! Your gut microbes are well fed. Keep the variety going.</p>");
      };
      el.querySelectorAll("[data-gut]").forEach(c => c.onchange = go); go();
    } },

  sleep: { name: "Sleep & caffeine planner", icon: "brain", group: "Mind & sleep", blurb: "When to have your last chai or coffee, from your bedtime.",
    html: () => `<div class="form-grid"><label>Usual bedtime<input id="bed" type="time" value="22:30"></label>
      ${CAFFEINE.map(([k, label]) => `<label>${label}<input id="${k}" type="number" min="0" max="20" value="0" inputmode="numeric"></label>`).join("")}</div>
      <div class="result" id="out" aria-live="polite"></div>
      <p class="tool-note">Caffeine stays in the body for hours (about half is still there 5 hours later), so a 4 pm coffee can still be working at bedtime. Amounts vary a lot with how strong it's made; these are typical cups. If you're pregnant, have heart, anxiety or sleep problems, or take regular medicines, ask your doctor how much caffeine suits you.</p>`,
    init(el) {
      const t12 = m => { m = (m % 1440 + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
      const go = () => {
        const [hh, mm] = (el.querySelector("#bed").value || "22:30").split(":").map(Number), bed = hh * 60 + mm;
        const mg = CAFFEINE.reduce((a, [k, , per]) => a + (num(el, k) || 0) * per, 0);
        el.querySelector("#out").innerHTML = `<div class="big ok">${t12(bed - 8 * 60)}</div><p>Ideally have your last tea or coffee by <b>${t12(bed - 8 * 60)}</b>, and at the latest by <b>${t12(bed - 6 * 60)}</b>.</p>
          <ul><li>Finish dinner by about <b>${t12(bed - 3 * 60)}</b>, and keep it light.</li><li>Screens away and lights low from <b>${t12(bed - 30)}</b>.</li>
          <li>Wake up at the same time every day, even on weekends.</li></ul>
          ${mg ? `<p>Today's caffeine: about <b>${mg} mg</b>. ${mg > 400 ? "That's above the roughly 400 mg a day that most health bodies consider safe for healthy adults. Try swapping a cup or two for herbal tea, jeera water or buttermilk." : "That's within the roughly 400 mg a day most health bodies consider safe for healthy adults; timing matters most for sleep."}</p>` : ""}`;
      };
      el.querySelectorAll("input").forEach(i => i.oninput = go); go();
    } },

  breathe: { name: "Breathing timer", icon: "mind", group: "Mind & sleep", blurb: "A guided box or 4-7-8 breath to calm a busy mind.",
    html: () => `<p>Sit comfortably, relax your shoulders and follow the circle. Breathe gently; it shouldn't feel like a strain.</p>
      <div class="form-grid"><label>Pattern<select id="pat">${Object.entries(BREATHS).map(([k, b]) => `<option value="${k}">${b[0]}</option>`).join("")}</select></label>
      <label>Rounds<select id="rounds"><option>3</option><option selected>5</option><option>10</option></select></label></div>
      <div class="breath" id="circle" aria-hidden="true"><span id="count"></span></div>
      <p class="breath-phase" id="phase" aria-live="polite">Press start when you're ready.</p>
      <div class="tool-actions breath-actions"><button type="button" class="btn-pill" id="go">Start</button></div>
      <p class="tool-note">If you feel dizzy or light-headed, stop and breathe normally. Slow breathing helps with everyday stress; it isn't a treatment for anxiety or panic attacks.</p>
      <p class="care">If you're going through a hard time, you don't have to carry it alone. In India, Tele-MANAS is free and open 24×7: call <a href="tel:14416">14416</a>. In an emergency, call <a href="tel:112">112</a>.</p>`,
    init(el) {
      const $ = s => el.querySelector(s), circle = $("#circle"); let timer = null;
      const stop = msg => { clearInterval(timer); timer = null; $("#go").textContent = "Start"; circle.className = "breath"; $("#count").textContent = ""; $("#phase").textContent = msg; };
      $("#go").onclick = () => {
        if (timer) return stop("Stopped. Start again whenever you like.");
        const steps = BREATHS[$("#pat").value][1], rounds = +$("#rounds").value; let i = 0, round = 1, left = steps[0][1];
        const show = () => { const [say, secs, kind] = steps[i]; if (kind !== "hold") { circle.style.transitionDuration = secs + "s"; circle.className = "breath " + kind; }
          $("#phase").textContent = `${say} (round ${round} of ${rounds})`; $("#count").textContent = left; };
        timer = setInterval(() => {
          if (!el.isConnected) return clearInterval(timer);   // reader left the page
          if (--left > 0) return $("#count").textContent = left;
          if (++i === steps.length) { i = 0; if (++round > rounds) return stop("Done. Notice how your body feels now."); }
          left = steps[i][1]; show();
        }, 1000);
        $("#go").textContent = "Stop"; show();
      };
    } } };

const MILLETS = [  // usual dish, millet version, why
  ["White rice", "Foxtail (thinai) or little millet (samai) rice", "Cook it like rice, with a little more water. It brings more fibre and minerals than polished rice and keeps you full for longer. Lovely with sambar, rasam or curd."],
  ["Wheat roti", "Jowar or bajra roti (or half-and-half atta)", "Jowar and bajra add fibre, and bajra is a good source of iron. Knead with warm water for softer rotis; start by mixing them into your usual atta."],
  ["Idli or dosa", "Ragi, kodo or foxtail millet idli and dosa", "Replace half the rice in your batter with a millet. Ragi is one of the richest plant sources of calcium, and fermenting the batter makes nutrients easier to absorb."],
  ["Rava upma", "Foxtail, barnyard or broken jowar upma", "Same tadka, same vegetables: the millet simply replaces refined rava, giving more fibre and a slower rise in blood sugar."],
  ["Poha", "Jowar or millet flakes poha", "Use millet flakes the same way as rice flakes, with lots of vegetables and peanuts for protein."],
  ["Khichdi or pongal", "Little millet or foxtail (thinai) khichdi or pongal", "Cook the millet with moong dal, ginger and pepper. Easy on the stomach and a good balance of cereal and pulse."],
  ["Pulao or biryani", "Barnyard or little millet pulao", "These small millets cook up light and fluffy. Add plenty of vegetables and serve with raita."],
  ["Oats or cornflakes", "Ragi malt, ragi kanji or ragi koozh", "A traditional warm breakfast drink, rich in calcium. Make it with milk, or with buttermilk and onion the Tamil Nadu way."],
  ["Sweets and halwa", "Ragi or foxtail ladoo or halwa with jaggery", "Still a sweet, so keep the portion small, but you get fibre and minerals along with it."],
  ["Biscuits and chips", "Popped jowar or roasted millet-flakes chivda", "A crunchy snack with more fibre and less refined flour. Go easy on salt and oil when you make it at home."]];

const MINERALS = {  // name, daily need, sources, helps absorption, gets in the way, note
  iron: ["Iron", "ICMR-NIN (2020) suggests about 29 mg a day for adult women and 19 mg for men. Low iron (anaemia) is very common in India, especially in women.",
    ["Greens: amaranth (thandu keerai / chaulai), drumstick leaves (murungai), methi, palak", "Pulses: rajma, chana, horse gram (kollu), soya, lobia", "Millets: bajra and ragi",
      "Garden cress seeds (halim / aliv) and sesame (til)", "Eggs, fish and chicken; the iron in these is absorbed best"],
    ["Add vitamin C to the same meal: lemon on dal, amla, guava, orange, tomato or a raw salad", "Sprouting and fermenting (sprouts, idli, dosa, dhokla) make iron easier to absorb", "Cooking in an iron kadai or cast-iron pan now and then adds a little iron"],
    ["Tea and coffee with meals: keep them at least an hour before or after", "Calcium supplements or a big glass of milk with your iron-rich meal", "Lots of bran or unsoaked whole grains in the same meal"],
    "Feeling very tired, breathless or pale? Ask your doctor for a blood test before taking iron tablets: too much iron is harmful too."],
  calcium: ["Calcium", "ICMR-NIN (2020) suggests about 1,000 mg a day for adults. Calcium and vitamin D together keep bones and teeth strong.",
    ["Ragi (finger millet): one of the richest cereal sources", "Milk, curd, buttermilk and paneer", "Sesame seeds (til), especially unhulled", "Greens like amaranth, drumstick leaves and methi",
      "Small fish eaten with their bones, like sardines (mathi)", "Tofu, rajma and chana"],
    ["Vitamin D from sunlight: a little time outdoors on arms and face most days", "Spreading calcium foods over the day rather than all at once", "Staying active: walking and strength exercise help bones keep their calcium"],
    ["Very salty packaged foods, which increase the calcium you lose", "Relying on palak: its calcium is poorly absorbed, so count ragi, dairy and sesame instead", "Lots of cola and fizzy drinks in place of milk or curd"],
    "Please ask your doctor before starting calcium or vitamin D tablets; more isn't always better."] };

const SNACKS = {
  sweet: ["Something sweet", ["A fruit with a few nuts: banana, guava, apple or chikoo", "Two dates with a walnut or a spoon of peanut butter", "Curd with chopped fruit and a pinch of cinnamon", "One small ragi or oats ladoo made with jaggery", "Roasted makhana tossed with a little jaggery"]],
  salty: ["Something salty", ["Roasted chana with a squeeze of lemon", "Masala buttermilk (chaas / neer mor)", "Sundal: chana, peanut or green gram with coconut", "Cucumber and carrot sticks with a hung-curd dip", "Roasted makhana with pepper and a pinch of salt"]],
  crunchy: ["Something crunchy", ["A small handful of roasted peanuts or chana", "Murmura (puffed rice) bhel with lots of vegetables", "Popped jowar or homemade millet-flakes chivda", "Apple, guava or carrot slices", "A khakhra with a little green chutney"]],
  creamy: ["Something creamy", ["A bowl of curd or raita", "Ragi malt or ragi kanji", "A banana and peanut smoothie, no added sugar", "Hung curd with fruit", "Warm turmeric milk"]],
  filling: ["Really hungry", ["Moong sprouts chaat", "A besan or moong dal chilla", "One or two boiled eggs with pepper", "Paneer or tofu tikka", "A small bowl of dal with a roti"]] };

const GUT = [  // habit, idea when missing
  ["A fermented food, like curd, buttermilk, idli or dosa", "Add one fermented food a day: curd rice, a glass of buttermilk, idli, dosa or dhokla."],
  ["Dal, rajma, chana or sundal", "Have a pulse on most days: dal, rajma, chana or sundal all feed your gut microbes with fibre."],
  ["A whole grain or millet", "Swap one meal to ragi, jowar, bajra, brown rice or oats."],
  ["Two or more kinds of vegetables a day", "Get two different vegetables into each main meal, in different colours."],
  ["A whole fruit a day", "Eat a whole fruit (not juice) each day: guava, banana, papaya or apple."],
  ["Onion, garlic, banana or oats", "Onion, garlic, slightly green bananas and oats contain prebiotic fibres that gut microbes love."],
  ["Enough water (pale-yellow urine)", `Fibre works best with water: see the <a href="#/tools/water">daily water needs</a> tool.`],
  ["At least one meal eaten slowly, without screens", "Eat one meal slowly, chewing well and without your phone. Digestion starts in the mouth."],
  ["20 minutes or more of movement", "Take a short walk after your biggest meal: it helps digestion and blood sugar."]];

const CAFFEINE = [["chai", "Cups of chai today", 40], ["coffee", "Cups of filter or instant coffee", 90], ["green", "Cups of green tea", 30], ["cola", "Cans of cola (330 ml)", 35], ["energy", "Energy drinks (250 ml)", 80]];

const BREATHS = {  // name, steps: what to do, seconds, circle
  box: ["Box breathing (4-4-4-4)", [["Breathe in", 4, "in"], ["Hold", 4, "hold"], ["Breathe out", 4, "out"], ["Hold", 4, "hold"]]],
  calm: ["Calm breathing (in 4, out 6)", [["Breathe in", 4, "in"], ["Breathe out slowly", 6, "out"]]],
  "478": ["4-7-8 breathing", [["Breathe in through your nose", 4, "in"], ["Hold", 7, "hold"], ["Breathe out slowly through your mouth", 8, "out"]]] };

const CHECK = [  // question, answers (first = fine), idea when not fine
  ["How have you been sleeping?", ["Well, most nights", "Some bad nights", "Poorly most nights"], "Protect your sleep: a fixed wake-up time, a light early dinner, and screens away for the last half hour."],
  ["How stressed do you feel?", ["Mostly calm", "Up and down", "Stressed most days"], "Give your body a daily pause: 5 minutes of slow breathing, or a walk after one meal."],
  ["How is your energy through the day?", ["Steady", "Dips in the afternoon", "Tired most of the time"], "Steady your energy with protein at breakfast (egg, dal, curd, sundal) and fewer refined snacks."],
  ["How is your digestion?", ["Comfortable", "Sometimes bloated or irregular", "Often uncomfortable"], "Support your gut: eat slowly, add one fermented food like curd or buttermilk, and more vegetables and millets. If problems persist, see a doctor."],
  ["How often do you reach for sweets or eat when stressed?", ["Rarely", "A few times a week", "Most days"], "Try the 10-minute pause: when a craving hits, drink water, breathe, then decide. Noticing the feeling is the first step."]];

const RESETS = {
  gut: ["Gut reset", "Small, steady changes your gut microbes will thank you for.", [
    "Add one fermented food: curd, buttermilk or a little homemade pickle.", "Make one meal millet-based: ragi, jowar, bajra or foxtail.",
    "Eat one meal slowly, without your phone, over at least 20 minutes.", "Get two different vegetables into each main meal.",
    "Take a 10-minute walk after your biggest meal.", "Have a small handful of soaked nuts or seeds.",
    "Notice how your digestion feels now compared with day 1. Write one line about it."]],
  sleep: ["Sleep reset", "Better sleep starts in the morning and ends at the dinner table.", [
    "Pick a wake-up time and keep it all week, weekends too.", "Get 10 minutes of morning daylight, outdoors if you can.",
    "Have your last tea or coffee before 2 pm.", "Finish dinner 2–3 hours before bed, and keep it light.",
    "Put screens away 30 minutes before bed.", "Try 5 minutes of slow breathing in bed: in for 4, out for 6.",
    "Write down tomorrow's worries before bed, so your mind can let go of them."]],
  sugar: ["Sugar reset", "Not a ban: just noticing where sugar hides and gently swapping it.", [
    "Read the label on three packaged foods you eat. Spot the sugar.", "Cut the sugar in your tea or coffee by half.",
    "Swap one dessert or biscuit for a fruit.", "Start the day with protein: egg, dal, sundal, curd or paneer.",
    "Choose water, buttermilk or lemon water instead of a soft drink or packaged juice.", "When a craving hits, pause for 10 minutes and drink water first.",
    "Notice how your energy and cravings feel compared with day 1."]] };

// Tools she makes with AI in the console (tools.js). Each runs in a locked-down frame: scripts only,
// no access to this page and no network, so nothing a reader types can leave the frame. (The console has a copy of toolDoc.)
const toolDoc = html => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"><style>body{margin:0;padding:2px;font:16px/1.6 system-ui,sans-serif;color:#2b2b2b}button,input,select,textarea{font:inherit}</style>${html}<script>new ResizeObserver(()=>parent.postMessage({h:document.documentElement.scrollHeight},"*")).observe(document.documentElement)<\/script>`;
const aiTools = () => Object.fromEntries((typeof AI_TOOLS === "undefined" ? [] : AI_TOOLS).map(t => [t.id, { name: esc(t.name), icon: /^[a-z-]+$/.test(t.icon) ? t.icon : "plus", blurb: esc(t.blurb),
  html: () => `<iframe class="ai-tool" sandbox="allow-scripts" title="${esc(t.name)}" srcdoc="${esc(toolDoc(t.html))}"></iframe><p class="tool-note">Made with AI help and checked by me. General guidance, not medical advice.</p>`,
  init(el) { const f = el.querySelector("iframe"); addEventListener("message", e => { if (e.source === f.contentWindow && +e.data?.h) f.style.height = Math.min(4000, Math.max(160, e.data.h + 4)) + "px"; }); } }]));

// Tools that are pages of their own, listed with the others.
const LINK_TOOLS = {
  "meal-plan": { name: "7-day meal planner", icon: "recipe", group: "Food & nutrition", href: "#/meal-plan", blurb: "A week of simple Indian meals for how you eat, with her recipes. Save it as a PDF." },
  "journal-log": { name: "My food & symptom journal", icon: "gut", group: "Gut", href: "#/journal-log", blurb: "Note meals and symptoms; after two weeks it shows gentle patterns." } };
const allTools = () => ({ ...TOOLS, ...(challengesOn() ? { reset: { name: "Reset challenges", icon: "heart", group: "Mind & sleep", href: "#/challenges", blurb: "7-day gut, sugar and sleep resets and 21 days of mindful eating, with streaks and a certificate." } } : {}), ...LINK_TOOLS, ...aiTools() });
function toolsPage(id) {
  const all = allTools(), t = { ...TOOLS, ...aiTools() }[id];
  if (!t) return { title: "Tools · Arogyaveda", html: `<div class="wrap">${head("Free tools", "Tools", "Simple, private tools for everyday eating and wellbeing. Nothing you type leaves your device.")}
    ${["Food & nutrition", "Gut", "Mind & sleep", "More tools"].map(g => [g, Object.entries(all).filter(([, x]) => (x.group || "More tools") === g)]).filter(([, list]) => list.length).map(([g, list]) =>
      `<h2 class="tool-group">${esc(g)}</h2><div class="tool-grid">${list.map(([k, x]) => `<a class="tool-card" href="${x.href || "#/tools/" + k}"><span class="ti"><svg class="icon"><use href="#i-${x.icon}"/></svg></span><h3>${x.name}</h3><p>${x.blurb}</p></a>`).join("")}</div>`).join("")}</div>` };
  return { title: t.name + " · Arogyaveda", html: `<div class="wrap tool"><a class="back" href="#/tools">← All tools</a>${head("Free tool", t.name, "")}<div id="tool">${t.html()}</div></div>`,
    after: () => t.init(page.querySelector("#tool")) };
}

// ---------- pages: series, tags, ask, book, unsubscribe ----------
const EXTRA = {
  tools: toolsPage,
  series(id) {
    const s = seriesList().find(x => slugify(x.name) === id); if (!s) return null;
    return { title: s.name + " · Arogyaveda", html: `<div class="wrap">${head("Series", esc(s.name), esc(s.intro || ""))}${grid(inSeries(s.name))}</div>` };
  },
  tag(id) {
    const list = posts.filter(p => (p.tags || []).some(t => slugify(t) === id)); if (!list.length) return null;
    const name = list[0].tags.find(t => slugify(t) === id);
    return { title: "#" + name + " · Arogyaveda", html: `<div class="wrap">${head("Tag", "#" + esc(name), "")}${grid(list)}</div>` };
  },
  ask() {
    const email = (S.contact || {}).email;
    return { title: "Ask a question · Arogyaveda", html: `<div class="wrap narrow">${head("Ask", "Ask a question", "Curious about food, the gut or the mind? Ask me. I can't answer everyone personally, but the most common questions become posts.")}
      ${dbConf() ? `<form class="ask" id="ask">
        <label>Your question<textarea name="question" required minlength="5" maxlength="2000" rows="6"></textarea></label>
        <div class="form-grid"><label>Your name <small>optional</small><input name="name" maxlength="80" autocomplete="name"></label>
        <label>Email <small>optional, if you'd like a reply</small><input name="email" type="email" maxlength="254" autocomplete="email"></label></div>
        <p class="tool-note">Please don't share private medical details. This isn't for emergencies or personal diagnosis; for those, see a doctor. Your question is stored privately and only I can read it.</p>
        <button class="btn-pill" type="submit">Send my question</button><p class="news-msg" role="status"></p></form>`
        : email ? `<p>Email your question to <a href="mailto:${esc(email)}">${esc(email)}</a>.</p>` : ""}</div>`,
      after() {
        const f = page.querySelector("#ask"); if (!f) return;
        f.onsubmit = async e => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(f)), msg = f.querySelector(".news-msg"), btn = f.querySelector("button");
          btn.disabled = true; msg.textContent = "Sending…";
          try {
            await db("/rest/v1/questions", { question: d.question.trim(), name: d.name.trim() || null, email: d.email.trim().toLowerCase() || null });
            f.innerHTML = `<div class="result"><h3>Thank you!</h3><p>Your question reached me. Keep an eye on the journal: it may become a post.</p></div>`;
          } catch { btn.disabled = false; msg.textContent = "Sorry, that didn't send. Please try again later."; }
        };
      } };
  },
  book() {
    const c = S.consult || {}, svc = (c.services || []).filter(s => s && s.name), pay = /^https:\/\//.test(c.payLink || "") ? c.payLink : "";
    if (c.on) return { title: "Book a consultation · Arogyaveda", html: `<div class="wrap narrow">${head("Sessions", "Book a consultation", esc(c.intro || ""))}
      ${svc.length ? `<div class="svc-grid">${svc.map(s => `<div class="svc"><h3>${esc(s.name)}</h3><p>${+s.minutes > 0 ? `<span>${+s.minutes} min</span>` : "<span></span>"}${s.price ? `<b>${esc(s.price)}</b>` : ""}</p></div>`).join("")}</div>` : ""}
      ${dbConf() ? `<form class="ask book-form" id="bookf"><h2>Request a slot</h2>
        <div class="form-grid"><label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
        <label>Email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
        <label>Phone <small>optional</small><input name="phone" type="tel" maxlength="30" autocomplete="tel"></label>
        ${svc.length ? `<label>Service<select name="service">${svc.map(s => `<option>${esc(s.name)}</option>`).join("")}</select></label>` : ""}</div>
        <label>Preferred day and time<input name="preferred" maxlength="200" placeholder="e.g. weekday evenings after 6 pm"></label>
        <label>Message <small>optional</small><textarea name="message" maxlength="2000" rows="4"></textarea></label>
        <p class="tool-note">Please don't share detailed medical records here; we can talk about them in the session. Your request is stored privately and only I can read it.</p>
        <div><button class="btn-pill" type="submit">Send booking request</button></div><p class="news-msg" role="status"></p></form>`
        : /^https:\/\//.test(S.booking || "") ? `<a class="btn-pill" href="${esc(S.booking)}" target="_blank" rel="noopener">See available times</a>` : ""}</div>`,
      after() {
        const f = page.querySelector("#bookf"); if (!f) return;
        f.onsubmit = async e => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(f)), msg = f.querySelector(".news-msg"), btn = f.querySelector("button");
          btn.disabled = true; msg.textContent = "Sending…";
          try {
            await db("/rest/v1/bookings", { name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: (d.phone || "").trim() || null, service: d.service || null,
              preferred: (d.preferred || "").trim() || null, message: (d.message || "").trim() || null });
            f.outerHTML = `<div class="result book-done" tabindex="-1"><h3>Thank you, ${esc(d.name.trim())}!</h3><p>Your request reached me. I'll email you to confirm the time.</p>
              ${pay ? `<p><a class="btn-pill" href="${esc(pay)}" target="_blank" rel="noopener">Pay to confirm your slot</a></p>` : ""}</div>`;
            page.querySelector(".book-done").focus();
          } catch { btn.disabled = false; msg.textContent = "Sorry, that didn't send. Please try again later."; }
        };
      } };
    const url = S.booking; if (!url || !/^https:\/\//.test(url)) return null;
    return { title: "Book a session · Arogyaveda", html: `<div class="wrap narrow">${head("Sessions", "Book a session", esc(S.bookingText || ""))}
      <a class="btn-pill" href="${esc(url)}" target="_blank" rel="noopener">See available times</a></div>` };
  },
  unsubscribe(token) {
    return { title: "Unsubscribe · Arogyaveda", html: `<div class="wrap narrow">${head("Newsletter", "Unsubscribe", "")}<p id="un">One moment…</p></div>`,
      async after() {
        const el = page.querySelector("#un");
        if (!/^[0-9a-f-]{36}$/i.test(token || "")) return el.textContent = "This unsubscribe link isn't complete. Please use the full link from the email.";
        try { el.textContent = await db("/rest/v1/rpc/unsubscribe", { t: token }) ? "You're unsubscribed and won't get any more emails. Thank you for reading!" : "This address is already unsubscribed."; }
        catch { el.textContent = "Sorry, that didn't work. Please try again later, or reply to the email asking to be removed."; }
      } };
  } };

// ====================== round two: readers' accounts, members, chat, meal planner, journal, smart search ======================
const API = "/api/arogyaveda";
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });  // YYYY-MM-DD
const istDay = iso => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const addDay = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const shortDate = d => new Date(String(d).length === 10 ? d + "T00:00" : d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const herName = () => (S.name || "Ghayathri").split(" ")[0];

// ---------- reader sign-in (Supabase magic link) ----------
const SESSION = "av-session";
const session = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } };
const jwtEmail = t => { try { return (JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || "").toLowerCase(); } catch { return ""; } };
// The emailed link comes back as #/account#access_token=…&refresh_token=…&expires_in=… (or #error=…). This runs before the
// hash router (features.js loads first, and its hashchange listener is added before the router's), stores the session and leaves #/account.
function authFromHash() {
  const m = location.hash.match(/(?:access_token|error)=.*/); if (!m) return;
  const h = new URLSearchParams(m[0]), t = h.get("access_token");
  if (t) localStorage.setItem(SESSION, JSON.stringify({ access: t, refresh: h.get("refresh_token"), exp: Date.now() + (+h.get("expires_in") || 3600) * 1000, email: jwtEmail(t) }));
  else sessionStorage.setItem("av-auth-err", h.get("error_description") || "That sign-in link didn't work.");
  history.replaceState(null, "", location.pathname + location.search + "#/account");
}
authFromHash();
addEventListener("hashchange", authFromHash);
let rowP = null, adminP = null;  // the reader's members row and admin flag, fetched once per sign-in
function signOut() { localStorage.removeItem(SESSION); rowP = adminP = null; posts.forEach(p => { delete p._full; delete p._fullLang; }); }
async function authToken() {
  let s = session(); const d = dbConf(); if (!s || !d) return null;
  if (Date.now() > s.exp - 60000) {
    const r = await fetch(d.url + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: d.key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh }) });
    if (!r.ok) { if (r.status < 500) signOut(); return null; }
    const j = await r.json();
    s = { ...s, access: j.access_token, refresh: j.refresh_token || s.refresh, exp: Date.now() + (+j.expires_in || 3600) * 1000 };
    localStorage.setItem(SESSION, JSON.stringify(s));
  }
  return s.access;
}
// Calls as the signed-in reader (their own rows only, by her database rules). Every other visitor call keeps the anon key (db, dbGet).
async function me(path, method = "GET", body) {
  const d = dbConf(), t = await authToken(); if (!d || !t) throw new Error("signed out");
  const r = await fetch(d.url + path, { method, headers: { apikey: d.key, Authorization: "Bearer " + t, ...(body ? { "Content-Type": "application/json", Prefer: "return=representation" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { signOut(); throw new Error("signed out"); }
  if (!r.ok) throw new Error("db " + r.status);
  const x = await r.text(); return x ? JSON.parse(x) : null;
}
const myRow = () => rowP ||= me("/rest/v1/members?select=*").then(r => (r || [])[0] || null, e => { rowP = null; throw e; });
const isAdmin = () => adminP ||= me("/rest/v1/rpc/is_admin", "POST", {}).then(x => x === true, () => false);
const memberOK = r => !!(r && r.is_member && (!r.member_until || r.member_until >= todayIST()));
const lessonOpens = (row, n) => addDay(istDay(row.created_at), Math.max(0, (+n || 1) - 1));  // drip: lesson N opens on day N of membership

// ---------- members-only stories and courses ----------
const M = () => S.membership || {};
const membersBox = p => p.members ? `<aside class="members-box" aria-live="polite"><span class="kicker">Members only</span>
    <h2>Keep reading${M().on && M().title ? ` with ${esc(M().title)}` : ""}</h2><p class="mb-msg">The rest of this story is for members.</p>
    <p class="mb-act">${M().on ? `<a class="btn-pill" href="#/join">Join${M().price ? ` · ${esc(M().price)}` : ""}</a>` : ""}<a class="btn-pill light" href="#/account">Sign in</a></p></aside>` : "";
const membersBadge = p => p.members ? `<span class="badge-members">Members</span>` : "";
async function membersInit(art, p, preview) {
  const box = art.querySelector(".members-box"); if (!box || preview || !session()) return;
  const msg = t => { box.querySelector(".mb-msg").textContent = t; };
  try {
    const [row, admin] = await Promise.all([myRow(), isAdmin()]);
    if (!admin && !memberOK(row)) return msg("You're signed in, but your account doesn't include membership yet. If you've just paid, it's switched on within a day.");
    if (p.course && !admin && lessonOpens(row, p.lesson) > todayIST()) return msg(`This lesson opens on ${shortDate(lessonOpens(row, p.lesson))}: one new lesson a day.`);
    const [c] = await me(`/rest/v1/member_content?post=eq.${encodeURIComponent(p.id)}&select=body,ta,hi,te`) || [];
    if (!c || !art.isConnected) return msg("The full story isn't ready yet. Please check back soon.");
    p._full = c.body; art.querySelector(".lang-en").innerHTML = paras(c.body);
    p._fullLang = {};
    ["ta", "hi", "te"].forEach(l => { const d = art.querySelector(`.lang-block[data-l="${l}"]`); if (c[l] && d) { p._fullLang[l] = c[l]; d.innerHTML = langInner({ ...p[l], body: c[l] }); } });
    box.remove();
  } catch { msg("Sorry, the full story couldn't load. Please try again later."); }
}
const courseList = name => posts.filter(x => x.course === name).sort((a, b) => (a.lesson || 99) - (b.lesson || 99));
function courseBox(p) {
  if (!p.course) return "";
  const list = courseList(p.course);
  return `<aside class="series-box"><span class="kicker">Course · Lesson ${+p.lesson || list.indexOf(p) + 1} of ${list.length}</span><h2><a href="#/course/${slugify(p.course)}">${esc(p.course)}</a></h2></aside>`;
}
const courses = () => [...new Set(posts.filter(p => p.course).map(p => p.course))];
const reviewLine = p => [p.reviewedBy && p.reviewedBy.name ? `<p class="reviewed"><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg><span><b>Expert reviewed</b> · Reviewed by ${esc(p.reviewedBy.name)}${p.reviewedBy.credential ? ", " + esc(p.reviewedBy.credential) : ""}${p.reviewedOn ? " · " + shortDate(p.reviewedOn) : ""}</span></p>` : "",
  /^\d{4}-\d\d-\d\d/.test(p.updatedOn || "") ? `<p class="updated">Updated ${shortDate(p.updatedOn.slice(0, 10))}</p>` : ""].join("");

// ---------- WhatsApp channel ----------
const waChannel = () => { const u = (S.whatsapp || {}).channel || ""; return /^https:\/\//.test(u) ? u : ""; };
const waJoin = () => waChannel() ? `<p class="wa-join"><a href="${esc(waChannel())}" target="_blank" rel="noopener"><svg class="icon" aria-hidden="true"><use href="#i-whatsapp"/></svg>Join on WhatsApp</a> New stories, straight to your phone.</p>` : "";

// ---------- newsletter interests (optional; none ticked = everything) ----------
const interestBoxes = () => `<fieldset class="interests"><legend>Topics you'd like <small>(optional)</small></legend>${["Nutrition", "Gut Health", "Recipes", "Mind"].map(t =>
  `<label><input type="checkbox" name="interests" value="${t}"> ${t}</label>`).join("")}</fieldset>`;
function subBox() {
  const N = S.newsletter || {}; if (!dbConf()) return "";
  return `<form class="sub-box"><div><h3>${esc(N.heading || "Get new stories by email")}</h3><p>${esc(N.text || "")}</p></div>
    <div class="news-row"><input type="email" name="email" required placeholder="Your email address" aria-label="Your email address" autocomplete="email"><button type="submit">Subscribe</button></div>
    ${interestBoxes()}<p class="news-msg" role="status"></p></form>`;
}

// ---------- Ask Arogyaveda chat ----------
function chatInit() {
  document.body.insertAdjacentHTML("beforeend", `<button type="button" class="chat-fab" aria-expanded="false" aria-controls="chat"><svg class="icon" aria-hidden="true"><use href="#i-chat"/></svg><span>Ask</span></button>
    <section class="chat" id="chat" role="dialog" aria-labelledby="chat-h" hidden>
      <header><h2 id="chat-h">Ask Arogyaveda</h2><button type="button" class="chat-x" aria-label="Close">×</button></header>
      <div class="chat-log" aria-live="polite"><p class="chat-hi">Hi! Ask me about food, the gut or the mind, and I'll answer from the stories on this site.</p>
        <p class="chat-note">This isn't medical advice. For anything medical, please talk to a doctor.</p></div>
      <form class="chat-form"><label for="chat-q" class="sr">Your question</label><textarea id="chat-q" rows="2" maxlength="500" required placeholder="e.g. What helps with bloating?"></textarea><button type="submit" class="btn-pill">Ask</button></form>
    </section>`);
  const fab = document.querySelector(".chat-fab"), box = document.getElementById("chat"), log = box.querySelector(".chat-log"), f = box.querySelector("form"), q = f.querySelector("textarea"), hist = [];
  const open = on => { box.hidden = !on; fab.hidden = on; fab.setAttribute("aria-expanded", on); document.body.classList.toggle("chat-open", on); (on ? q : fab).focus(); };
  fab.onclick = () => open(true);
  box.querySelector(".chat-x").onclick = () => open(false);
  box.addEventListener("keydown", e => { if (e.key === "Escape") open(false); });
  q.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  box.addEventListener("click", e => { if (e.target.closest("a[href^='#/']") && matchMedia("(max-width: 600px)").matches) open(false); });  // full-screen on phones: show the story
  f.onsubmit = async e => {
    e.preventDefault();
    const question = q.value.trim(); if (!question) return;
    const item = document.createElement("div"); item.className = "chat-qa";
    item.innerHTML = `<p class="chat-q">${esc(question)}</p><p class="chat-a">Thinking…</p>`; log.append(item);
    q.value = ""; f.querySelector("button").disabled = true; item.scrollIntoView({ block: "end" });
    let html;
    try {
      const r = await fetch(API + "/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, history: hist.slice(-4) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || typeof j.answer !== "string") throw r.status === 429 ? (j.message || "Lots of questions right now! Please try again in a minute.")
        : r.status === 503 ? (j.message || "Ask Arogyaveda is resting just now. Please try again a little later.") : "Sorry, I couldn't answer that just now. Please try again.";
      const src = (j.sources || []).filter(s => s && posts.some(p => p.id === s.id));
      const link = n => { const s = src.find(x => +x.n === +n); return s ? `<a href="#/post/${esc(s.id)}" title="${esc(s.title || "")}">[${n}]</a>` : ""; };
      html = paras(j.answer).replace(/ ?\[(\d+)\]/g, (m, n) => link(n) && " " + link(n)) +
        (src.length ? `<ol class="chat-src">${src.map(s => `<li value="${+s.n}"><a href="#/post/${esc(s.id)}">${esc(s.title || posts.find(p => p.id === s.id).title)}</a></li>`).join("")}</ol>` : "");
      hist.push({ q: question, a: j.answer }); hist.splice(0, hist.length - 4);  // keep the last 4
      while (log.querySelectorAll(".chat-qa").length > 4) log.querySelector(".chat-qa").remove();
    } catch (err) { html = `<p class="chat-err">${esc(typeof err === "string" ? err : "Sorry, that didn't go through. Please check your connection.")}</p>`; }
    item.querySelector(".chat-a").outerHTML = `<div class="chat-a">${html}</div>`;
    f.querySelector("button").disabled = false; q.focus();
  };
}

// ---------- smart search: synonyms, simple stemming, typo tolerance; stories and tools ----------
const stem = w => {
  if (w.length > 3 && /(sh|ch|x|ss)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  return w.length > 5 && w.endsWith("ing") ? w.slice(0, -3) : w.length > 4 && w.endsWith("ed") ? w.slice(0, -2) : w;
};
const SYNONYMS = ["constipation bowel fibre fiber digestion gut stool", "bloating gas gut digestion", "acidity heartburn reflux gerd acid", "sugar diabetes glucose sweet insulin",
  "sleep insomnia rest bedtime", "anxiety stress worry calm anxious", "depression sad low mood", "protein dal paneer egg sprouts", "pcos pcod hormone periods menstrual",
  "weight obesity fat overweight", "immunity cold infection immune", "thyroid hypothyroid hormone", "heart cholesterol cardiac", "bp hypertension salt sodium pressure",
  "iron anaemia anemia haemoglobin", "calcium bone bones", "millet ragi jowar bajra", "probiotic curd yogurt buttermilk fermented", "breakfast morning idli dosa poha upma",
  "snack craving cravings", "water hydration thirst", "skin acne glow", "hair hairfall", "energy tired fatigue tiredness", "pregnancy pregnant breastfeeding",
  "child children kids", "emotion feelings mood", "trauma healing", "mindfulness meditation breathing breath", "recipe cook cooking dish", "vegetable vegetables greens",
  "diet nutrition food eating", "brain mind mental"].map(g => g.split(" "));
const SYN = SYNONYMS.map(g => g.map(w => [stem(w), w]));
const tokens = t => String(t || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const within1 = (a, b) => {  // edit distance at most 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};
const weigh = fields => { const m = new Map(); fields.forEach(([t, wt]) => tokens(t).forEach(x => { x = stem(x); m.set(x, Math.max(m.get(x) || 0, wt)); })); return m; };
let sIndex = null;
const searchIndex = () => sIndex ||= {
  posts: posts.map(p => [p, weigh([[p.title, 5], [p.summary, 3], [p.category, 3], [(p.tags || []).join(" "), 3], [(p.ingredients || []).join(" "), 2], [p.course, 2], [p.body, 1]])]),
  tools: Object.entries(allTools()).map(([k, t]) => [[k, t], weigh([[t.name, 4], [t.blurb, 2], [t.group, 1]])]) };
function smartSearch(q) {
  const typed = Object.fromEntries(tokens(q).map(x => [stem(x), x.length])), words = Object.keys(typed); if (!words.length) return null;
  const syn = Object.fromEntries(words.map(w => [w, new Map(SYN.filter(g => g.some(([s]) => s === w)).flat().filter(([s]) => s !== w))]));
  const related = new Set();
  const rank = list => list.map(([x, m]) => {
    let total = 0; const via = [];
    for (const w of words) {
      let best = 0, viaWord = "";
      for (const [t, wt] of m) {
        const s = t === w ? 3 : (w.length >= 3 && t.startsWith(w)) || (typed[w] >= 5 && within1(t, w)) ? 2 : syn[w].has(t) ? 1 : 0;
        if (s * wt > best) { best = s * wt; viaWord = s === 1 ? syn[w].get(t) : ""; }
      }
      if (!best) return null;  // every word has to match somehow
      total += best; if (viaWord) via.push(viaWord);
    }
    via.forEach(v => related.add(v));
    return [x, total];
  }).filter(Boolean).sort((a, b) => b[1] - a[1]).map(r => r[0]);  // stable: newest first on ties
  const ix = searchIndex();
  return { posts: rank(ix.posts), tools: rank(ix.tools), related: [...related] };
}
function searchHTML(q) {
  const r = smartSearch(q);
  if (!r) return { html: grid(posts), msg: "" };
  const n = r.posts.length + r.tools.length;
  return { msg: n ? `${r.posts.length} ${r.posts.length === 1 ? "story" : "stories"}${r.tools.length ? ` and ${r.tools.length} ${r.tools.length === 1 ? "tool" : "tools"}` : ""} found.` : `No stories match "${q}".`,
    html: (r.related.length ? `<p class="search-note">Showing results for related words: ${r.related.map(esc).join(", ")}</p>` : "") +
      (r.tools.length ? `<div class="tool-grid search-tools">${r.tools.map(([k, x]) => `<a class="tool-card" href="${x.href || "#/tools/" + k}"><span class="ti"><svg class="icon"><use href="#i-${x.icon}"/></svg></span><h3>${x.name}</h3><p>${x.blurb}</p></a>`).join("")}</div>` : "") +
      (r.posts.length ? grid(r.posts) : `<p class="empty">No stories match "${esc(q)}". Try a simpler word, like "gut" or "sleep".</p>`) };
}

// ---------- food & symptom journal ----------
// Pure: entries [{ day: "YYYY-MM-DD", kind: "meal" | "symptom", value, level }] → up to 3 plain sentences, or null before 14 days of entries.
// For each food eaten on 3+ days and each symptom: its average level on the same day (and the next day) with vs without that food.
function journalPatterns(entries) {
  const days = new Set(entries.map(e => e.day)); if (days.size < 14) return null;
  const foods = {}, sym = {}, mealDays = new Set();
  for (const e of entries) {
    if (e.kind === "meal") { mealDays.add(e.day); String(e.value).replace(/^[^:,]{1,20}:/, "").split(",").map(f => f.trim().toLowerCase().replace(/\s+/g, " ")).filter(Boolean).forEach(f => (foods[f] ||= new Set()).add(e.day)); }
    else if (e.kind === "symptom" && e.level !== null && e.level !== "" && !isNaN(e.level)) { const s = (sym[String(e.value).trim().toLowerCase()] ||= {}); s[e.day] = Math.max(s[e.day] ?? 0, +e.level); }
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length, found = [];
  for (const [food, on] of Object.entries(foods)) {
    if (on.size < 3) continue;
    for (const [name, s] of Object.entries(sym)) for (const [shift, word] of [[0, "with"], [1, "after"]]) {
      const yes = [], no = [];
      for (const [d, lv] of Object.entries(s)) { const src = addDay(d, -shift); if (mealDays.has(src)) (on.has(src) ? yes : no).push(lv); }
      if (yes.length >= 2 && no.length >= 2 && Math.abs(avg(yes) - avg(no)) >= 1) found.push({ food, name, word, a: avg(yes), b: avg(no) });
    }
  }
  const best = new Map();
  found.sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).forEach(o => best.has(o.food + "|" + o.name) || best.set(o.food + "|" + o.name, o));
  return [...best.values()].slice(0, 3).map(o => `${o.name[0].toUpperCase() + o.name.slice(1)} was ${o.a > o.b ? "higher" : "lower"} on days ${o.word} ${o.food} (${o.a.toFixed(1)} vs ${o.b.toFixed(1)}).`);
}
const JOURNAL = "av-journal";
const jLoad = () => { try { return JSON.parse(localStorage.getItem(JOURNAL)) || []; } catch { return []; } };
const jSave = list => localStorage.setItem(JOURNAL, JSON.stringify(list));
const SYMPTOMS = ["Bloating", "Gas", "Acidity", "Constipation", "Loose stools", "Stomach pain", "Headache", "Tiredness", "Low mood", "Anxiety", "Skin flare"];
async function journalInit(el) {
  const today = todayIST();
  el.innerHTML = `<div class="jr-forms">
      <form class="ask jr-meal"><h3>Log a meal</h3>
        <div class="form-grid"><label>Day<input type="date" name="day" value="${today}" max="${today}" required></label>
        <label>Meal<select name="meal"><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option></select></label></div>
        <label>What you ate <small>separate foods with commas</small><input name="foods" required maxlength="300" placeholder="e.g. idli, sambar, coconut chutney"></label>
        <div><button class="btn-pill" type="submit">Add meal</button></div></form>
      <form class="ask jr-sym"><h3>Log a symptom</h3>
        <div class="form-grid"><label>Day<input type="date" name="day" value="${today}" max="${today}" required></label>
        <label>How strong? <small>0 none, 10 worst</small><input type="number" name="level" min="0" max="10" step="1" value="5" required inputmode="numeric"></label></div>
        <label>Symptom<input name="symptom" required maxlength="60" list="jr-symptoms" placeholder="e.g. Bloating"></label><datalist id="jr-symptoms">${SYMPTOMS.map(s => `<option value="${s}">`).join("")}</datalist>
        <div><button class="btn-pill" type="submit">Add symptom</button></div></form></div>
    <p class="muted-line jr-sync" role="status"></p>
    <section class="jr-pat result" aria-labelledby="jr-ph" aria-live="polite"></section>
    <h2 class="tool-group">Your entries</h2><div class="jr-list"></div>`;
  let list = jLoad(), synced = false;
  const sync = el.querySelector(".jr-sync");
  const draw = () => {
    const pats = journalPatterns(list), n = new Set(list.map(e => e.day)).size;
    el.querySelector(".jr-pat").innerHTML = `<h3 id="jr-ph">Patterns</h3>` + (pats === null ? `<p>Keep going: patterns appear after 14 days of entries. You have ${n} ${n === 1 ? "day" : "days"} so far.</p>`
      : pats.length ? `<ul>${pats.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p>No clear patterns yet. Keep logging meals and symptoms on the same days.</p>`) +
      `<p class="tool-note">These are patterns in your own notes, not a diagnosis: many things affect symptoms. If symptoms are strong, keep coming back or worry you, please see a doctor.</p>`;
    const byDay = {}; [...list].sort((a, b) => b.day.localeCompare(a.day)).forEach(e => (byDay[e.day] ||= []).push(e));
    el.querySelector(".jr-list").innerHTML = list.length ? Object.entries(byDay).slice(0, 30).map(([d, es]) => `<h3 class="jr-day">${shortDate(d)}</h3><ul class="log-list">${es.map(e =>
      `<li><span>${e.kind === "symptom" ? `${esc(e.value)} <b>${+e.level}/10</b>` : esc(e.value)}${synced && !e.sid ? ` <small>(this device only)</small>` : ""}</span><button type="button" class="link-btn" data-del="${esc(e.id)}" aria-label="Delete ${esc(e.value)}">Delete</button></li>`).join("")}</ul>`).join("")
      : `<p class="muted-line">Nothing logged yet.</p>`;
  };
  const add = async (f, e) => {
    const msgEl = sync; e.id = "l" + Date.now() + Math.random().toString(36).slice(2, 6);
    if (synced) try { const [r] = await me("/rest/v1/logs", "POST", { day: e.day, kind: e.kind, value: e.value, level: e.level }); e.sid = r.id; } catch { msgEl.textContent = "Saved on this device; it couldn't reach your account just now."; }
    list.push(e); jSave(list); draw(); f.reset(); f.day.value = today; f.querySelector("input:not([type=date])").focus();
  };
  el.querySelector(".jr-meal").onsubmit = e => { e.preventDefault(); const f = e.target, foods = f.foods.value.split(",").map(x => x.trim()).filter(Boolean).join(", ");
    if (foods && f.day.value <= today) add(f, { day: f.day.value, kind: "meal", value: `${f.meal.value}: ${foods}`.slice(0, 500), level: null }); };
  el.querySelector(".jr-sym").onsubmit = e => { e.preventDefault(); const f = e.target, lv = Math.round(+f.level.value);
    if (f.symptom.value.trim() && lv >= 0 && lv <= 10 && f.day.value <= today) add(f, { day: f.day.value, kind: "symptom", value: f.symptom.value.trim().slice(0, 60), level: lv }); };
  el.querySelector(".jr-list").onclick = async ev => {
    const b = ev.target.closest("[data-del]"); if (!b) return;
    const e = list.find(x => x.id === b.dataset.del); if (!e) return;
    if (e.sid) try { await me(`/rest/v1/logs?id=eq.${+e.sid}`, "DELETE"); } catch { return sync.textContent = "Sorry, that couldn't be deleted from your account just now."; }
    list = list.filter(x => x !== e); jSave(list); draw();
  };
  draw();
  sync.textContent = "Saved on this device only. Nothing is sent anywhere.";
  if (!session()) return;
  try {
    if (!await myRow()) return sync.textContent = "Saved on this device only: your account isn't set up for syncing yet.";
    const rows = await me("/rest/v1/logs?select=id,day,kind,value,level&kind=in.(meal,symptom)&order=day.desc&limit=2000");
    synced = true;
    list = [...rows.map(r => ({ id: "s" + r.id, sid: r.id, day: r.day, kind: r.kind, value: r.value, level: r.level })), ...list.filter(e => !e.sid)];
    jSave(list); draw(); sync.textContent = "Saved to your account, so you can see it on any device.";
  } catch { sync.textContent = "Saved on this device. Your account couldn't be reached just now."; }
}

// ---------- meal planner ----------
const MP_DIETS = [["veg", "Vegetarian"], ["egg", "Eggetarian"], ["nonveg", "Non-vegetarian"], ["vegan", "Vegan"], ["jain", "Jain"]];
const MP_GOALS = ["General healthy eating", "Lose weight gently", "Gain weight or muscle", "Better digestion", "Steady blood sugar", "More energy"];
const MP_COND = [["PCOS", "PCOS"], ["diabetes", "Diabetes"], ["thyroid", "Thyroid"], ["IBS", "IBS"], ["none", "None of these"]];
const MP_REGIONS = ["Tamil Nadu", "Kerala", "Karnataka", "Andhra Pradesh & Telangana", "North India", "West India", "East India", "Anywhere in India"];
function mealPlanPage() {
  return { title: "Meal planner · Arogyaveda", html: `<div class="wrap tool"><a class="back" href="#/tools">← All tools</a>${head("Free tool", "7-day meal planner", "A week of simple Indian meals shaped around how you eat, using my recipes where they fit.")}
    <form class="ask mp-form" id="mpf">
      <div class="form-grid"><label>How do you eat?<select name="diet">${MP_DIETS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>
      <label>Your goal<select name="goal">${MP_GOALS.map(g => `<option>${g}</option>`).join("")}</select></label>
      <label>Region<select name="region">${MP_REGIONS.map(g => `<option>${g}</option>`).join("")}</select></label></div>
      <fieldset class="mp-cond"><legend>Any of these? <small>optional</small></legend>${MP_COND.map(([v, t]) => `<label><input type="checkbox" name="conditions" value="${v}"> ${t}</label>`).join("")}</fieldset>
      <label>Anything else? <small>optional: foods you avoid, allergies, budget</small><textarea name="notes" maxlength="300" rows="3"></textarea></label>
      <p class="tool-note">Ideas for healthy adults, made with AI help: not medical advice. If you're pregnant, have a health condition or take regular medicines, check with your doctor or dietitian before changing how you eat.</p>
      <div><button class="btn-pill" type="submit">Make my plan</button></div><p class="news-msg" role="status"></p></form>
    <div id="mp-out"></div></div>`, after: mealPlanInit };
}
function mealPlanInit() {
  const f = page.querySelector("#mpf"), out = page.querySelector("#mp-out"), msg = f.querySelector(".news-msg"), btn = f.querySelector("button");
  f.onsubmit = async e => {
    e.preventDefault();
    let conditions = [...f.querySelectorAll("[name=conditions]:checked")].map(c => c.value);
    if (conditions.length > 1) conditions = conditions.filter(c => c !== "none"); if (!conditions.length) conditions = ["none"];
    const body = { diet: f.diet.value, goal: f.goal.value, conditions, region: f.region.value, notes: f.notes.value.trim() };
    btn.disabled = true; msg.textContent = "Making your plan… this can take a few seconds.";
    try {
      const r = await fetch(API + "/mealplan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !Array.isArray(j.days)) throw r.status === 429 ? (j.message || "Lots of plans are being made right now. Please try again in a few minutes.")
        : r.status === 503 ? (j.message || "The planner is resting just now. Please try again later.") : "Sorry, the plan couldn't be made just now. Please try again.";
      const dish = m => m.recipe && posts.some(p => p.id === m.recipe) ? `<a href="#/post/${esc(m.recipe)}">${esc(m.dish)}</a>` : esc(m.dish || "");
      out.innerHTML = `<section class="mp-out" aria-labelledby="mp-h"><div class="section-head"><h2 id="mp-h" tabindex="-1">Your 7-day plan</h2>
          <button type="button" class="btn-pill light mp-print"><svg class="icon" aria-hidden="true"><use href="#i-print"/></svg>Save as PDF</button></div>
        <p class="muted-line">${esc(MP_DIETS.find(d => d[0] === body.diet)[1])} · ${esc(body.goal)} · ${esc(body.region)}${conditions[0] !== "none" ? " · " + conditions.map(esc).join(", ") : ""}</p>
        <div class="mp-days">${j.days.map(d => `<article class="mp-day"><h3>${esc(d.day || "")}</h3><dl>${(d.meals || []).map(m => `<dt>${esc(m.meal || "")}</dt><dd>${dish(m)}${m.why ? `<small>${esc(m.why)}</small>` : ""}</dd>`).join("")}</dl></article>`).join("")}</div>
        ${(j.tips || []).length ? `<h3>Tips for the week</h3><ul class="mp-tips">${j.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${j.note ? `<p class="tool-note">${esc(j.note)}</p>` : ""}</section>${subBox()}`;
      const sb = out.querySelector(".sub-box"); if (sb && window.subscribeForm) subscribeForm(sb);
      out.querySelector(".mp-print").onclick = () => { document.body.classList.add("print-plan"); addEventListener("afterprint", () => document.body.classList.remove("print-plan"), { once: true }); print(); };
      msg.textContent = "Your plan is ready below."; out.querySelector("#mp-h").focus();
    } catch (err) { msg.textContent = typeof err === "string" ? err : "Sorry, that didn't go through. Please check your connection."; }
    btn.disabled = false;
  };
}

// ---------- account page ----------
function signInForm(el, note) {
  el.innerHTML = `${note ? `<p class="care">${esc(note)}</p>` : ""}
    <form class="ask" id="signin"><p>Sign in with your email: I'll send you a link, no password needed. Clients and members see their plans, progress and messages here; anyone can keep a private food & symptom journal.</p>
      <label>Email<input type="email" name="email" required maxlength="254" autocomplete="email"></label>
      <div><button class="btn-pill" type="submit">Email me a sign-in link</button></div><p class="news-msg" role="status"></p></form>`;
  const f = el.querySelector("#signin"), msg = f.querySelector(".news-msg"), btn = f.querySelector("button");
  f.onsubmit = async e => {
    e.preventDefault();
    const email = f.email.value.trim().toLowerCase(), d = dbConf(), back = location.origin + location.pathname + "#/account";
    btn.disabled = true; msg.textContent = "Sending…";
    try {
      // redirect_to also goes in the query string: that's where Supabase's auth server reads it
      const r = await fetch(d.url + "/auth/v1/otp?redirect_to=" + encodeURIComponent(back), { method: "POST", headers: { apikey: d.key, "Content-Type": "application/json" },
        body: JSON.stringify({ email, create_user: true, options: { email_redirect_to: back } }) });
      msg.textContent = r.ok ? `Check your inbox at ${email} and tap the link to sign in. It works once.` : r.status === 429 ? "Please wait a minute before asking for another link." : "Sorry, sign-in isn't available just now. Please try again later.";
    } catch { msg.textContent = "Sorry, that didn't send. Please check your connection."; }
    btn.disabled = false;
  };
}
const ACCT_TABS = { plans: "My plans", progress: "Progress", journal: "Journal", messages: "Messages", appointments: "Appointments", privacy: "Privacy" };
async function accountInit() {
  const el = page.querySelector("#acct");
  if (!dbConf()) return el.innerHTML = `<p>Accounts aren't available yet.</p>`;
  const err = sessionStorage.getItem("av-auth-err"); sessionStorage.removeItem("av-auth-err");
  if (!session()) return signInForm(el, err && "That sign-in link didn't work or has expired. Please ask for a new one.");
  let row;
  try { row = await myRow(); }
  catch (e) { return session() ? el.innerHTML = `<p>Sorry, your account couldn't load. Please try again later.</p>` : signInForm(el, "Your sign-in has expired. Please sign in again."); }
  const email = row ? row.email : session().email, tabs = row ? Object.keys(ACCT_TABS) : ["journal", "privacy"];
  el.innerHTML = `<p class="acct-who">Signed in as <b>${esc(email || "you")}</b>${row && row.name ? ` · ${esc(row.name)}` : ""}${memberOK(row) ? ` · <span class="badge-members">${esc(M().title || "Member")}</span>` : ""}</p>
    ${row ? "" : `<p class="care">Your account isn't set up yet: ${esc(herName())} adds clients and members herself. Meanwhile you can keep your food & symptom journal on this device.</p>`}
    <div class="reset-tabs acct-tabs" role="group" aria-label="Account sections">${tabs.map(t => `<button type="button" data-tab="${t}">${ACCT_TABS[t]}</button>`).join("")}</div>
    <div class="acct-pane" tabindex="-1"></div>`;
  const pane = el.querySelector(".acct-pane");
  const show = async (t, focus) => {
    pressOn(el, "data-tab", t); sessionStorage.setItem("av-acct-tab", t);
    pane.innerHTML = `<p class="muted-line">Loading…</p>`;
    try { await ACCT[t](pane, row, email); } catch { pane.innerHTML = `<p>Sorry, this couldn't load. Please try again later.</p>`; }
    if (focus) pane.focus();
  };
  el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => show(b.dataset.tab, true));
  const last = sessionStorage.getItem("av-acct-tab"); show(tabs.includes(last) ? last : tabs[0]);
}
const weightChart = rows => {
  const w = rows.filter(r => r.kind === "weight" && +r.value > 0).sort((a, b) => a.day.localeCompare(b.day)).slice(-30); if (w.length < 2) return "";
  const v = w.map(r => +r.value), lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = w.map((r, i) => [10 + i * 300 / (w.length - 1), 90 - (+r.value - lo) / span * 70]);
  return `<figure class="pg-chart"><svg viewBox="0 0 320 110" role="img" aria-label="Weight from ${v[0]} kg on ${shortDate(w[0].day)} to ${v[v.length - 1]} kg on ${shortDate(w[w.length - 1].day)}">
    <polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")}"/>${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join("")}
    <text x="10" y="106">${v[0]} kg</text><text x="310" y="106" text-anchor="end">${v[v.length - 1]} kg</text></svg><figcaption>Weight, last ${w.length} entries</figcaption></figure>`;
};
const ACCT = {
  async plans(el) {
    const rows = await me("/rest/v1/plans?select=id,title,body,created_at&order=created_at.desc");
    el.innerHTML = rows.length ? rows.map((p, i) => `<details class="plan"${i ? "" : " open"}><summary><b>${esc(p.title)}</b> <small>${dateOf(p.created_at)}</small></summary><div class="plan-body">${paras(p.body)}</div></details>`).join("")
      : `<p class="muted-line">No plans yet. When ${esc(herName())} writes one for you, it appears here.</p>`;
  },
  async progress(el) {
    const today = todayIST();
    el.innerHTML = `<form class="ask pg-form"><div class="form-grid">
        <label>What to log<select name="kind"><option value="weight">Weight</option><option value="mood">Mood</option><option value="symptom">Symptom</option><option value="note">Note</option></select></label>
        <label>Day<input type="date" name="day" value="${today}" max="${today}" required></label>
        <label class="pg-val"><span>Weight in kg</span><input name="value" required maxlength="200"></label>
        <label class="pg-lv" hidden>How strong? <small>0–10</small><input type="number" name="level" min="0" max="10" step="1" inputmode="numeric"></label></div>
        <div><button class="btn-pill" type="submit">Save</button></div><p class="news-msg" role="status"></p></form><div class="pg-list" aria-live="polite"></div>`;
    const f = el.querySelector("form"), msg = f.querySelector(".news-msg"), list = el.querySelector(".pg-list");
    const LABEL = { weight: ["Weight in kg", "e.g. 62.5", "decimal"], mood: ["How you feel", "e.g. calm, tired", "text"], symptom: ["Symptom", "e.g. bloating", "text"], note: ["Note", "anything you'd like her to know", "text"] };
    const kind = () => { const k = f.kind.value, [l, ph, im] = LABEL[k]; f.querySelector(".pg-val span").textContent = l; f.value.placeholder = ph; f.value.inputMode = im;
      const lv = f.querySelector(".pg-lv"); lv.hidden = !["mood", "symptom"].includes(k); f.level.required = !lv.hidden; };
    f.kind.onchange = kind; kind();
    const load = async () => {
      const rows = await me("/rest/v1/logs?select=id,day,kind,value,level&kind=in.(weight,mood,symptom,note)&order=day.desc,id.desc&limit=200");
      list.innerHTML = weightChart(rows) + (rows.length ? `<ul class="log-list">${rows.slice(0, 40).map(r => `<li><span><small>${shortDate(r.day)} · ${esc(r.kind)}</small> ${esc(r.value)}${r.kind === "weight" ? " kg" : ""}${r.level !== null ? ` <b>${+r.level}/10</b>` : ""}</span>
        <button type="button" class="link-btn" data-del="${+r.id}" aria-label="Delete this ${esc(r.kind)} entry">Delete</button></li>`).join("")}</ul>` : `<p class="muted-line">Nothing logged yet.</p>`);
    };
    list.onclick = async e => { const b = e.target.closest("[data-del]"); if (!b) return; b.disabled = true;
      try { await me(`/rest/v1/logs?id=eq.${+b.dataset.del}`, "DELETE"); await load(); } catch { b.disabled = false; msg.textContent = "Sorry, that couldn't be deleted just now."; } };
    f.onsubmit = async e => {
      e.preventDefault();
      const k = f.kind.value, v = f.value.value.trim(), lv = f.level.value === "" ? null : Math.round(+f.level.value);
      if (k === "weight" && !(+v >= 20 && +v <= 300)) return msg.textContent = "Please enter your weight in kg, for example 62.5.";
      if (!v || f.day.value > today) return msg.textContent = "Please fill this in.";
      f.querySelector("button").disabled = true; msg.textContent = "Saving…";
      try { await me("/rest/v1/logs", "POST", { day: f.day.value, kind: k, value: k === "weight" ? String(+v) : v.slice(0, 500), level: ["mood", "symptom"].includes(k) ? lv : null });
        f.value.value = ""; f.level.value = ""; msg.textContent = "Saved."; await load(); }
      catch { msg.textContent = "Sorry, that didn't save. Please try again."; }
      f.querySelector("button").disabled = false;
    };
    await load();
  },
  journal(el) { el.innerHTML = `<p>Your food & symptom journal. It's also at <a href="#/journal-log">My food & symptom journal</a> in the tools.</p><div class="jr"></div>`; return journalInit(el.querySelector(".jr")); },
  async messages(el, row) {
    el.innerHTML = `<ol class="thread" aria-live="polite"></ol><form class="ask msg-form"><label>Message to ${esc(herName())}<textarea name="body" required maxlength="5000" rows="4"></textarea></label>
      <p class="tool-note">For anything urgent or an emergency, please call a doctor or 112, not a message.</p><div><button class="btn-pill" type="submit">Send</button></div><p class="news-msg" role="status"></p></form>`;
    const th = el.querySelector(".thread"), f = el.querySelector("form"), msg = f.querySelector(".news-msg");
    const load = async () => { const rows = await me("/rest/v1/messages?select=id,body,from_admin,created_at&order=created_at");
      th.innerHTML = rows.length ? rows.map(m => `<li class="${m.from_admin ? "from-her" : "from-me"}"><p class="cm-by"><b>${m.from_admin ? esc(herName()) : "You"}</b> · <time datetime="${esc(m.created_at)}">${dateOf(m.created_at)}</time></p>${paras(m.body)}</li>`).join("")
        : `<li class="muted-line">No messages yet. Say hello!</li>`; };
    f.onsubmit = async e => {
      e.preventDefault(); const body = f.body.value.trim(); if (!body) return;
      f.querySelector("button").disabled = true; msg.textContent = "Sending…";
      try { await me("/rest/v1/messages", "POST", { email: row.email.toLowerCase(), body }); f.reset(); msg.textContent = "Sent."; await load(); }
      catch { msg.textContent = "Sorry, that didn't send. Please try again."; }
      f.querySelector("button").disabled = false;
    };
    await load();
  },
  async appointments(el) {
    const rows = await me("/rest/v1/bookings?select=id,service,preferred,status,created_at&order=created_at.desc");
    const ST = { new: "Requested", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };
    el.innerHTML = (rows.length ? `<ul class="log-list">${rows.map(b => `<li><span><b>${esc(b.service || "Consultation")}</b>${b.preferred ? ` · ${esc(b.preferred)}` : ""}<br><small>Asked on ${dateOf(b.created_at)}</small></span><span class="status st-${esc(b.status)}">${ST[b.status] || esc(b.status)}</span></li>`).join("")}</ul>`
      : `<p class="muted-line">No bookings with this email yet.</p>`) + (bookable() ? `<p><a class="btn-pill" href="#/book">Book a consultation</a></p>` : "");
  },
  privacy(el, row) {
    el.innerHTML = `<h3>What's stored about you</h3><ul>
        <li>Your email address, so you can sign in${row ? ", and the name and membership details " + esc(herName()) + " added" : ""}.</li>
        ${row ? `<li>Plans she wrote for you, your progress entries and journal, your messages, and bookings made with this email.</li>` : `<li>Bookings or newsletter sign-ups made with this email, if any. Your journal stays on this device.</li>`}
        <li>Only you and ${esc(herName())} can read them.</li></ul>
      ${row ? `<div class="ask rem"><h3>Reminder emails</h3><label class="switch"><input type="checkbox" role="switch" id="rem"${row.reminders !== false ? " checked" : ""}> A gentle email when I haven't logged anything for a few days</label><p class="news-msg" role="status"></p></div>` : ""}
      <form class="ask del-form"><h3>Delete my data</h3><p>This removes everything above, your newsletter subscription and your sign-in, and clears the journal on this device. It can't be undone.</p>
        <label>Type DELETE to confirm<input name="confirm" autocomplete="off" required></label>
        <div><button class="btn-pill danger" type="submit">Delete my data</button></div><p class="news-msg" role="status"></p></form>
      <p><button type="button" class="btn-pill light" id="signout">Sign out</button></p>`;
    el.querySelector("#signout").onclick = () => { signOut(); route(); };
    const rem = el.querySelector("#rem");
    if (rem) rem.onchange = async () => { const on = rem.checked, m = el.querySelector(".rem .news-msg"); rem.disabled = true; m.textContent = "Saving…";
      try { await me("/rest/v1/rpc/set_reminders", "POST", { on_: on }); row.reminders = on; m.textContent = on ? "Reminder emails are on." : "Reminder emails are off."; }
      catch { rem.checked = !on; m.textContent = "Sorry, that didn't save. Please try again."; }
      rem.disabled = false; };
    const f = el.querySelector(".del-form"), msg = f.querySelector(".news-msg");
    f.onsubmit = async e => {
      e.preventDefault();
      if (f.confirm.value.trim() !== "DELETE") return msg.textContent = "Please type DELETE in capital letters to confirm.";
      f.querySelector("button").disabled = true; msg.textContent = "Deleting…";
      try { await me("/rest/v1/rpc/delete_my_data", "POST", {}); localStorage.removeItem(JOURNAL); signOut();
        page.querySelector("#acct").innerHTML = `<div class="result" tabindex="-1"><h3>Your data is deleted</h3><p>Everything stored about you has been removed, and you're signed out. Thank you for being here.</p></div>`;
        page.querySelector("#acct .result").focus(); }
      catch { f.querySelector("button").disabled = false; msg.textContent = "Sorry, that didn't work. Please try again, or email her to have your data removed."; }
    };
  } };

// ---------- pages: account, journal log, meal plan, join, course ----------
Object.assign(EXTRA, {
  account: () => ({ title: "My account · Arogyaveda", html: `<div class="wrap narrow acct">${head("Your space", "My account", "")}<div id="acct"><p class="muted-line">One moment…</p></div></div>`, after: accountInit }),
  "journal-log": () => ({ title: "My food & symptom journal · Arogyaveda", html: `<div class="wrap tool"><a class="back" href="#/tools">← All tools</a>${head("Free tool", "My food & symptom journal", "Note what you eat and how you feel. After two weeks, it looks for gentle patterns.")}<div id="jr"></div></div>`,
    after: () => journalInit(page.querySelector("#jr")) }),
  "meal-plan": mealPlanPage,
  join() {
    const m = M(), pay = /^https:\/\//.test(m.payLink || "") ? m.payLink : "", cs = courses();
    return { title: (m.title || "Membership") + " · Arogyaveda", html: `<div class="wrap narrow">${head("Membership", esc(m.title || "Membership"), m.on ? "" : "Membership isn't open yet. Subscribe to hear when it is.")}
      ${m.on ? `<div class="join-box">${m.price ? `<p class="join-price">${esc(m.price)}</p>` : ""}
        ${(m.perks || []).length ? `<ul class="join-perks">${m.perks.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${pay ? `<p><a class="btn-pill" href="${esc(pay)}" target="_blank" rel="noopener">Join and pay</a></p>` : ""}
        <p class="tool-note">After paying, sign in with the same email: I'll switch on your membership within a day.</p>
        <p><a class="more" href="#/account">Already a member? Sign in</a></p></div>` : subBox()}
      ${cs.length ? `<h2 class="tool-group">Courses for members</h2><div class="series-row">${cs.map(c => `<a class="series-card" href="#/course/${slugify(c)}"><span class="kicker">${courseList(c).length} lessons</span><h3>${esc(c)}</h3></a>`).join("")}</div>` : ""}</div>`,
      after() { const sb = page.querySelector(".sub-box"); if (sb && window.subscribeForm) subscribeForm(sb); } };
  },
  course(slug) {
    const name = courses().find(c => slugify(c) === slug); if (!name) return null;
    const list = courseList(name);
    return { title: name + " · Arogyaveda", html: `<div class="wrap narrow">${head("Course", esc(name), `${list.length} lessons for members, one new lesson a day.`)}
      <p class="course-status muted-line" role="status"></p>
      <ol class="course-list">${list.map(p => `<li data-lesson="${+p.lesson || 1}"><span class="kicker">Lesson ${+p.lesson || ""}</span> <a href="#/post/${esc(p.id)}">${esc(p.title)}</a> <small class="lock"></small></li>`).join("")}</ol>
      <aside class="members-box course-join"><p>${M().on ? `Courses come with ${esc(M().title || "membership")}.` : "Courses are for members."}</p><p class="mb-act">${M().on ? `<a class="btn-pill" href="#/join">Join</a>` : ""}<a class="btn-pill light" href="#/account">Sign in</a></p></aside></div>`,
      async after() {
        if (!session()) return;
        const st = page.querySelector(".course-status");
        try {
          const [row, admin] = await Promise.all([myRow(), isAdmin()]);
          if (!admin && !memberOK(row)) return st.textContent = "Your account doesn't include membership yet.";
          page.querySelector(".course-join").remove();
          if (admin) return st.textContent = "You can see every lesson.";
          const today = todayIST();
          page.querySelectorAll(".course-list li").forEach(li => { const open = lessonOpens(row, li.dataset.lesson);
            if (open > today) { const a = li.querySelector("a"); a.replaceWith(Object.assign(document.createElement("span"), { textContent: a.textContent, className: "locked" })); li.querySelector(".lock").textContent = "Opens " + shortDate(open); } });
          st.textContent = `You're on day ${Math.round((Date.parse(today) - Date.parse(istDay(row.created_at))) / 864e5) + 1} of your membership.`;
        } catch {}
      } };
  } });

// Sign in, WhatsApp channel and the chat bubble, added once the page script has read settings.
function readerNav() {
  if (dbConf()) {
    const label = session() ? "My account" : "Sign in", li = document.createElement("li");
    li.innerHTML = `<a href="#/account">${label}</a>`; document.querySelector("nav ul").append(li);
    const ask = document.querySelector('footer a[href="#/ask"]'); if (ask) ask.closest("li").insertAdjacentHTML("afterend", `<li><a href="#/account">${label}</a></li>`);
  }
  if (waChannel()) document.querySelector(".reach").insertAdjacentHTML("beforeend", `<li><svg class="icon"><use href="#i-whatsapp"/></svg><a href="${esc(waChannel())}" target="_blank" rel="noopener">Join on WhatsApp</a></li>`);
  if ((S.chat || {}).on) chatInit();
}

// Booking link in the menu and footer, only once she turns on consultations or sets a booking link.
const bookable = () => !!(S.consult || {}).on || /^https:\/\//.test(S.booking || "");
function bookingNav() {
  if (!bookable()) return;
  const li = document.createElement("li"); li.innerHTML = `<a href="#/book">Book</a>`;
  document.querySelector("nav ul").append(li);
  document.querySelectorAll(".book-link").forEach(e => e.hidden = false);
}

// ====================== round three: nutrition panel, thali check, seasons, challenges, story mode, install, testimonials ======================

// ---------- nutrition per serving (an estimate she reviewed in the console) ----------
const DAILY = { protein: ["Protein", 50, "g"], fibre: ["Fibre", 30, "g"], iron: ["Iron", 18, "mg"], calcium: ["Calcium", 1000, "mg"] };  // rough adult daily needs
function nutritionBox(n) {
  const v = k => n && n[k] !== null && n[k] !== "" && isFinite(n[k]) && +n[k] >= 0 ? Math.round(+n[k] * 10) / 10 : null;
  if (!n || typeof n !== "object" || [...Object.keys(DAILY), "kcal", "carbs", "fat"].every(k => v(k) === null)) return "";
  const plain = [["Energy", v("kcal"), "kcal"], ["Carbs", v("carbs"), "g"], ["Fat", v("fat"), "g"]].filter(x => x[1] !== null);
  const bars = Object.entries(DAILY).filter(([k]) => v(k) !== null).map(([k, [name, need, u]]) => [name, v(k), u, Math.round(v(k) / need * 100)]);
  return `<section class="nutri" aria-labelledby="nu-h"><h3 id="nu-h">Nutrition per ${esc(n.per || "serving")} <small>(estimate)</small></h3>
    ${plain.length ? `<ul class="nutri-plain">${plain.map(([k, x, u]) => `<li>${k} <b>${x} ${u}</b></li>`).join("")}</ul>` : ""}
    ${bars.length ? `<ul class="nutri-bars">${bars.map(([k, x, u, pc]) => `<li><span>${k} <b>${x} ${u}</b></span><span class="bar" role="img" aria-label="${pc}% of a day's needs"><i style="width:${Math.min(100, pc)}%"></i></span><small>${pc}%</small></li>`).join("")}</ul>
      <p class="tool-note">% of a day's needs, roughly, for an adult (protein 50 g, fibre 30 g, iron 18 mg, calcium 1,000 mg). Values are approximate.</p>` : ""}</section>`;
}

// ---------- "What's in my thali?": a photo of the plate, checked by the server's AI ----------
Object.assign(LINK_TOOLS, { "plate-check": { name: "What's in my thali?", icon: "recipe", group: "Food & nutrition", href: "#/plate-check", blurb: "Take a photo of your meal for a gentle balance check." } });
// Made smaller on the device (longest side 1024 px, JPEG): base64 without the data: prefix, under 2 MB.
function shrinkPhoto(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onerror = () => { URL.revokeObjectURL(url); fail("That file doesn't look like a photo. Please try another one."); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const s = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let q = 0.8, d = c.toDataURL("image/jpeg", q);
      while (d.length > 2.7e6 && q > 0.4) d = c.toDataURL("image/jpeg", q -= 0.2);
      ok(d);
    };
    img.src = url;
  });
}
const LEVEL = { low: "Low", ok: "About right", high: "High" };
function plateCheckPage() {
  return { title: "What's in my thali? · Arogyaveda", html: `<div class="wrap tool"><a class="back" href="#/tools">← All tools</a>${head("Free tool", "What's in my thali?", "Take a photo of your meal from above and get a gentle check of its balance.")}
    <div class="pc-pick"><label class="btn-pill pc-file"><input type="file" accept="image/*" capture="environment" class="sr"><svg class="icon" aria-hidden="true"><use href="#i-plus"/></svg>Take a photo</label>
      <label class="btn-pill light pc-file"><input type="file" accept="image/*" class="sr">Choose a photo</label></div>
    <p class="tool-note">Your photo is made smaller on your device and sent only to this site's server, which uses an AI service to look at it. It isn't added to the site. Please keep faces out of the shot.</p>
    <div class="pc-shot"></div><p class="pc-msg" role="status" aria-live="polite"></p><div id="pc-out"></div>
    <p class="pc-more"><a class="more" href="#/tools/plate">Build a balanced plate yourself</a>${bookable() ? ` · <a class="more" href="#/book">Book a consultation</a>` : ""}</p></div>`, after: plateCheckInit };
}
function plateCheckInit() {
  const msg = page.querySelector(".pc-msg"), out = page.querySelector("#pc-out"), shot = page.querySelector(".pc-shot"), inputs = page.querySelectorAll(".pc-file input");
  inputs.forEach(inp => inp.onchange = async () => {
    const file = inp.files[0]; inp.value = ""; if (!file) return;
    inputs.forEach(i => i.disabled = true); out.innerHTML = ""; msg.textContent = "Getting your photo ready…";
    try {
      const data = await shrinkPhoto(file);
      shot.innerHTML = `<img src="${data}" alt="Your meal photo">`;
      msg.textContent = "Looking at your plate… this can take a few seconds.";
      const r = await fetch(API + "/platecheck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: data.slice(data.indexOf(",") + 1) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.balance) throw r.status === 429 ? (j.message || "You've checked a few plates this hour. Please try again a little later.")
        : r.status === 503 ? (j.message || "The thali check is resting just now. Please try again later.")
        : r.status === 413 ? "That photo is too large. Please try another one." : "Sorry, the photo couldn't be checked just now. Please try again.";
      const list = a => (Array.isArray(a) ? a : []).filter(x => typeof x === "string" && x.trim());
      out.innerHTML = `<section class="result pc-res" aria-labelledby="pc-h"><h2 id="pc-h" tabindex="-1">Your plate</h2>
        ${list(j.items).length ? `<ul class="pc-items">${list(j.items).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <h3>Balance</h3><ul class="pc-meters">${[["protein", "Protein"], ["fibre", "Fibre"], ["vegetables", "Vegetables"], ["carbs", "Carbs"], ["fats", "Fats"]].map(([k, name]) => {
          const lv = LEVEL[j.balance[k]] ? j.balance[k] : "";
          return `<li class="lv-${lv || "none"}"><span>${name}</span><span class="pc-scale" aria-hidden="true"><i></i><i></i><i></i></span><b>${lv ? LEVEL[lv] : "Not sure"}</b></li>`; }).join("")}</ul>
        ${list(j.good).length ? `<h3>What's good</h3><ul>${list(j.good).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${list(j.try).length ? `<h3>Try this</h3><ul>${list(j.try).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${j.note ? `<p>${esc(j.note)}</p>` : ""}
        <p class="tool-note">${esc(j.disclaimer || "A rough guess from one photo, not medical advice. Portions and hidden ingredients are hard to see.")}</p></section>`;
      msg.textContent = "Done. Your results are below."; out.querySelector("#pc-h").focus();
    } catch (err) { msg.textContent = typeof err === "string" ? err : "Sorry, that didn't go through. Please check your connection."; }
    inputs.forEach(i => i.disabled = false);
  });
}

// ---------- seasonal home strip: a built-in calendar of Indian seasons and festivals (IST) ----------
// [dates, title, text, tag words]. dates: "MM-DD" ranges repeat every year; festivals that move get "YYYY-MM-DD" ranges per year.
// Ramadan and Onam dates are approximate (they follow the moon and the Malayalam calendar). The shortest matching range wins.
const SEASONS = [
  [[["01-10", "01-17"]], "Pongal & Makar Sankranti", "Harvest season: enjoy pongal, til and jaggery sweets, and fresh sugarcane, with a little extra moong dal and vegetables alongside.", "pongal sankranti millet rice jaggery sesame til harvest"],
  [[["12-01", "02-28"]], "Winter immunity", "Warm soups, amla, ginger, turmeric and seasonal greens help you through the cold months.", "winter immunity immune cold soup amla ginger turmeric greens"],
  [[["2026-02-12", "2026-02-16"], ["2027-03-03", "2027-03-07"]], "Maha Shivaratri fasting", "Fasting for Shivaratri? Fruit, milk, curd, makhana and sabudana with peanuts keep you going; sip water through the day.", "fasting fast vrat fruit milk makhana sabudana"],
  [[["2026-02-18", "2026-03-21"], ["2027-02-08", "2027-03-11"]], "Eating well during Ramadan", "During Ramadan, a slow suhoor with protein and fibre, and an iftar that starts with dates and water, keep energy steady.", "ramadan fasting fast dates hydration water protein"],
  [[["2026-03-01", "2026-03-05"], ["2027-03-19", "2027-03-23"]], "Holi", "Enjoy gujiya and thandai, then balance them with buttermilk, fruit and a simple dal-rice meal.", "holi sweet sugar festival buttermilk"],
  [[["04-05", "04-07"]], "World Health Day", "7 April: one small habit, like a daily walk or an extra vegetable, is a good place to start.", "health habit walk vegetable"],
  [[["04-12", "04-15"]], "Tamil New Year, Vishu & Baisakhi", "A new year: mango pachadi's six tastes are a lovely reminder to eat a little of everything.", "tamil puthandu vishu new year mango tradition"],
  [[["04-01", "06-30"]], "Summer cooling foods", "Buttermilk, curd rice, tender coconut, cucumber, watermelon and sattu keep you cool and hydrated.", "summer heat cooling hydration water buttermilk curd coconut cucumber"],
  [[["06-19", "06-21"]], "International Yoga Day", "21 June: gentle movement and slow breathing are good for the gut and the mind.", "yoga breathing breath stress calm mind"],
  [[["07-01", "09-30"]], "Monsoon gut care", "Rainy days are hard on the gut: eat freshly cooked food, boil your water and lean on ginger, pepper and curd.", "monsoon rain gut digestion infection ginger probiotic curd"],
  [[["2026-08-20", "2026-08-27"], ["2027-09-06", "2027-09-13"]], "Onam", "Sadya season: a banana-leaf feast full of vegetables, with payasam to finish. Enjoy every bit.", "onam sadya kerala banana vegetable coconut"],
  [[["09-01", "09-07"]], "National Nutrition Week", "1 to 7 September: a week to look at your plate. Half vegetables and fruit is a simple goal.", "nutrition plate balanced protein fibre"],
  [[["2026-09-11", "2026-09-15"], ["2027-09-01", "2027-09-05"]], "Ganesh Chaturthi", "Modak time! Steamed modaks with jaggery and coconut are lighter than fried sweets.", "ganesh modak sweet jaggery coconut festival"],
  [[["2026-10-11", "2026-10-20"], ["2027-09-30", "2027-10-09"]], "Navratri fasting", "Fasting for Navratri? Kuttu, rajgira, samak rice, fruit, curd and makhana keep you nourished.", "navratri fasting fast vrat millet curd fruit makhana"],
  [[["10-08", "10-10"]], "World Mental Health Day", "10 October: food and mood are linked. Be gentle with yourself, and reach out if you're struggling.", "mental health mind mood stress anxiety emotion"],
  [[["10-14", "10-16"]], "World Food Day", "16 October: cook something traditional from your region and waste a little less.", "food tradition recipe millet"],
  [[["10-01", "11-30"]], "Festive season", "Weeks of celebrations: enjoy the sweets, keep meals simple in between, and keep walking.", "festival sweet sugar balance"],
  [[["2026-11-01", "2026-11-10"], ["2027-10-22", "2027-10-31"]], "Diwali, sweetly balanced", "Enjoy your favourite sweets in small portions, choose baked or roasted snacks, and keep up the dal and vegetables.", "diwali sweet sugar festival snack balance"],
  [[["11-12", "11-14"]], "World Diabetes Day", "14 November: millets, dals, vegetables and regular walks help keep blood sugar steady.", "diabetes sugar glucose millet fibre"],
  [[["12-20", "01-01"]], "Christmas & New Year", "Plum cake and celebrations: enjoy them, and start the new year with one small, kind food goal.", "christmas cake new year sweet goal habit"]];
const mdSpan = (a, b) => { const d = (x, y) => Date.parse((x.length === 5 ? "2026-" + x : x) + "T00:00Z") - Date.parse((y.length === 5 ? "2026-" + y : y) + "T00:00Z"); const n = d(b, a); return n < 0 ? n + 365 * 864e5 : n; };
const inSpan = (t, [a, b]) => a.length === 10 ? t >= a && t <= b : a <= b ? t.slice(5) >= a && t.slice(5) <= b : t.slice(5) >= a || t.slice(5) <= b;
function seasonNow(t = todayIST()) {
  const o = (S.season || {}).override;
  if (o && o.title) return { title: o.title, text: o.text || "", tags: String(o.tag || o.tags || "") };
  if ((S.season || {}).auto === false) return null;
  const hits = SEASONS.flatMap(([dates, title, text, tags]) => dates.filter(r => inSpan(t, r)).map(r => ({ title, text, tags, span: mdSpan(...r) })));
  return hits.sort((a, b) => a.span - b.span)[0] || null;
}
function seasonStrip() {
  const s = seasonNow(); if (!s) return "";
  const want = new Set(tokens(s.tags).map(stem));
  const pick = want.size ? posts.map(p => [p, new Set([p.title, p.summary, p.category, ...(p.tags || [])].flatMap(tokens).map(stem))])
    .map(([p, have]) => [p, [...want].filter(w => have.has(w)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) : [];
  return `<section class="season" aria-labelledby="ssn-h"><div><span class="kicker">In season</span><h2 id="ssn-h">${esc(s.title)}</h2>${s.text ? `<p>${esc(s.text)}</p>` : ""}</div>
    ${pick.length ? `<div class="season-row">${pick.map(p => `<a href="#/post/${esc(p.id)}"><span class="kicker">${esc(p.category)}</span>${esc(p.title)}</a>`).join("")}</div>` : ""}</section>`;
}

// ---------- reset challenges with streaks (they extend the 7-day resets; progress stays on this device) ----------
const challengesOn = () => S.challenges !== false;
const MINDFUL = ["Before your first meal, take three slow breaths.", "Eat one meal without your phone or TV.", "Put your spoon or hand down between bites for one meal.",
  "Before eating, rate your hunger from 1 to 10.", "Chew each bite of one meal 15 to 20 times.", "Sit down to eat everything today, snacks too, from a plate.",
  "Notice the colours, smells and textures of one meal.", "Stop when you feel about 80% full, and notice how that feels.", "Drink a glass of water before a meal and see how your hunger changes.",
  "Eat one meal with your other hand. It slows you down.", "Before a snack, ask: am I hungry, bored, tired or stressed?", "Take 20 minutes over one meal: use a timer.",
  "Silently thank whoever grew, cooked or served your food today.", "Look back on the week: which meal felt best, and why?", "Eat one fruit slowly, noticing every taste.",
  "When a craving comes, wait 10 minutes and breathe. Then decide.", "Share a meal with family or a friend and talk about the food.", "Notice how you feel an hour after lunch: light, heavy or sleepy?",
  "Plan tomorrow's meals so you're not choosing in a rush.", "Cook or help cook one meal, and taste as you go.", "Write down three things that changed in how you eat over these three weeks."];
const CHALLENGES = { gut: ["7-day gut reset", ...RESETS.gut.slice(1)], sugar: ["7-day sugar reset", ...RESETS.sugar.slice(1)], sleep: ["7-day sleep reset", ...RESETS.sleep.slice(1)],
  mindful: ["21-day mindful eating", "Slow down and enjoy your food, one small practice a day.", MINDFUL] };
const chLoad = k => { try { return { done: 0, streak: 0, best: 0, last: null, finished: null, ...JSON.parse(localStorage.getItem("av-challenge-" + k)) }; } catch { return { done: 0, streak: 0, best: 0, last: null, finished: null }; } };
// Pure: one check-in on day t (IST). A missed day resets the streak; days done are kept.
function chCheckIn(st, t, total) {
  if (st.finished || st.last === t) return st;
  const streak = st.last === addDay(t, -1) ? st.streak + 1 : 1, done = Math.min(total, st.done + 1);
  return { ...st, done, streak, best: Math.max(st.best, streak), last: t, finished: done >= total ? t : null };
}
function challengesPage() {
  return { title: "Reset challenges · Arogyaveda", html: `<div class="wrap tool"><a class="back" href="#/tools">← All tools</a>${head("Free tool", "Reset challenges", "One small task a day. Check in daily to build your streak; finish for a certificate. Saved on this device only.")}
    <div class="reset-tabs" role="group" aria-label="Challenge">${Object.entries(CHALLENGES).map(([k, c]) => `<button type="button" data-ch="${k}">${c[0]}</button>`).join("")}</div>
    <div id="ch"></div></div>`, after: challengesInit };
}
function challengesInit() {
  const el = page.querySelector("#ch");
  const show = (k, say) => {
    const [name, intro, tasks] = CHALLENGES[k], st = chLoad(k), t = todayIST(), n = tasks.length;
    pressOn(page, "data-ch", k); localStorage.setItem("av-challenge", k);
    const missed = st.last && !st.finished && st.last < addDay(t, -1), today = st.last === t;
    el.innerHTML = `<h2>${name}</h2><p>${intro}</p>
      <div class="ch-stats"><p><b>${st.done}</b> of ${n} days done</p><p><b>${today || st.last === addDay(t, -1) || st.finished ? st.streak : 0}</b>-day streak</p><p>Best <b>${st.best}</b></p></div>
      <div class="bar" role="img" aria-label="${st.done} of ${n} days done"><i style="width:${st.done / n * 100}%"></i></div>
      <p class="ch-msg" role="status" tabindex="-1">${say || ""}</p>
      ${missed ? `<p class="care">You missed a day, so your streak starts again. Your progress is kept: carry on with day ${st.done + 1}.</p>` : ""}
      ${st.finished ? `<section class="result ch-cert" aria-labelledby="cert-h"><h3 id="cert-h" tabindex="-1">You did it!</h3><p>You finished the ${name} on ${shortDate(st.finished)}. Here's your certificate.</p>
          <label class="cert-name">Your name for the certificate<input maxlength="40" autocomplete="name" value="${esc(localStorage.getItem("av-cert-name") || "")}"></label>
          <canvas width="1200" height="850" role="img" aria-label="Certificate of completion"></canvas>
          <div class="tool-actions"><button type="button" class="btn-pill" data-cert="dl">Download</button>${navigator.canShare ? `<button type="button" class="btn-pill light" data-cert="share">Share</button>` : ""}</div></section>`
        : today ? `<div class="result ch-today"><p><b>Day ${st.done} done.</b> Lovely work. Come back tomorrow for day ${st.done + 1}.</p></div>`
        : `<div class="result ch-today"><p class="kicker">Today · Day ${st.done + 1}</p><p class="ch-task">${tasks[st.done]}</p><button type="button" class="btn-pill" data-checkin>I did it today</button></div>`}
      <ol class="days ch-days">${tasks.map((d, i) => `<li class="${i < st.done ? "done" : ""}"><b>Day ${i + 1}.</b> ${d}${i < st.done ? ` <span class="sr">(done)</span>` : ""}</li>`).join("")}</ol>
      <div class="tool-actions"><button type="button" class="btn-pill light" data-print>Print this plan</button><button type="button" class="btn-pill light" data-restart>Start again</button></div>`;
    const ci = el.querySelector("[data-checkin]");
    if (ci) ci.onclick = () => { const nx = chCheckIn(chLoad(k), todayIST(), n); localStorage.setItem("av-challenge-" + k, JSON.stringify(nx));
      show(k, nx.finished ? "Challenge complete!" : `Checked in. ${nx.streak}-day streak!`); el.querySelector(nx.finished ? "#cert-h" : ".ch-msg").focus(); };
    el.querySelector("[data-restart]").onclick = () => { if (confirm(`Start the ${name} again from day 1?`)) { localStorage.removeItem("av-challenge-" + k); show(k, "Started again from day 1."); } };
    if (st.finished) certInit(el.querySelector(".ch-cert"), name, st.finished);
  };
  page.querySelectorAll("[data-ch]").forEach(b => b.onclick = () => show(b.dataset.ch));
  show(CHALLENGES[localStorage.getItem("av-challenge")] ? localStorage.getItem("av-challenge") : "gut");
}
function certInit(box, challenge, day) {
  const cv = box.querySelector("canvas"), name = box.querySelector("input"), x = cv.getContext("2d"), logo = new Image();
  const draw = () => {
    const W = 1200, H = 850, who = name.value.trim() || "Your name";
    x.fillStyle = "#faf8f4"; x.fillRect(0, 0, W, H);
    x.strokeStyle = "#1f3d2f"; x.lineWidth = 14; x.strokeRect(28, 28, W - 56, H - 56);
    x.strokeStyle = "#a8844f"; x.lineWidth = 2; x.strokeRect(54, 54, W - 108, H - 108);
    if (logo.complete && logo.naturalWidth) x.drawImage(logo, W / 2 - 55, 90, 110, 110);
    x.textAlign = "center"; x.fillStyle = "#1f3d2f";
    x.font = "500 44px Fraunces, Georgia, serif"; x.fillText("Arogyaveda", W / 2, 250);
    x.fillStyle = "#a8844f"; x.font = "600 22px Inter, system-ui, sans-serif"; x.fillText("CERTIFICATE OF COMPLETION", W / 2, 300);
    x.fillStyle = "#1c1f1d"; let fs = 72; do x.font = `italic 400 ${fs}px Fraunces, Georgia, serif`; while (x.measureText(who).width > W - 220 && (fs -= 4) > 28);
    x.fillText(who, W / 2, 420);
    x.fillStyle = "#6a706b"; x.font = "400 30px Inter, system-ui, sans-serif"; x.fillText("completed the", W / 2, 490);
    x.fillStyle = "#1f3d2f"; x.font = "500 46px Fraunces, Georgia, serif"; x.fillText(challenge, W / 2, 555);
    x.fillStyle = "#6a706b"; x.font = "400 26px Inter, system-ui, sans-serif"; x.fillText("on " + dateOf(day + "T12:00:00+05:30"), W / 2, 610);
    x.fillStyle = "#a8844f"; x.font = "italic 400 26px Fraunces, Georgia, serif"; x.fillText("Small steps, every day.", W / 2, 700);
    x.fillStyle = "#6a706b"; x.font = "400 20px Inter, system-ui, sans-serif"; x.fillText("ganaverse.com/arogyaveda", W / 2, 750);
    cv.setAttribute("aria-label", `Certificate: ${who} completed the ${challenge} on ${dateOf(day + "T12:00:00+05:30")}`);
  };
  const file = () => new Promise(ok => cv.toBlob(b => ok(new File([b], "arogyaveda-certificate.png", { type: "image/png" })), "image/png"));
  logo.onload = draw; logo.src = "images/logo.png";
  name.oninput = () => { localStorage.setItem("av-cert-name", name.value.trim()); draw(); };
  document.fonts.ready.then(draw); draw();
  box.querySelector('[data-cert="dl"]').onclick = async () => { const a = document.createElement("a"), u = URL.createObjectURL(await file()); a.href = u; a.download = "arogyaveda-certificate.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  const sh = box.querySelector('[data-cert="share"]');
  if (sh) sh.onclick = async () => { const f = await file(), data = { files: [f], title: "My Arogyaveda certificate", text: `I finished the ${challenge}!` };
    if (navigator.canShare(data)) navigator.share(data).catch(() => {}); else navigator.share({ title: data.title, text: data.text, url: root }).catch(() => {}); };
}

// ---------- story mode: a full-screen, tap-through quick read made from the story ----------
const quickBtn = p => `<button type="button" class="quick-btn" data-quick="${esc(p.id)}"><svg class="icon" aria-hidden="true"><use href="#i-share"/></svg>Quick read</button>`;
const trimTo = (t, n = 300) => { t = t.trim(); if (t.length <= n) return t; const cut = t.slice(0, n), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > n / 2 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…"; };
function storySlides(p) {
  const ing = (p.ingredients || []).length ? 1 : 0, paras = String(p._full || p.body || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean), k = 5 - ing;
  const pick = paras.length <= k ? paras : [...new Set(Array.from({ length: k }, (_, i) => Math.round(i * (paras.length - 1) / (k - 1))))].map(i => paras[i]);
  const s = [`<div class="sm-cover">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt || "")}" onerror="this.remove()">` : ""}<div><span class="kicker">${esc(p.category || "")}</span><h2>${esc(p.title)}</h2></div></div>`,
    ...pick.map(t => `<p class="sm-text">${esc(trimTo(t))}</p>`)];
  if (ing) s.push(`<div class="sm-list"><h2>Ingredients</h2><ul>${p.ingredients.slice(0, 12).map(i => `<li>${esc(i)}</li>`).join("")}</ul>${p.ingredients.length > 12 ? "<p>…and a few more in the full recipe.</p>" : ""}</div>`);
  if (s.length < 3 && p.summary) s.splice(1, 0, `<p class="sm-text sm-lead">${esc(p.summary)}</p>`);
  s.push(`<div class="sm-end"><h2>${esc(p.title)}</h2><a class="btn-pill" href="#/post/${esc(p.id)}">Read the full story</a>
    ${p.id === "preview" ? "" : `<button type="button" class="btn-pill light" data-sm-share>Share</button>`}</div>`);
  return s;
}
function storyMode(p, from) {
  const slides = storySlides(p), d = document.createElement("dialog"), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; let at = 0;
  d.className = "story-mode"; d.setAttribute("aria-label", "Quick read: " + p.title);
  d.innerHTML = `<div class="sm-bars" aria-hidden="true">${slides.map(() => "<i></i>").join("")}</div>
    <button type="button" class="sm-x" aria-label="Close quick read">×</button>
    <div class="sm-slide"></div><p class="sr sm-pos" aria-live="polite"></p>
    <div class="sm-nav"><button type="button" class="sm-prev" aria-label="Previous">‹</button><button type="button" class="sm-next" aria-label="Next">›</button></div>`;
  document.body.append(d);
  const go = i => { if (i >= slides.length) return shut(); at = Math.max(0, i);
    d.querySelector(".sm-slide").innerHTML = slides[at]; d.querySelector(".sm-slide").classList.toggle("anim", !reduce);
    d.querySelectorAll(".sm-bars i").forEach((b, j) => b.classList.toggle("on", j <= at));
    d.querySelector(".sm-pos").textContent = `Slide ${at + 1} of ${slides.length}`; d.querySelector(".sm-prev").disabled = !at; };
  d.querySelector(".sm-x").onclick = () => shut();
  d.querySelector(".sm-prev").onclick = () => go(at - 1);
  d.querySelector(".sm-next").onclick = () => go(at + 1);
  d.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(at + 1); else if (e.key === "ArrowLeft") go(at - 1); });
  let x0 = null;
  d.addEventListener("pointerdown", e => { x0 = e.clientX; });
  d.addEventListener("pointerup", e => {
    if (x0 === null || e.target.closest("a, button")) return x0 = null;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) return go(at + (dx < 0 ? 1 : -1));  // swipe
    const r = d.getBoundingClientRect(); go(at + (e.clientX < r.left + r.width / 3 ? -1 : 1));  // tap: left third back, the rest forward
  });
  d.addEventListener("click", e => {
    if (e.target.closest(".sm-end a")) shut();
    if (e.target.closest("[data-sm-share]")) { const url = shareUrl(p);
      navigator.share ? navigator.share({ title: p.title, url }).catch(() => {}) : navigator.clipboard.writeText(url).then(() => e.target.textContent = "Link copied!", () => prompt("Copy this link:", url)); }
  });
  const shut = () => { if (d.open) d.close(); if (!d.isConnected) return; d.remove(); document.body.classList.remove("sm-open"); if (from && from.isConnected) from.focus(); };
  d.onclose = shut; d.addEventListener("cancel", e => { e.preventDefault(); shut(); });  // Escape
  document.body.classList.add("sm-open"); d.showModal(); go(0); d.querySelector(".sm-next").focus();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-quick]"); if (!b) return;
  const p = b.dataset.quick === "preview" ? previewPost() : posts.find(x => x.id === b.dataset.quick); if (p) storyMode(p, b);
});
// On phones, the home page starts with a row of quick reads, like stories.
const quickStrip = () => posts.length ? `<section class="quick-strip" aria-label="Quick reads"><div class="qs-row">${posts.slice(0, 8).map(p => `<button type="button" data-quick="${esc(p.id)}">
    <span class="qs-ring" style="--tint:${(LOOK[p.category] || LOOK.Nutrition)[0]}"><svg class="icon" aria-hidden="true"><use href="#i-${(LOOK[p.category] || LOOK.Nutrition)[1]}"/></svg>${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
    <span class="qs-t">${esc(p.title)}</span><span class="sr">: quick read</span></button>`).join("")}</div></section>` : "";

// ---------- testimonials: approved ones on Book and About, and a form to send one ----------
const testiOn = () => !!S.testimonials && !!dbConf();
const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${"★".repeat(n)}<span aria-hidden="true">${"★".repeat(5 - n)}</span></span>`;
const testiBox = () => testiOn() ? `<section class="testi wrap narrow" aria-labelledby="ts-h"><div class="section-head"><h2 id="ts-h">Kind words</h2></div>
    <div class="ts-list" aria-live="polite"></div>
    <form class="ask ts-form"><h3>Share your experience</h3>
      <label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
      <fieldset class="ts-stars"><legend>Your rating</legend>${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="rating" value="${i}" required class="sr"><span aria-hidden="true">★</span><span class="sr">${i} ${i === 1 ? "star" : "stars"}</span></label>`).join("")}</fieldset>
      <label>Your experience<textarea name="body" required minlength="10" maxlength="1500" rows="5"></textarea></label>
      <label class="ts-consent"><input type="checkbox" name="consent" required> You may show this on the site with my first name</label>
      <p class="tool-note">It appears once ${esc(herName())} has read it. Please don't include private medical details.</p>
      <div><button class="btn-pill" type="submit">Send</button></div><p class="news-msg" role="status"></p></form></section>` : "";
async function testiInit() {
  const box = page.querySelector(".testi"); if (!box) return;
  const f = box.querySelector("form"), msg = f.querySelector(".news-msg"), list = box.querySelector(".ts-list");
  f.querySelectorAll("[name=rating]").forEach(r => r.onchange = () => f.querySelectorAll(".ts-stars label").forEach((l, i) => l.classList.toggle("on", i < +r.value)));
  f.onsubmit = async e => {
    e.preventDefault();
    const name = f.name.value.trim(), body = f.body.value.trim(), rating = +(f.querySelector("[name=rating]:checked") || {}).value;
    if (!name || body.length < 10 || body.length > 1500 || !(rating >= 1 && rating <= 5) || !f.consent.checked) return msg.textContent = "Please add your name, a rating, 10 to 1500 characters, and tick the consent box.";
    f.querySelector("button[type=submit]").disabled = true; msg.textContent = "Sending…";
    try { await db("/rest/v1/testimonials", { name: name.slice(0, 80), body, rating, consent: true });
      f.outerHTML = `<div class="result ts-done" tabindex="-1"><h3>Thank you, ${esc(name.split(" ")[0])}!</h3><p>Your words mean a lot. They'll appear here once ${esc(herName())} has read them.</p></div>`;
      box.querySelector(".ts-done").focus(); }
    catch { f.querySelector("button[type=submit]").disabled = false; msg.textContent = "Sorry, that didn't send. Please try again later."; }
  };
  try {
    const rows = await dbGet("/rest/v1/testimonials?approved=eq.true&select=id,name,body,rating,created_at&order=created_at.desc&limit=12");
    list.innerHTML = rows.length ? `<ul class="ts-wall">${rows.map(t => `<li><blockquote>${paras(t.body)}</blockquote><p class="cm-by"><b>${esc(String(t.name).trim().split(/\s+/)[0])}</b>${+t.rating >= 1 && +t.rating <= 5 ? " " + stars(+t.rating) : ""}</p></li>`).join("")}</ul>`
      : `<p class="muted-line">Be the first to share your experience.</p>`;
  } catch { list.innerHTML = ""; }
}

// ---------- "Add Arogyaveda to your phone": once, not on the first visit ----------
let installEvt = null;
const visits = (() => { let n = +localStorage.getItem("av-visits") || 0; if (!sessionStorage.getItem("av-visit")) { sessionStorage.setItem("av-visit", 1); localStorage.setItem("av-visits", ++n); } return n; })();
function installOffer() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (visits < 2 || localStorage.getItem("av-install") || window.top !== window || /^#\/preview/.test(location.hash) || document.querySelector(".install")
    || matchMedia("(display-mode: standalone)").matches || navigator.standalone || !(installEvt || ios)) return;
  localStorage.setItem("av-install", "shown");
  document.body.insertAdjacentHTML("beforeend", `<aside class="install" aria-labelledby="inst-h"><img src="images/logo.png" alt="" width="44" height="44">
    <div><b id="inst-h">Add Arogyaveda to your phone</b><p>${installEvt ? "Open it like an app, straight from your home screen." : `Tap <svg class="icon" aria-label="Share"><use href="#i-share"/></svg> Share, then <b>Add to Home Screen</b>.`}</p></div>
    ${installEvt ? `<button type="button" class="btn-pill" data-inst>Add</button>` : ""}<button type="button" class="install-x" aria-label="Not now">×</button></aside>`);
  const box = document.querySelector(".install"), add = box.querySelector("[data-inst]");
  box.querySelector(".install-x").onclick = () => box.remove();
  if (add) add.onclick = async () => { box.remove(); installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; };
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; setTimeout(installOffer, 3000); });
addEventListener("load", () => setTimeout(installOffer, 4000));

Object.assign(EXTRA, { "plate-check": plateCheckPage, challenges: () => challengesOn() ? challengesPage() : null });
// Old links to the 7-day resets open the challenges, which carry them on.
EXTRA.tools = id => id === "reset" && challengesOn() ? challengesPage() : toolsPage(id);
const bookPage = EXTRA.book;
EXTRA.book = id => { const r = bookPage(id); return r && testiOn() ? { ...r, html: r.html + testiBox(), after: () => { if (r.after) r.after(); testiInit(); } } : r; };

// Installable app: a small offline cache, so saved pages open without a connection.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register(new URL("sw.js", document.baseURI)).catch(() => {});
