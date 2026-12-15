"""Turn new social posts about food, health or the mind into blog posts.

Reads Instagram, a Facebook Page and a YouTube channel (each optional). Runs on a schedule
(see .github/workflows/instagram-sync.yml). For each new post the AI (Groq) looks at the picture and
text, decides whether it fits one of the blog's sections, and if so writes an article.
Results go to instagram-posts.js, which the site loads.

Environment variables (set the ones for the platforms she uses):
  GROQ_API_KEY                     Groq API key (required; console.groq.com/keys)
  IG_ACCESS_TOKEN                  Instagram long-lived token (Instagram API with Instagram Login)
  FB_PAGE_ID, FB_PAGE_TOKEN        Facebook Page id and Page access token
  YT_CHANNEL_ID                    YouTube channel id (starts with UC); no key needed
"""
import base64
import hashlib
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Literal

from pydantic import BaseModel, ValidationError

ROOT = Path(__file__).resolve().parent.parent
OUT_JS = ROOT / "instagram-posts.js"
SEEN = ROOT / "tools" / "instagram-seen.json"
IMG_DIR = ROOT / "images" / "ig"
MAX_NEW_PER_RUN = 10  # caps AI use if many posts arrive at once
IST = timezone(timedelta(hours=5, minutes=30))  # she posts from India; dates on the site are India dates
LABEL = {"instagram": "Instagram post", "facebook": "Facebook post", "youtube": "YouTube video"}

PROMPT = """You write for Arogyaveda, the blog of Ghayathri Ganapathy, a clinical nutrition student \
(training in clinical nutrition, CBT, naturopathy, trauma therapy and neuroscience).

Below is one of her {label}s (picture and text). First decide if it fits one of the blog's topics:
- Nutrition: food, diet, nutrients, healthy eating
- Gut Health: digestion, microbiome, gut-brain axis
- Recipes: a dish or drink that can be made at home
- Mind: psychology, emotions, mental health, healing, self-growth
Set relevant=false for anything else (personal life, art, events, ads, greetings). Then the other fields are ignored.

If relevant, write a blog post in her warm, clear, first-person voice that expands on the post:
- title: specific and inviting, under 80 characters
- summary: one or two sentences for the post card
- body: 250-450 words of plain text, paragraphs separated by a blank line, no markdown or headings
- ingredients and steps: fill only for Recipes; otherwise empty lists

Stay educational and cautious: general, well-established information only; no diagnoses, cures, \
supplement doses or promises; suggest seeing a doctor or dietitian where it matters. \
Do not invent facts about her life beyond what the post shows.

Text:
{caption}"""


class BlogPost(BaseModel):
    relevant: bool
    category: Literal["Nutrition", "Gut Health", "Recipes", "Mind"]
    title: str
    summary: str
    body: str
    ingredients: List[str]
    steps: List[str]


def http_get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


# Each fetcher returns items: {key, source, caption, image_url, permalink, timestamp}.

def fetch_instagram(token: str) -> list:
    q = urllib.parse.urlencode({
        "fields": "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp",
        "limit": 25, "access_token": token})
    return [{"key": m["id"], "source": "instagram", "caption": m.get("caption", ""),
             "image_url": m.get("thumbnail_url") if m["media_type"] == "VIDEO" else m.get("media_url"),
             "permalink": m["permalink"], "timestamp": m["timestamp"]}
            for m in json.loads(http_get(f"https://graph.instagram.com/me/media?{q}"))["data"]]


def fetch_facebook(page_id: str, token: str) -> list:
    q = urllib.parse.urlencode({
        "fields": "id,message,full_picture,permalink_url,created_time",
        "limit": 25, "access_token": token})
    data = json.loads(http_get(f"https://graph.facebook.com/v21.0/{page_id}/posts?{q}"))["data"]
    return [{"key": "fb-" + p["id"], "source": "facebook", "caption": p.get("message", ""),
             "image_url": p.get("full_picture"), "permalink": p["permalink_url"], "timestamp": p["created_time"]}
            for p in data if p.get("message") or p.get("full_picture")]


def fetch_youtube(channel_id: str) -> list:
    """The channel's public feed: latest 15 uploads, no API key needed."""
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
          "m": "http://search.yahoo.com/mrss/"}
    feed = ET.fromstring(http_get(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"))
    items = []
    for e in feed.findall("a:entry", ns):
        vid = e.findtext("yt:videoId", namespaces=ns)
        title = e.findtext("a:title", "", ns)
        desc = e.findtext("m:group/m:description", "", ns)
        items.append({"key": "yt-" + vid, "source": "youtube", "caption": f"{title}\n\n{desc}".strip(),
                      "image_url": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                      "permalink": f"https://www.youtube.com/watch?v={vid}", "timestamp": e.findtext("a:published", "", ns),
                      "video": vid})
    return items


GROQ = "https://api.groq.com/openai/v1"
# Groq's line-up changes often, so the first of these that her key offers is used.
# The first group can see pictures; the last is text only.
VISION_MODELS = ["meta-llama/llama-4-maverick-17b-128e-instruct", "meta-llama/llama-4-scout-17b-16e-instruct",
                 "qwen/qwen3.8-27b", "meta-models/muse-spark-open"]
TEXT_MODELS = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile"]


def groq(path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(GROQ + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + os.environ["GROQ_API_KEY"].strip(),
                                          "Content-Type": "application/json", "User-Agent": "arogyaveda-sync"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)


def pick_model() -> tuple[str, bool]:
    """(model id, can it see pictures)"""
    ids = {m["id"] for m in groq("/models")["data"]}
    for m in VISION_MODELS + TEXT_MODELS:
        if m in ids:
            return m, m in VISION_MODELS
    sys.exit("None of the expected Groq models is available. Groq offers: " + ", ".join(sorted(ids)))


def write_post(model: tuple[str, bool], item: dict, image: bytes | None) -> BlogPost | None:
    name, vision = model
    text = (PROMPT.format(label=LABEL[item["source"]], caption=item["caption"] or "(no text)") +
            "\n\nReply with only a JSON object with exactly these keys: " + json.dumps(BlogPost.model_json_schema()["properties"]))
    content = [{"type": "text", "text": text}]
    if image and vision:
        content.append({"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.standard_b64encode(image).decode()}})
    choice = groq("/chat/completions", {"model": name, "messages": [{"role": "user", "content": content}],
                                        "response_format": {"type": "json_object"}, "max_completion_tokens": 4000})["choices"][0]
    if choice.get("finish_reason") != "stop":
        print(f"  skipped: finish_reason={choice.get('finish_reason')}")
        return None
    try:
        return BlogPost.model_validate_json(choice["message"]["content"])
    except ValidationError as e:
        print(f"  skipped: the AI's answer didn't fit ({e.error_count()} problems)")
        return None


def load_posts() -> list:
    if not OUT_JS.exists():
        return []
    text = OUT_JS.read_text(encoding="utf-8")
    return json.loads(text[text.index("["): text.rindex("]") + 1])


def save(posts: list, seen: list) -> None:
    OUT_JS.write_text(
        "// Written automatically by tools/instagram_sync.py. Edit posts.js instead;\n"
        "// to hide an auto post, delete its { ... } block here.\n"
        "const IG_POSTS = " + json.dumps(posts, indent=2, ensure_ascii=False) + ";\n",
        encoding="utf-8")
    SEEN.write_text(json.dumps(seen, indent=2) + "\n", encoding="utf-8")


def posted_at(item: dict) -> datetime:
    return datetime.strptime(item["timestamp"], "%Y-%m-%dT%H:%M:%S%z")  # +0000 and +00:00 both parse


def fingerprint(caption: str) -> str:
    """Same text shared on several platforms gets one blog post, not three."""
    words = re.sub(r"[^a-z0-9 ]", "", (caption or "").lower()).split()[:25]
    return "text-" + hashlib.sha1(" ".join(words).encode()).hexdigest()[:12] if len(words) >= 5 else ""


def sync(items: list, make_post) -> int:
    """Process unseen items with make_post(item, image_bytes); returns number of posts added."""
    seen = json.loads(SEEN.read_text()) if SEEN.exists() else []
    posts = load_posts()
    added = 0
    manual = (ROOT / "posts.js").read_text(encoding="utf-8")
    for it in items:  # already written up by hand in posts.js
        code = it["permalink"].rstrip("/").split("/")[-1]
        if it["key"] not in seen and (f"/p/{code}/" in manual or it["permalink"] in manual):
            seen.append(it["key"])
    order = list(LABEL)  # on the same minute Instagram goes first, so cross-posts keep the Instagram link
    new = sorted((it for it in items if it["key"] not in seen), key=lambda it: (posted_at(it), order.index(it["source"])))
    new = new[-MAX_NEW_PER_RUN:]  # newest ones if there's a backlog
    try:
        for it in new:  # oldest first so the file stays in order
            added += add_one(it, make_post, posts, seen)
    finally:
        save(posts, seen)  # keep progress even if a later post fails
    return added


def add_one(it: dict, make_post, posts: list, seen: list) -> int:
    """Handle one post; returns 1 if a blog post was added."""
    fp = fingerprint(it["caption"])
    if fp and fp in seen:
        print(f"{it['key']}: same text as an earlier post, skipped")
        seen.append(it["key"])
        return 0
    print(f"{it['key']} ({it['source']}, {it['timestamp'][:10]})")
    image = http_get(it["image_url"]) if it.get("image_url") else None
    post = make_post(it, image)
    seen.append(it["key"])  # only reached on success, so network errors are retried next run
    if fp:
        seen.append(fp)
    if post is None:
        return 0
    if not post.relevant:
        print("  not on topic, skipped")
        return 0
    posted = posted_at(it)
    entry = {
        "id": ("" if it["source"] != "instagram" else "ig-") + it["key"],
        "title": post.title,
        "category": post.category,
        "date": posted.astimezone(IST).date().isoformat(),
        "posted": posted.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": post.summary,
        "body": post.body,
        "source": it["source"],
        "link": it["permalink"],
        "ai": True,
    }
    if image:
        IMG_DIR.mkdir(parents=True, exist_ok=True)
        (IMG_DIR / f"{it['key']}.jpg").write_bytes(image)  # social image links expire, so keep a copy
        entry["image"] = f"images/ig/{it['key']}.jpg"
    if it.get("video"):
        entry["video"] = it["video"]
    if post.category == "Recipes" and post.ingredients:
        entry["ingredients"], entry["steps"] = post.ingredients, post.steps
    posts.insert(0, entry)
    print(f"  added: {post.title}")
    return 1


def main() -> None:
    env = os.environ.get
    items = []
    # shortcut: the Instagram token is renewed by hand every 60 days (SETUP.md); automate via refresh_access_token if that gets tedious
    if env("IG_ACCESS_TOKEN"):
        items += fetch_instagram(env("IG_ACCESS_TOKEN"))
    if env("FB_PAGE_ID") and env("FB_PAGE_TOKEN"):
        items += fetch_facebook(env("FB_PAGE_ID"), env("FB_PAGE_TOKEN"))
    if env("YT_CHANNEL_ID"):
        items += fetch_youtube(env("YT_CHANNEL_ID"))
    if not items and not any(env(k) for k in ("IG_ACCESS_TOKEN", "FB_PAGE_ID", "YT_CHANNEL_ID")):
        sys.exit("Set at least one of IG_ACCESS_TOKEN, FB_PAGE_ID + FB_PAGE_TOKEN, YT_CHANNEL_ID")
    model = pick_model()
    print(f"Using Groq model {model[0]}")
    added = sync(items, lambda item, image: write_post(model, item, image))
    print(f"Done: {added} new blog post(s).")


if __name__ == "__main__":
    main()
