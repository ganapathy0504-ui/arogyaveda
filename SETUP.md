# Putting Arogyaveda online, with automatic posts from Instagram, Facebook and YouTube

Every 6 hours, GitHub checks her Instagram, Facebook Page and YouTube channel for new posts.
The AI (Groq) looks at each new picture and text. If it is about nutrition, gut health, a recipe or
the mind, it writes a blog post from it and files it under the matching section, and the
site updates by itself. Other posts (personal, art, events) are skipped.
Auto posts end with "Based on my Instagram post / Facebook post / YouTube video, written with
the help of AI." YouTube stories show the video at the top.

Set up only the platforms she uses; the others are skipped. If she shares the same text on
several platforms, only the first one becomes a blog post.

## One-time setup (about 30-45 minutes)

1. **Groq API key (required):** at https://console.groq.com/keys, sign in and click **Create API
   Key**. Groq's free plan is enough for this blog. The same key works for the console's AI writer.

2. **Instagram (optional):**
   - In the Instagram app, go to Settings > Account type and switch @arogyaveda_2024 to a
     **Creator** or **Business** account (free). Meta only lets apps read posts from these accounts.
   - At developers.facebook.com, create an app, add the product **Instagram > API setup with
     Instagram login**, add @arogyaveda_2024 as the account, and generate an access token with the
     permissions `instagram_business_basic` and `instagram_business_content_publish` (the second
     lets the site post to Instagram).
     It lasts 60 days (see "Renewing" below).

3. **Facebook (optional, Facebook Page only):** the automation can read a Facebook **Page**,
   not a personal profile.
   - In the same developers.facebook.com app, open **Graph API Explorer**, choose the app,
     select **Get Page Access Token**, tick `pages_show_list`, `pages_read_engagement` and
     `pages_manage_posts` (the last lets the site post to the Page),
     and choose her Page.
   - Exchange it for a long-lived token (Access Token Debugger > **Extend Access Token**), then
     run `me/accounts` in the Explorer with that token: the Page's `access_token` there does not
     expire. Note the Page's `id` too.

4. **YouTube (optional):** only the channel ID is needed, no key. On youtube.com open her
   channel > **About** (or the "more" link) > **Share channel** > **Copy channel ID**.
   It starts with `UC`.

5. **GitHub:** create a free account, make a new repository (e.g. `arogyaveda`), and upload
   everything in this folder, including the hidden `.github` folder.
   - Settings > Pages > Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
     The site appears at `https://<username>.github.io/arogyaveda/`.
   - Settings > Secrets and variables > Actions > **New repository secret**, one for each:

     | Secret | Value |
     |---|---|
     | `GROQ_API_KEY` | from step 1 |
     | `IG_ACCESS_TOKEN` | from step 2 |
     | `FB_PAGE_ID` and `FB_PAGE_TOKEN` | from step 3 |
     | `YT_CHANNEL_ID` | from step 4 |
     | `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | from step 6 (optional) |
     | `SUPABASE_SERVICE_KEY` | newsletter sending, see "Newsletter" (optional) |

6. **YouTube uploads (optional):** only needed if site posts with a video should also go to
   YouTube.
   - At console.cloud.google.com, create a project, enable **YouTube Data API v3**, set up the
     OAuth consent screen, and create an **OAuth client ID** (type: Desktop app). Note the client
     ID and secret.
   - At developers.google.com/oauthplayground, click the gear icon, tick **Use your own OAuth
     credentials**, and paste them. Authorise the scope
     `https://www.googleapis.com/auth/youtube.upload` with her YouTube account, then
     **Exchange authorization code for tokens** and copy the **refresh token**.
   - Add secrets `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.
   - Google keeps uploads from new, unreviewed projects **private** until the project passes
     Google's API audit (a free form in the Cloud console). Until then, make each uploaded
     video public by hand in YouTube Studio.

7. **First run:** Actions tab > "Blog and social sync" > **Run workflow**. The first run
   handles up to 10 posts; the rest follow in later runs.

## Admin console (one place to run everything)

The site lives at **https://www.ganaverse.com/arogyaveda/**. The ganaverse.com server (Render,
repository ganaverse-site, file `arogyaveda.mjs`) serves the pages from this repository's GitHub Pages
site, which stays the source: everything below still saves here. The old github.io address sends the
console to the new one.

The footer has an **Admin console** link (under About). She does everything there: the Dashboard
(numbers, questions waiting, a setup checklist, recent updates), posts, AI writing, site settings,
audience, emails. She never needs to open GitHub, Supabase or Brevo herself; those are set up once
(below) and then work in the background.

The console is locked: it first asks for her **owner sign-in** (the email and password of her
account in Supabase > Authentication > Users; public sign-ups are off, so nobody else can have one).
She stays signed in on her own devices until she clicks **Sign out**. To change the password:
Supabase > Authentication > Users > her account > Reset password.
Search engines are told to skip the console. Its keys are kept on the ganaverse.com server, never in her
browser: the server checks her sign-in on every call. They are set once in **Render > ganaverse >
Environment** (Connections in the console shows which are set):

1. `AROGYAVEDA_GITHUB_TOKEN`: on GitHub, Settings > Developer settings > Personal access tokens >
   **Fine-grained tokens** > Generate new token.
   - Repository access: **Only select repositories**, pick the website's repository.
   - Permissions: **Contents: Read and write**, **Actions: Read and write** (the second lets the
     console start newsletter sends).
   - Expiry: up to a year. When it expires, make a new one and replace the value in Render.
2. `AROGYAVEDA_GROQ_KEY` (for "Write with AI"): at https://console.groq.com/keys, create a key named
   "arogyaveda console". Optional when the server's `EVIE_API_KEY` is already a Groq key: it is used then.
3. `AROGYAVEDA_MAIL_PASSWORD` (for Mail): the password of the support@ganaverse.com GoDaddy mailbox.

In the console:
- **Posts:** new post, edit, delete. "Write with AI" turns her notes (and photo) into a draft in her
  voice; she reads and edits it before publishing. Photos are resized and saved as JPEG
  automatically. Videos up to 40 MB; longer ones go on YouTube first and the link is pasted in.
- **Site settings:** her name, tagline, About text, training, areas of focus, footer text, social
  media links, newsletter text.
- **Posts** also has: series and part number, tags, a Tamil version (with "✦ Translate to Tamil"),
  **Make Instagram slides** (a 5-slide carousel to download), and **Email** to send a story to
  all subscribers.
- **Audience:** subscribers, readers' questions (with "Write a post" from a question), and the
  most-read stories with their "This helped me" counts.
- **Mail:** Inbox, Sent and Drafts for arogyaveda@ganaverse.com: read, reply, write, save drafts,
  delete (to Trash). Only mail to or from that address shows; the rest of the support@ mailbox stays
  private. Sending goes through Resend, which already sends for ganaverse.com. Attachments are listed
  by name; open them in webmail. Newsletter, welcome and question-reply emails go out the same
  way (from the "Send email" workflow) and don't appear in Sent.
- **Tools:** she describes a tool idea (a calculator, checker or planner) and the AI builds it. She
  tries it, asks for changes, then publishes it to the site's Tools page (saved in `tools.js`). "Suggest
  ideas" and "More like this" give new ideas related to a tool's name. Tools run in a locked-down frame
  with no network, so nothing a reader types leaves their device.
- Every text box in the post editor has a **✦ AI** button that writes or improves just that box.
- First-time visitors see a small subscribe card after a few seconds (once per device).
- **Connections:** progress of each update ("✓ done" / "✗ failed"), which server keys are set, and
  a link to the GitHub secrets.

Every save is one commit; the site updates and new posts are shared within a few minutes.

## The mailbox arogyaveda@ganaverse.com (GoDaddy)

Done (Dec 2026): `arogyaveda@ganaverse.com` is a free **alias** of the existing GoDaddy mailbox
support@ganaverse.com (Email & Office > Email Aliases). Mail to it lands in the support@ inbox, and
she can choose it as the "From" address when writing. If she later wants a separate inbox, buy one
more Professional Email seat and delete the alias first.
- She reads and writes it in the console's **Mail** tab. Webmail (email.godaddy.com, as
  support@ganaverse.com) shows the whole support@ mailbox, so that stays with the site owner.
- In the console, Site settings > Contact > **Email signature**: copy the Arogyaveda signature and
   paste it into Settings > Signature in GoDaddy webmail.

## Newsletter, questions and counts (free Supabase database, set up once)

Supabase only stores the data; she sees and manages all of it in the console (Dashboard, Audience).

Done (Dec 2026): project `arogyaveda` (Mumbai) created, tools/database.sql run, public sign-ups
turned off, her console account created, URL + publishable key in settings.js, and GitHub secrets
`SUPABASE_SERVICE_KEY` and `BREVO_API_KEY` saved. The steps below are kept for reference.

1. At supabase.com, create a free account and a **New project** (region: Mumbai or Singapore).
2. **SQL Editor** > New query: paste the whole of `tools/database.sql`, click **Run**. (It also sets up
   questions, story counts and unsubscribe links. Running it again later is safe.)
3. **Authentication > Users > Add user > Create new user:** her email and a strong password, with
   **Auto confirm user** ticked. This is her "audience sign-in" in the console (she enters it once
   per device and stays signed in).
4. **Authentication > Sign In / Providers:** turn **off** "Allow new users to sign up", so nobody
   else can make an account that could read the list.
5. **Project Settings > API:** copy the **Project URL** and the **anon public** key into the admin
   console's Site settings > Newsletter, and save. The sign-up box then appears in the footer.
   (The anon key is meant to be public; with step 2's rules it can only add emails. Never paste
   the **service_role** key anywhere.)

**Emails** go through the ganaverse server (Resend), from arogyaveda@ganaverse.com, all in the
Arogyaveda design: newsletters (Posts > Email), replies to readers' questions (Audience > Reply by
email) and an automatic welcome email to each new subscriber (every 3 hours). The "Send email"
workflow proves itself to the server with GitHub's signed ID token, so there's no mail key to keep.
Set up once: in Supabase **Project Settings > API**, copy the **service_role** key and add it as
GitHub secret `SUPABASE_SERVICE_KEY`. It's only ever used by GitHub to read the list; never put it
in the site. (Brevo was used before Dec 2026; its `BREVO_API_KEY` secret is no longer needed.)

Each story is emailed only once. To resend, run Actions > Send email by hand (kind: newsletter, the
story id, tick "send again").
You can still copy the emails into a Bcc instead. India's DPDP Act and
anti-spam rules expect an easy way to unsubscribe: honour replies asking to be removed (Remove
button in the console).

## Writer tools (December 2026 update)

**Once:** run the database update so comments, polls, reader stats and bookings work. In Supabase open **SQL Editor > New query**, paste the whole of `tools/database.sql` and click **Run** (it's safe to run again). Until then those parts of the console show "Run the database update".

- **Drafts, autosave, scheduling:** *Save draft* keeps a post off the site. Pick a *Publish on* date and time to schedule it: it appears on the site, and is shared to social media, within an hour of that time. Note: drafts and scheduled posts are stored in `posts.js`, which anyone can read on GitHub, so don't put anything private in them.
- **Preview:** see the post exactly as readers will, on a phone and a computer, before publishing.
- **Check my post:** the AI suggests grammar fixes, better titles, and health claims that need a source or a "talk to your doctor" note. Nothing changes until you click Apply or Use.
- **Sources, SEO, recipe card, poll or quiz:** cards in the post editor. *AI fill* writes the Google description and the photo description.
- **Calendar:** every post by date, plus AI topic ideas for the month (festivals, seasons, health days).
- **Comments:** readers' comments wait in *Audience* until you approve them; you can reply there.
- **Weekly digest:** switch it on in *Site settings > Newsletter*: every Sunday at 9am, subscribers get one email with the week's new stories.
- **Free download:** upload a PDF in *Site settings > Free download*: new subscribers get the link on the site and in their welcome email.
- **Consultations:** switch on *Site settings > Consultations* to show a Book page. Requests appear in *Audience*. For payment, add your own Razorpay payment link (or any payment page): readers see it after booking. The site never handles card details.
- **Stats:** *Audience* shows where readers come from (Instagram, Google, WhatsApp, email…), which stories bring subscribers, and the best times to post.
- **Listen:** every story has a Listen button that reads it aloud with the reader's own phone or computer voice (English, and Tamil where there's a Tamil version).

## Clients, members, Ask Arogyaveda and more (round two)

**Do these in this order, once:**
1. Run `tools/database.sql` again in Supabase (SQL Editor > New query > paste > Run). It makes **your** console account the only admin (the first account in the project). Check *Authentication > Users*: the oldest user must be you.
2. Only then: in Supabase *Authentication > Sign In / Providers > Email*, switch on **Allow new users to sign up**, so clients and members can sign in with an emailed link. Readers who sign in see only their own things; they can never open the console or see other people's data.
3. *Authentication > URL Configuration*: add `https://www.ganaverse.com/arogyaveda/` to **Redirect URLs**.
4. Recommended: *Authentication > Emails > SMTP Settings*: Supabase's built-in sender only manages a few sign-in emails an hour. Use your own sender (for example Resend) if many people sign in.

- **Ask Arogyaveda:** a chat bubble on the site that answers from your published stories only, with links to them (Site settings > Ask Arogyaveda). Limited per reader so your free Groq plan isn't used up.
- **Meal planner:** readers get a 7-day plan built from your recipes, and can save it as a PDF.
- **Multiply:** one click turns a post into Instagram slides, a Reel script, a WhatsApp message, a Pinterest pin, an X thread and a Shorts description, ready to copy.
- **Voice to post:** speak (English or Tamil) or upload a voice note; the AI writer turns it into a post.
- **Needs a refresh:** old or little-read posts, with suggested updates.
- **Clients & members:** add people by email. Clients get your plans, a progress log, messages and their appointments. Members read members-only stories and courses. Payment: readers pay with your own payment link; then you tick *Member* for their email. Their health logs stay in your database, visible only to them and you, and they can delete everything with *Delete my data*.
- **Food & symptom journal:** readers log meals and symptoms. It stays on their own phone unless they're your client or member.
- **Hindi and Telugu** versions next to Tamil, each with its own page for Google.
- **WhatsApp channel:** add its link in Site settings: it shows on the site, and Multiply writes the message for it. (WhatsApp doesn't let websites post to channels automatically, so you post it yourself.)
- **Expert review badge:** shows only the reviewer you enter (name and qualification). Never put in a name without that person's agreement.
- **Health-claim check:** when switched on, publishing waits until every flagged health claim has a source, a doctor note, or your reason.

## Round three: time-savers and standout features

**Once:** run `tools/database.sql` again in Supabase (SQL Editor > paste > Run), for testimonials, appointment times and reminders.

- **This week (dashboard):** three posts planned for the coming week from your calendar ideas, readers' questions and the best times to post. "Write it" drafts the post and sets the time: review it and tap Schedule.
- **Inbox:** questions, comments, bookings, client messages, testimonials and emails in one list, each with an AI-drafted reply in your voice to edit before sending.
- **Session notes:** after a consultation, speak or type; the AI tidies the notes, suggests plan changes and drafts a follow-up. Nothing saves until you click.
- **From a photo of a dish:** drafts a full recipe post from one photo.
- **Estimate nutrition:** works out calories, protein, fibre, iron and calcium per serving from the ingredients; check it, then "Use these" to show it on the recipe.
- **Morning summary (7:30am) and reminders:** you get an email of what's waiting; quiet clients get a gentle nudge (they can switch it off); clients get a reminder the day before a consultation once you set its time.
- **For readers:** What's in my thali? (photo check), a seasonal and festival home banner, reset challenges with streaks and a certificate, Quick read story mode, "Add to your phone", and a testimonials wall with a consent box.

## What's on the site

- **Home:** the promise line (Site settings), four pillar cards, series, and a link to the tools.
- **Tools** (menu): Indian plate builder, BMI and waist check (Asian cut-offs), water needs,
  protein needs with Indian foods, a mood-and-food check-in (shows Tele-MANAS 14416 when someone
  answers that they've felt hopeless), and three 7-day resets (gut, sleep, sugar) that save ticks on
  the reader's phone. Nothing typed into the tools leaves the reader's device.
- **Stories:** series box with next part, tags, an English/தமிழ் switch when a Tamil version exists,
  "This helped me" button, and the Tele-MANAS note on Mind stories.
- **Ask a question** (footer) and **Book** (menu, only once a booking link is set).
- **Installable:** on a phone, "Add to Home screen" installs it like an app, and stories already
  opened can be read offline.

The tool numbers (ICMR-NIN 0.83 g/kg protein, Asian BMI cut-offs 18.5–22.9, waist under 80/90 cm,
about 35 ml/kg of water, approximate protein per food) are general guidance. As a clinical
nutrition student she should read the tools once and adjust anything her course teaches
differently, in `features.js`.

## Writing a post on the site (it goes to social media too)

The admin console is the easy way. Without it:

1. On GitHub, upload the photo to the `images` folder (and a video, as .mp4, to `videos`).
2. Open `posts.js`, click the pencil, copy one `{ ... }` block to the top of the list and edit it:
   a new `id` (like `"ragi-dosa"`), title, category, date, summary, body, and
   `image: "images/your-photo.jpg",` (plus `videoFile: "videos/your-video.mp4",` if there's a video).
3. **Commit.** Within a few minutes the site updates, and the post is shared:
   - **Instagram:** the photo (or the video as a Reel) with the title, summary and hashtags.
     Instagram captions can't hold links, so it says "link in bio".
   - **Facebook Page:** the photo or video with a link to the full story.
   - **YouTube:** the video, if there is one.

Good to know:
- Add `share: false,` to keep a post on the site only.
- Instagram only accepts photos between square-ish and portrait 4:5 shapes. If a photo is
  rejected, the Actions run shows a red X with the reason. Replace the photo and it's retried.
- Posts that came *from* social media are never posted back.
- What has been shared is recorded in `tools/published.json`. Don't delete it, or posts will
  be shared again.

## Day to day

- **Hide an auto post:** in `instagram-posts.js` on GitHub, delete that post's `{ ... }` block
  and commit. It won't come back.
- **Edit an auto post:** change its text in `instagram-posts.js`.
- **Write a post by hand:** add it to `posts.js` (instructions at the top of that file).
- **Her photo:** upload it as `images/ghayathri.jpg`.

## Renewing the Instagram token

The Instagram token expires after 60 days. Before then, generate a new one (step 2) and
replace the `IG_ACCESS_TOKEN` secret. If it expires, the Actions run shows a red X and nothing
is lost: posts are picked up once the new token is in. The Facebook Page token from step 3
doesn't expire, but stops working if she changes her Facebook password or removes the app;
then repeat step 3. The YouTube channel ID never changes.
