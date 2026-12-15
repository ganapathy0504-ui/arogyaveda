// Every email the site sends, all in the Arogyaveda look, through the ganaverse server (Resend), from arogyaveda@ganaverse.com:
//   newsletter  one story to all subscribers (console: Posts > Email)
//   reply       her answer to a reader's question (console: Audience > Reply by email)
//   welcome     a welcome note to each new subscriber (runs on a schedule), with her free download if she has one
//   daily       every morning: a gentle logging nudge to clients quiet for 3+ days, a reminder the day before a
//               confirmed consultation, and her own summary of what's waiting (bookings, comments, questions, messages)
//   digest      the week's new stories in one email (Sundays, when Site settings > Newsletter > weekly digest is on)
// Only ids are passed in (the repository's run log is public); addresses and texts are read from her
// database with the service key. Newsletters already sent are recorded in tools/newsletter-sent.json
// (no addresses), so a story goes out once unless "force" is chosen.
//
// Environment: KIND, ID, FORCE, SITE_URL or REPO, SUPABASE_SERVICE_KEY, and GitHub's ID token (permissions: id-token: write).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { loadPosts, siteUrl } from "./build_pages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER = path.join(ROOT, "tools", "newsletter-sent.json");
export const http = { fetch: (...a) => fetch(...a), sleep: ms => new Promise(r => setTimeout(r, ms)) };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const abs = (site, p) => /^https?:\/\//.test(p) ? p : site + "/" + p.replace(/^\/+/, "");
const SERIF = "Georgia,'Times New Roman',serif", SANS = "Arial,Helvetica,sans-serif";
const paras = t => String(t || "").trim().split(/\n\s*\n/).map(p =>
  `<p style="margin:0 0 16px;font:16px/1.7 ${SANS};color:#3d433e">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
export const button = (href, text) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#1f3d2f;color:#ffffff;text-decoration:none;font:bold 15px ${SANS};padding:13px 26px;border-radius:999px">${esc(text)}</a>`;

// The shared Arogyaveda email: green header with the emblem, sandal ribbon, cream card, signed footer.
export function layout({ site, settings, preheader, body, unsub }) {
  const S = settings || {}, C = S.contact || {}, so = S.social || {};
  const socials = [["Instagram", so.instagram], ["Facebook", so.facebook], ["YouTube", so.youtube]].filter(([, u]) => u)
    .map(([n, u]) => `<a href="${esc(u)}" style="color:#e8d6b8;text-decoration:none">${n}</a>`).join(" &nbsp;·&nbsp; ");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Arogyaveda</title></head>
<body style="margin:0;padding:0;background:#f5ede0">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || "")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5ede0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
  <tr><td style="background:#1f3d2f;border-radius:20px 20px 0 0;padding:22px 28px" align="center">
    <a href="${esc(site)}/" style="text-decoration:none"><img src="${esc(site)}/images/logo.png" width="64" height="64" alt="" style="display:block;margin:0 auto 8px;border-radius:50%;background:#fbf6ee">
    <span style="font:26px ${SERIF};color:#ffffff">Arogya<i style="color:#e8d6b8">veda</i></span></a>
    <div style="font:italic 13px ${SERIF};color:#c9d6cd;margin-top:4px">${esc(S.tagline || "Nourishing the body, healing the mind")}</div>
  </td></tr>
  <tr><td style="background:#d9bf95;height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
  <tr><td style="background:#fffdf9;padding:30px 28px 10px">${body}
    <p style="margin:24px 0 4px;font:16px ${SANS};color:#3d433e">With care,</p>
    <p style="margin:0 0 24px;font:20px ${SERIF};color:#1f3d2f">${esc(S.name || "Arogyaveda")}</p>
  </td></tr>
  <tr><td style="background:#1f3d2f;border-radius:0 0 20px 20px;padding:22px 28px;font:13px/1.7 ${SANS};color:#c9d6cd" align="center">
    ${C.email ? `<a href="mailto:${esc(C.email)}" style="color:#e8d6b8;text-decoration:none">${esc(C.email)}</a><br>` : ""}
    ${C.location ? `${esc(C.location)}<br>` : ""}
    ${socials ? socials + "<br>" : ""}
    <a href="${esc(site)}/" style="color:#e8d6b8;text-decoration:none">Visit Arogyaveda</a>
    <div style="margin-top:12px;font-size:11px;color:#a9bcae">For education only, not a substitute for advice from a doctor or registered dietitian.${unsub ? `<br>You're receiving this because you subscribed on Arogyaveda. <a href="${esc(unsub)}" style="color:#a9bcae">Unsubscribe</a>` : ""}</div>
  </td></tr>
</table></td></tr></table></body></html>`;
}

const h1 = t => `<h1 style="margin:0 0 14px;font:normal 28px/1.25 ${SERIF};color:#1f3d2f">${esc(t)}</h1>`;
const kicker = t => `<p style="margin:0 0 8px;font:bold 12px ${SANS};letter-spacing:2px;text-transform:uppercase;color:#a8844f">${esc(t)}</p>`;

export function newsletterEmail(post, settings, site, token) {
  const story = `${site}/stories/${encodeURIComponent(post.id)}.html`, unsub = `${site}/#/unsubscribe/${token}`;
  const body = (post.image ? `<img src="${esc(abs(site, post.image))}" width="544" alt="" style="display:block;width:100%;max-width:544px;border-radius:14px;margin:0 0 22px">` : "") +
    kicker(post.category + (post.series ? " · " + post.series : "")) + h1(post.title) + paras(post.summary) + `<p style="margin:8px 0 0">${button(story, "Read the story")}</p>`;
  return { subject: post.title, html: layout({ site, settings, preheader: post.summary, body, unsub }), unsub,
    text: `${post.title}\n\n${post.summary}\n\nRead the story: ${story}\n\nWith care,\n${settings.name}\n\nUnsubscribe: ${unsub}` };
}
export function welcomeEmail(settings, site, token) {
  const unsub = `${site}/#/unsubscribe/${token}`, gift = (settings.leadMagnet || {}).file ? settings.leadMagnet : null;
  const body = kicker("Welcome") + h1("Thank you for joining Arogyaveda") +
    paras(`I'm so glad you're here. Arogyaveda is where I share what I'm learning about nutrition, the gut and the mind, rooted in Indian kitchens and grounded in evidence.\n\nYou'll get one gentle email when there's a new story. In the meantime, the free tools are a nice place to start: build a balanced Indian plate, check your protein needs, or try a 7-day gut, sleep or sugar reset.`) +
    (gift ? paras(`As promised, here is your free ${gift.title}.`) + `<p style="margin:0 0 22px">${button(abs(site, gift.file), "Download " + gift.title)}</p>` : "") +
    `<p style="margin:8px 0 0">${button(site + "/#/tools", "Explore the tools")}</p>`;
  return { subject: "Welcome to Arogyaveda", html: layout({ site, settings, preheader: "One gentle email when there's something new.", body, unsub }), unsub,
    text: `Thank you for joining Arogyaveda.\n\nYou'll get one gentle email when there's a new story.${gift ? ` Your free ${gift.title}: ${abs(site, gift.file)}` : ""} Explore the free tools: ${site}/#/tools\n\nWith care,\n${settings.name}\n\nUnsubscribe: ${unsub}` };
}
export function digestEmail(list, settings, site, token) {
  const unsub = `${site}/#/unsubscribe/${token}`, url = p => `${site}/stories/${encodeURIComponent(p.id)}.html?utm_source=email`;
  const item = p => `<tr><td style="padding:0 0 22px">` + (p.image ? `<img src="${esc(abs(site, p.image))}" width="544" alt="${esc(p.imageAlt || "")}" style="display:block;width:100%;max-width:544px;border-radius:12px;margin:0 0 12px">` : "") +
    kicker(p.category) + `<h2 style="margin:0 0 8px;font:normal 22px/1.3 ${SERIF};color:#1f3d2f"><a href="${esc(url(p))}" style="color:#1f3d2f;text-decoration:none">${esc(p.title)}</a></h2>` + paras(p.summary) + `</td></tr>`;
  const body = kicker("This week on Arogyaveda") + h1(list.length === 1 ? "A new story for you" : `${list.length} new stories for you`) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list.map(item).join("")}</table>`;
  return { subject: list.length === 1 ? list[0].title : `This week: ${list[0].title} and ${list.length - 1} more`, html: layout({ site, settings, preheader: list.map(p => p.title).join(" · "), body, unsub }), unsub,
    text: `This week on Arogyaveda\n\n${list.map(p => `${p.title}\n${p.summary}\n${url(p)}`).join("\n\n")}\n\nWith care,\n${settings.name}\n\nUnsubscribe: ${unsub}` };
}
const IST = d => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
export function nudgeEmail(m, settings, site) {
  const hi = m.name ? `Hi ${m.name},` : "Hi,";
  const body = kicker("A gentle nudge") + h1("How have the last few days been?") +
    paras(`${hi}\n\nA quick note in your journal (meals, how you felt, your weight if you're tracking it) helps ${settings.name} see what's working for you. It takes a minute.`) +
    `<p style="margin:8px 0 0">${button(site + "/#/account", "Open my journal")}</p>` +
    `<p style="margin:22px 0 0;font:13px/1.6 ${SANS};color:#7a817b">Don't want these reminders? Switch them off in My account › Privacy.</p>`;
  return { subject: "A gentle nudge from Arogyaveda", html: layout({ site, settings, preheader: "A minute in your journal helps.", body }),
    text: `${hi}\n\nA quick note in your journal helps ${settings.name} see what's working for you: ${site}/#/account\n\nSwitch these off in My account > Privacy.` };
}
export function appointmentEmail(b, settings, site) {
  const when = IST(b.slot), hi = b.name ? `Hi ${b.name},` : "Hi,";
  const body = kicker("See you tomorrow") + h1("Your consultation is tomorrow") +
    paras(`${hi}\n\nJust a reminder: your ${b.service || "consultation"} with ${settings.name} is on ${when} (India time).\n\nIf you need to change it, simply reply to this email.`) +
    `<p style="margin:8px 0 0">${button(site + "/#/account", "My account")}</p>`;
  return { subject: `Reminder: your consultation on ${when}`, html: layout({ site, settings, preheader: when, body }),
    text: `${hi}\n\nYour ${b.service || "consultation"} with ${settings.name} is on ${when} (India time). Reply to this email to change it.` };
}
export function summaryEmail(c, settings, site) {
  const line = (n, one, many) => n ? `<li style="margin:0 0 8px;font:16px/1.6 ${SANS};color:#3d433e"><b>${n}</b> ${n === 1 ? one : many}</li>` : "";
  const items = [line(c.bookings, "new booking request", "new booking requests"), line(c.today, "consultation today", "consultations today"),
    line(c.comments, "comment waiting for approval", "comments waiting for approval"), line(c.questions, "reader question to answer", "reader questions to answer"),
    line(c.messages, "unread client message", "unread client messages"), line(c.quiet, "client hasn't logged for 5+ days", "clients haven't logged for 5+ days"),
    line(c.testimonials, "testimonial to review", "testimonials to review"), line(c.subscribers, "new subscriber yesterday", "new subscribers yesterday")].join("");
  const body = kicker("Good morning") + h1(items ? "Here's what's waiting for you" : "All quiet today") +
    (items ? `<ul style="margin:0 0 20px;padding-left:20px">${items}</ul>` : paras("Nothing needs you right now. A good day to write.")) +
    `<p style="margin:8px 0 0">${button(site + "/admin.html", "Open the console")}</p>`;
  return { subject: items ? "Your Arogyaveda morning" : "Your Arogyaveda morning: all quiet", html: layout({ site, settings, preheader: "What's waiting today", body }),
    text: `Good morning. Waiting: ${JSON.stringify(c)}. Console: ${site}/admin.html` };
}
export function replyEmail(q, settings, site) {
  const hi = q.name ? `Hi ${q.name},` : "Hi,";
  const body = kicker("Your question") + `<p style="margin:0 0 20px;padding:14px 16px;background:#f5ede0;border-left:4px solid #a8844f;border-radius:8px;font:italic 15px/1.6 ${SERIF};color:#3d433e">${esc(q.question).replace(/\n/g, "<br>")}</p>` +
    paras(hi + "\n\n" + q.reply) + `<p style="margin:8px 0 0">${button(site + "/#/ask", "Ask another question")}</p>`;
  return { subject: "Re: your question to Arogyaveda", html: layout({ site, settings, preheader: q.reply.slice(0, 90), body }),
    text: `${hi}\n\n${q.reply}\n\nYour question: ${q.question}\n\nWith care,\n${settings.name}` };
}

// Sent through the ganaverse server (Resend). It accepts only this workflow, which proves who it is with GitHub's
// signed ID token, so there's no mail key here; the server always sends from arogyaveda@ganaverse.com.
const OUTBOX = process.env.OUTBOX_URL || "https://www.ganaverse.com/api/arogyaveda/outbox";
async function idToken() {
  const e = process.env;
  if (!e.ACTIONS_ID_TOKEN_REQUEST_URL) throw new Error("No GitHub ID token: the workflow needs `permissions: id-token: write`.");
  const r = await http.fetch(e.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=ganaverse-arogyaveda", { headers: { Authorization: "Bearer " + e.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
  if (!r.ok) throw new Error("GitHub didn't give an ID token: " + r.status);
  return (await r.json()).value;
}
async function deliver(to, m) {
  const res = await http.fetch(OUTBOX, { method: "POST", headers: { Authorization: "Bearer " + await idToken(), "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject: m.subject, html: m.html, text: m.text, ...(m.unsub ? { unsub: m.unsub } : {}) }) });
  if (!res.ok) console.log("The ganaverse server didn't send one email:", res.status, (await res.text()).slice(0, 200));
  await http.sleep(600); // Resend takes about 2 emails a second
  return res.ok;
}

export async function run({ kind, id, force, site, settings, posts, serviceKey }) {
  if (!(settings.contact || {}).email) throw new Error("Set a contact email in Site settings: it's the sender address.");
  const base = ((settings.newsletter || {}).supabaseUrl || "").replace(/\/+$/, "");
  if (!base) throw new Error("The newsletter database isn't connected (Site settings > Newsletter).");
  const H = { apikey: serviceKey, Authorization: "Bearer " + serviceKey };
  const db = async (q, opts = {}) => {
    const r = await http.fetch(base + "/rest/v1/" + q, { ...opts, headers: { ...H, ...(opts.body ? { "Content-Type": "application/json", Prefer: "return=minimal" } : {}) } });
    if (!r.ok) throw new Error("Database error " + r.status + " (check SUPABASE_SERVICE_KEY and that tools/database.sql was run).");
    return opts.method ? null : r.json();
  };
  // Subscribers with their chosen topics (none = everything); before the round-two database update there's no interests column.
  const readers = () => db("subscribers?select=email,token,interests").catch(() => db("subscribers?select=email,token"));
  const wants = (s, p) => !s.interests?.length || s.interests.includes(p.category);

  if (kind === "newsletter") {
    const post = posts.find(p => p.id === id);
    if (!post) throw new Error(`No published story with id "${id}" (drafts and scheduled stories can't be emailed yet).`);
    const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : {};
    if (ledger[id] && !force) { console.log(`"${post.title}" was already sent on ${ledger[id].sentAt}. Choose "send again" to repeat.`); return 0; }
    const list = (await readers()).filter(s => wants(s, post));
    let sent = 0;
    for (const s of list) if (await deliver(s.email, newsletterEmail(post, settings, site, s.token))) sent++;
    console.log(`Sent "${post.title}" to ${sent} of ${list.length} subscribers.`);
    if (sent) { ledger[id] = { sentAt: new Date().toISOString(), sent }; fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n"); }
    return list.length - sent;
  }
  if (kind === "reply") {
    const [q] = await db(`questions?id=eq.${encodeURIComponent(id)}&select=id,name,email,question,reply,replied_at`);
    if (!q || !q.email || !q.reply) throw new Error("That question has no email address or no saved reply.");
    if (q.replied_at && !force) { console.log("This reply was already sent."); return 0; }
    if (!await deliver(q.email, replyEmail(q, settings, site))) return 1;
    await db(`questions?id=eq.${q.id}`, { method: "PATCH", body: JSON.stringify({ replied_at: new Date().toISOString() }) });
    console.log("Reply sent.");
    return 0;
  }
  if (kind === "welcome") {
    const list = await db("subscribers?welcomed=eq.false&select=id,email,token");
    let failed = 0;
    for (const s of list) {
      if (await deliver(s.email, welcomeEmail(settings, site, s.token))) await db(`subscribers?id=eq.${s.id}`, { method: "PATCH", body: JSON.stringify({ welcomed: true }) });
      else failed++;
    }
    console.log(`Welcomed ${list.length - failed} new subscriber(s).`);
    return failed;
  }
  if (kind === "daily") {
    // Each part is skipped quietly when its table isn't there yet (database update not run).
    const safe = (q) => db(q).catch(() => []), now = Date.now(), day = 864e5, iso = t => new Date(t).toISOString();
    let failed = 0;
    // 1. gentle nudges: clients with reminders on, no log for 3+ days, not nudged in the last 3 days
    const clients = await safe("members?is_client=eq.true&reminders=eq.true&select=email,name,nudged_at");
    const recent = new Set((await safe(`logs?created_at=gte.${iso(now - 3 * day)}&select=email`)).map(l => l.email));
    for (const m of clients.filter(m => !recent.has(m.email) && (!m.nudged_at || new Date(m.nudged_at) < now - 3 * day))) {
      if (await deliver(m.email, nudgeEmail(m, settings, site))) await db(`members?email=eq.${encodeURIComponent(m.email)}`, { method: "PATCH", body: JSON.stringify({ nudged_at: iso(now) }) });
      else failed++;
    }
    // 2. consultations tomorrow (confirmed, with a time she set)
    const soon = await safe(`bookings?status=eq.confirmed&reminded=eq.false&slot=gte.${iso(now)}&slot=lt.${iso(now + 1.5 * day)}&select=id,name,email,service,slot`);
    for (const b of soon) {
      if (await deliver(b.email, appointmentEmail(b, settings, site))) await db(`bookings?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ reminded: true }) });
      else failed++;
    }
    // 3. her morning summary
    const count = async q => (await safe(q)).length, istMidnight = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) + "T00:00:00+05:30").getTime();
    const quietSince = new Set((await safe(`logs?created_at=gte.${iso(now - 5 * day)}&select=email`)).map(l => l.email));
    const c = { bookings: await count("bookings?status=eq.new&select=id"), today: await count(`bookings?status=eq.confirmed&slot=gte.${iso(istMidnight)}&slot=lt.${iso(istMidnight + day)}&select=id`),
      comments: await count("comments?approved=eq.false&select=id"), questions: await count("questions?answered=eq.false&select=id"),
      messages: await count("messages?from_admin=eq.false&seen=eq.false&select=id"), quiet: (await safe("members?is_client=eq.true&select=email")).filter(m => !quietSince.has(m.email)).length,
      testimonials: await count("testimonials?approved=eq.false&select=id"), subscribers: await count(`subscribers?created_at=gte.${iso(istMidnight - day)}&created_at=lt.${iso(istMidnight)}&select=id`) };
    if ((settings.newsletter || {}).summary !== false && !await deliver(settings.contact.email, summaryEmail(c, settings, site))) failed++;
    console.log(`Daily: ${clients.length} clients checked, ${soon.length} appointment reminders, summary ${JSON.stringify(c)}.`);
    return failed;
  }
  if (kind === "digest") {
    if (!(settings.newsletter || {}).digest && !force) { console.log("The weekly digest is off (Site settings > Newsletter)."); return 0; }
    // Stories that went live in the last 7 days and weren't in an earlier digest (the ledger keeps "digest:<id>").
    const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : {}, since = Date.now() - 7 * 864e5;
    const list = posts.filter(p => !ledger["digest:" + p.id] && new Date(p.publishAt || p.posted || p.date + "T12:00:00+05:30") >= since)
      .sort((a, b) => String(b.publishAt || b.posted || b.date).localeCompare(String(a.publishAt || a.posted || a.date))).slice(0, 8);
    if (!list.length) { console.log("No new stories this week: no digest sent."); return 0; }
    const subs = await readers();
    let sent = 0, skipped = 0;
    for (const s of subs) {
      const mine = list.filter(p => wants(s, p));
      if (!mine.length) { skipped++; continue; }
      if (await deliver(s.email, digestEmail(mine, settings, site, s.token))) sent++;
    }
    console.log(`Sent the digest (${list.length} stories) to ${sent} of ${subs.length} subscribers (${skipped} chose other topics).`);
    if (sent) { const at = new Date().toISOString(); for (const p of list) ledger["digest:" + p.id] = { sentAt: at, sent }; fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n"); }
    return subs.length - sent - skipped;
  }
  throw new Error("Unknown email kind: " + kind);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, "tools", "send_email.mjs")) {
  const env = process.env;
  if (!env.SUPABASE_SERVICE_KEY) { console.log("Email isn't set up yet (SUPABASE_SERVICE_KEY). See SETUP.md, Newsletter."); process.exit(["welcome", "digest", "daily"].includes(env.KIND) ? 0 : 1); }
  for (const k of ["SUPABASE_SERVICE_KEY"]) {
    env[k] = env[k].trim();
    if (/\s|•/.test(env[k])) {
      console.error(`The GitHub secret ${k} isn't a single clean key (${env[k].split(/\s+/).length} parts${env[k].includes("•") ? ", and it contains the hidden-dot characters: the masked text was copied, not the key itself" : ""}). Use the copy icon next to the key, then save the secret again.`);
      process.exit(1);
    }
  }
  const settings = vm.runInNewContext(fs.readFileSync(path.join(ROOT, "settings.js"), "utf8") + ";SETTINGS", {});
  run({ kind: env.KIND, id: env.ID, force: env.FORCE === "true", site: siteUrl(), settings, posts: loadPosts(), serviceKey: env.SUPABASE_SERVICE_KEY })
    .then(failed => process.exit(failed ? 1 : 0), e => { console.error(e.message); process.exit(1); });
}
