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
  return `<aside class="series-box"><span class="kicker">Series · Part ${at + 1} of ${list.length}</span>
    <h2><a href="#/series/${slugify(p.series)}">${esc(p.series)}</a></h2>
    <ol>${list.map(x => `<li class="${x.id === p.id ? "on" : ""}">${x.id === p.id ? esc(x.title) : `<a href="#/post/${x.id}">${esc(x.title)}</a>`}</li>`).join("")}</ol>
    ${list[at + 1] ? `<a class="more" href="#/post/${list[at + 1].id}">Next: ${esc(list[at + 1].title)}</a>` : ""}</aside>`;
}
const tagChips = p => (p.tags || []).length ? `<div class="tags">${p.tags.map(t => `<a href="#/tag/${slugify(t)}">#${esc(t)}</a>`).join("")}</div>` : "";
const careNote = p => p.category === "Mind" ? `<p class="care">If you're going through a hard time, you don't have to carry it alone. In India, Tele-MANAS is free and open 24×7: call <a href="tel:14416">14416</a>. In an emergency, call <a href="tel:112">112</a>.</p>` : "";

// ---------- story extras: Tamil version, helped button, view count ----------
function storyText(p) {
  const en = `<div class="lang-en">${paras(p.body)}</div>`;
  if (!p.ta || !p.ta.body) return en;
  return en + `<div class="lang-ta" lang="ta">${p.ta.title ? `<h2>${esc(p.ta.title)}</h2>` : ""}${p.ta.summary ? `<p class="lead">${esc(p.ta.summary)}</p>` : ""}${paras(p.ta.body)}</div>`;
}
const langSwitch = p => p.ta && p.ta.body ? `<div class="lang-switch" role="group" aria-label="Language"><button type="button" data-lang="en">English</button><button type="button" data-lang="ta" lang="ta">தமிழ்</button></div>` : "";
const helpedBtn = p => dbConf() ? `<button type="button" class="helped" data-helped="${esc(p.id)}"><svg class="icon"><use href="#i-heart"/></svg><span>This helped me</span><b></b></button>` : "";
function storyAfter(p) {
  const art = page.querySelector(".post");
  const setLang = l => { art.classList.toggle("ta", l === "ta"); art.querySelectorAll("[data-lang]").forEach(b => b.classList.toggle("on", b.dataset.lang === l)); localStorage.setItem("av-lang", l); };
  if (art.querySelector(".lang-switch")) setLang(localStorage.getItem("av-lang") === "ta" ? "ta" : "en");
  art.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => setLang(b.dataset.lang));
  if (!dbConf()) return;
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

// ---------- home additions ----------
const PILLARS = [["nutrition", "Nutrition", "Everyday clinical nutrition for Indian kitchens."], ["gut-health", "Gut Health", "Digestion, the microbiome and the gut–brain link."],
  ["mind", "Mind", "Stress, emotions and healing, gently explained."], ["recipes", "Recipes", "Traditional food, made nourishing and simple."]];
function homeExtras() {
  const ser = seriesList().filter(s => inSeries(s.name).length);
  return `<section class="pillars"><p class="promise">${esc(S.promise || "Food for the body, care for the mind.")}</p><div class="pillar-row">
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
const PLATE = {   // groups, colour, rough share of the plate, example foods
  veg: ["Vegetables, greens & fruit", "#6f9b5a", 50, ["Keerai / greens", "Beans poriyal", "Carrot-cucumber salad", "Guava", "Papaya", "Sambar vegetables"]],
  grain: ["Whole grains & millets", "#d2a65a", 25, ["Ragi mudde", "Brown or red rice", "Millet dosa", "Whole-wheat roti", "Idli", "Plain white rice"]],
  protein: ["Pulses, eggs, fish, meat, paneer", "#b8734f", 20, ["Dal", "Sundal / chana", "Egg", "Fish curry", "Chicken", "Paneer"]],
  extra: ["Curd, nuts & seeds", "#8fa7b8", 5, ["Curd / buttermilk", "Handful of nuts", "Seeds (flax, sesame)"]] };

const TOOLS = {
  plate: { name: "Indian plate builder", icon: "recipe", blurb: "Tap foods onto your plate and see how balanced it is.",
    html: () => `<p>Tap what's on your plate, one tap per serving. The ring shows the rough balance suggested by India's ICMR-NIN "My Plate for the Day": about half vegetables, greens and fruit, a quarter whole grains or millets, and the rest protein-rich foods, with curd and nuts alongside.</p>
      <div class="plate-tool"><div class="plate-wrap"><div class="plate" id="plate"></div><div class="plate-legend" id="legend"></div></div>
      <div>${Object.entries(PLATE).map(([g, [name, col, , foods]]) => `<h3 style="--c:${col}">${name}</h3><div class="food-row">${foods.map(f => `<button type="button" data-g="${g}">${f}</button>`).join("")}</div>`).join("")}
      <div class="tool-actions"><button type="button" class="btn-pill light" id="clear">Clear plate</button></div></div></div>
      <div class="result" id="advice"></div>`,
    init(el) {
      const n = { veg: 0, grain: 0, protein: 0, extra: 0 };
      const draw = () => {
        const total = Object.values(n).reduce((a, b) => a + b, 0);
        let at = 0; const stops = [];
        for (const g in n) { const share = total ? n[g] / total * 100 : 0; if (share) stops.push(`${PLATE[g][1]} ${at}% ${at + share}%`); at += share; }
        el.querySelector("#plate").style.background = total ? `conic-gradient(${stops.join(",")})` : "";
        el.querySelector("#legend").innerHTML = Object.entries(PLATE).map(([g, [name, col, aim]]) =>
          `<span><i style="background:${col}"></i>${name.split(",")[0]}: <b>${total ? Math.round(n[g] / total * 100) : 0}%</b> <small>(aim ~${aim}%)</small></span>`).join("");
        const tips = [];
        if (total) {
          const sh = g => n[g] / total * 100;
          if (sh("veg") < 40) tips.push("Add more vegetables, greens or a fruit: they should fill about half the plate.");
          if (sh("grain") > 35) tips.push("Grains are taking over. Try a smaller rice or roti portion, or swap in millets.");
          if (sh("protein") < 15) tips.push("Add a protein: dal, sundal, egg, fish, chicken or paneer.");
          if (!n.extra) tips.push("A small bowl of curd or a few nuts rounds it off.");
          if (!tips.length) tips.push("Lovely balance! This plate is close to the suggested proportions.");
        }
        el.querySelector("#advice").innerHTML = total ? `<ul>${tips.map(t => `<li>${t}</li>`).join("")}</ul>` : "<p>Your plate is empty. Tap a food to start.</p>";
      };
      el.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { n[b.dataset.g]++; draw(); });
      el.querySelector("#clear").onclick = () => { for (const g in n) n[g] = 0; draw(); };
      draw();
    } },

  bmi: { name: "BMI & waist check", icon: "plus", blurb: "Body mass index with the cut-offs used for Indians.",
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

  water: { name: "Daily water needs", icon: "gut", blurb: "A starting point for how much to drink each day.",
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

  protein: { name: "Protein needs", icon: "nutrition", blurb: "Your daily protein target, with Indian foods to reach it.",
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

  checkin: { name: "Mood & food check-in", icon: "mind", blurb: "Five quick questions, gentle ideas for this week.",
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

  reset: { name: "7-day gentle resets", icon: "heart", blurb: "Small daily steps for your gut, sleep or sugar habits.",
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
    } } };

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

function toolsPage(id) {
  const all = { ...TOOLS, ...aiTools() }, t = all[id];
  if (!t) return { title: "Tools · Arogyaveda", html: `<div class="wrap">${head("Free tools", "Tools", "Simple, private tools for everyday eating and wellbeing. Nothing you type leaves your device.")}
    <div class="tool-grid">${Object.entries(all).map(([k, x]) => `<a class="tool-card" href="#/tools/${k}"><span class="ti"><svg class="icon"><use href="#i-${x.icon}"/></svg></span><h3>${x.name}</h3><p>${x.blurb}</p></a>`).join("")}</div></div>` };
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

// Booking link in the menu, only once she sets one.
function bookingNav() {
  if (!S.booking || !/^https:\/\//.test(S.booking)) return;
  const li = document.createElement("li"); li.innerHTML = `<a href="#/book">Book</a>`;
  document.querySelector("nav ul").append(li);
}

// Installable app: a small offline cache, so saved pages open without a connection.
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register(new URL("sw.js", document.baseURI)).catch(() => {});
