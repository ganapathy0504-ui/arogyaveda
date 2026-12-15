// Blog posts written for the site. Easiest to edit in the admin console (admin.html).
// This file is plain data (JSON) after "const POSTS = ", so the console can read and save it safely.
// Fields: id (letters, numbers, dashes), title, category ("Nutrition", "Gut Health", "Recipes", "Mind"),
// date (YYYY-MM-DD), summary, body (blank line = new paragraph), optional: image, videoFile,
// ingredients and steps (recipes), instagram (link to the post it came from), share: false (keep off social media).
const POSTS = [
  {
    "date": "2026-12-15",
    "ai": true,
    "nutrition": {
      "per": "serving",
      "kcal": 904,
      "protein": 19.8,
      "carbs": 160.5,
      "fat": 19.4,
      "fibre": 7.9,
      "iron": 2.3,
      "calcium": 232
    },
    "id": "understanding-small-intestinal-bacterial-overgrowth-sibo-and",
    "title": "Understanding Small Intestinal Bacterial Overgrowth (SIBO) and Simple Dietary Steps",
    "category": "Gut Health",
    "summary": "A brief guide to what SIBO is, why it matters, and three practical dietary adjustments that can help manage symptoms while you seek professional advice.",
    "body": "Small Intestinal Bacterial Overgrowth, or SIBO, occurs when the normal balance of bacteria in the small intestine is disrupted and the numbers rise beyond what the gut is designed to handle. This overgrowth can lead to excess fermentation of carbohydrates, producing gases that cause bloating, abdominal discomfort, and irregular bowel movements such as constipation or diarrhea. While the condition is not a diagnosis I make, many people who experience these symptoms find it useful to explore whether SIBO might be a contributing factor.\n\nWhy does SIBO matter? The small intestine is primarily responsible for nutrient absorption, and it normally hosts a relatively low bacterial load compared to the colon. When that balance shifts, the bacteria begin to break down carbohydrates that should be absorbed higher up, creating short‑chain fatty acids and gases like hydrogen and methane. These by‑products can irritate the intestinal lining, alter motility, and trigger the uncomfortable symptoms many of us know all too well. Testing for SIBO usually involves a breath test administered by a qualified practitioner, and the results guide any further treatment.\n\nIf you suspect SIBO, three dietary adjustments often help reduce the fermentable substrate that feeds excess bacteria:\n\n1. **Low‑FODMAP choices** – FODMAPs are short‑chain carbohydrates that are poorly absorbed in the small intestine and readily fermented by bacteria. Reducing foods such as onions, garlic, wheat, legumes, and certain fruits can lower the amount of fermentable material available. A simple way to start is to limit these foods for two weeks and observe any change in symptoms.\n\n2. **Timed meals** – Eating smaller, more frequent meals and allowing at least three to four hours between larger meals gives the migrating motor complex a chance to clear residual food and bacteria from the small intestine. This “gut rest” can be especially helpful for those who notice worsening symptoms after large, carbohydrate‑rich meals.\n\n3. **Probiotic‑rich options** – While the evidence is still evolving, some people find benefit from incorporating modest amounts of probiotic foods such as homemade curd, kefir, or fermented pickles. Choose strains that are well‑studied for gut health, and keep portions small to avoid adding excess fermentable carbs.\n\nRemember, dietary changes are a supportive measure, not a cure. If you experience persistent bloating, gas, or irregular bowel habits, it is important to seek professional testing and guidance. A gastroenterologist or a registered dietitian can help confirm whether SIBO is present and tailor a management plan that fits your individual needs. In the meantime, gentle adjustments to your diet may provide some relief as you work toward better gut comfort.",
    "ingredients": [
      "1 cup basmati rice",
      "1 cup water",
      "1 tbsp olive oil",
      "1/2 cup diced carrots",
      "1/2 cup diced zucchini",
      "1/2 cup chopped spinach",
      "1 tsp grated ginger",
      "1 tbsp fresh coriander leaves",
      "Salt to taste",
      "1/2 cup homemade curd (optional)"
    ],
    "steps": [
      "Rinse rice until water runs clear.",
      "Heat olive oil over medium heat in a pot.",
      "Add grated ginger and sauté briefly.",
      "Add diced carrots and zucchini; cook 2–3 minutes.",
      "Stir in rice and toast lightly.",
      "Add water, bring to a boil, then reduce heat, cover and simmer 15 minutes.",
      "When rice is done, fold in chopped spinach and let it wilt.",
      "Season with salt and sprinkle fresh coriander leaves.",
      "Serve warm, optionally topping with homemade curd."
    ],
    "publishAt": "2026-12-15T16:46:00+05:30",
    "posted": "2026-12-15T11:15:42Z"
  },
  {
    "id": "break-one-conditioning-daily",
    "title": "Break One Conditioning a Day",
    "category": "Mind",
    "date": "2024-11-22",
    "image": "images/ig/DCqxPIty7wm.jpg",
    "instagram": "https://www.instagram.com/p/DCqxPIty7wm/",
    "posted": "2024-11-22T09:15:49Z",
    "summary": "The more conditionings we break, the more fully and freely we get to live.",
    "body": "Try to consciously break one conditioning every day. The more conditionings we break, the more we get to live life fully and freely.\n\nConditionings can take many forms: mental blocks, mind–body interactions, thoughts, beliefs, fears, phobias, even the way we habitually move our bodies.\n\nBreaking them helps us move from rigidity to flexibility, from ignorance to truth, from stagnation to flow, from darkness to light, and from wrong to right.\n\nAnd remember: flexibility is not a lack of boundaries. It is a healthy part of having boundaries."
  },
  {
    "id": "healthy-ego-unhealthy-ego",
    "title": "What Is Ego? Healthy Ego vs Unhealthy Ego",
    "category": "Mind",
    "date": "2024-11-21",
    "image": "images/ig/DCnqL0FSMTG.jpg",
    "instagram": "https://www.instagram.com/p/DCnqL0FSMTG/",
    "posted": "2024-11-21T04:16:29Z",
    "summary": "Could ego simply be self-respect or self-worth? Why meditation asks us to drop it, and why we still need a healthy one.",
    "body": "What is ego? Could we define it as self-respect, or a sense of self-worth?\n\nFor those of us who meditate, it is commonly advised to drop the ego during practice. As I understand it, that is because ego is logic-based while meditation is a purely feeling-oriented process, so according to certain scriptures it is best to drop even our sense of a physical self to get the most from it. Of course, I still have a lot more to learn and understand.\n\nIn practical life, though, ego is important. We cannot live in the real world without a sense of self. So it helps to divide it into healthy and unhealthy ego.\n\nA healthy ego is necessary. An unhealthy ego is destructive, because it defeats the very purpose of having one. I believe the practice of meditation helps us tell the two apart."
  },
  {
    "id": "the-joy-of-tears",
    "title": "The Joy of Tears: Why Crying Is Not Weakness",
    "category": "Mind",
    "date": "2024-11-13",
    "image": "images/ig/DCUaYgfS6wO.jpg",
    "instagram": "https://www.instagram.com/p/DCUaYgfS6wO/",
    "posted": "2024-11-13T16:52:50Z",
    "summary": "Crying is a natural process, a sign of a healthy body and mind. What stops us from crying, and how to let it out.",
    "body": "Aren't we happy when our body's natural functions are working well? Problems arise only when we go against them. Excretion, menstruation and crying are all natural biological processes. They are not always pleasant, but they are signs of a healthy body and mind.\n\nA question I was asked: \"I am unable to cry. How do I cry? Could you give me some tips?\"\n\nAcceptance is the key. Most of us go through the five stages of grief, and grief is not only about death. When we reach acceptance and allow ourselves simply to be, the tears come on their own.\n\nThere are two main barriers.\n\n1. A mental block. \"Crying is a sign of weakness.\" \"Men should not cry.\" \"Why are you crying like a baby?\" All these conditionings and preconceived notions act as a mental block.\n\n2. A physical block. Emotions can cause real physical pain, and when that pain feels unbearable the body tends to shut down or avoid it, because we are hardwired to avoid pain as a survival mechanism. So we need to be patient, practise awareness, be gentle with ourselves and prepare the body gradually.\n\nAccept it. Let it out. Relieve yourself. Live your life. Don't avoid it, hold it back and suppress it, burdening yourself and staying stuck."
  },
  {
    "id": "be-a-safe-person",
    "title": "Be a Safe Person for Your Loved Ones",
    "category": "Mind",
    "date": "2024-11-10",
    "image": "images/ig/DCMbHJPSgZq.jpg",
    "instagram": "https://www.instagram.com/p/DCMbHJPSgZq/",
    "posted": "2024-11-10T14:25:16Z",
    "summary": "Sometimes all we need is a listening ear and a hand to hold. Why everyone needs a few safe people, and how to be one.",
    "body": "We are all carrying our own stories that we may not feel safe or comfortable sharing with everyone. But it is so important to have a few people in our lives we can trust, rely on, confide in, be vulnerable with, and simply hug and cry with.\n\nI strongly urge parents, siblings, friends and spouses to be this for their children and for each other. Be a safe person for your loved ones. By a safe person I mean someone who never judges, and never uses what was shared against the person who shared it. Comfort them, and just be there.\n\nSometimes all we need is a listening ear, a hand to hold, arms to wrap around us, and a shoulder or lap to rest on. It is not too much to ask of a loved one, is it? In my experience so far, this applies to men and women alike.\n\nFor those who have faith, God or the divine is a constant. But having a safe person in our lives too, whether a friend, parent, sibling or spouse, is a true blessing. And a special mention to our fur babies, who are often the safest of all."
  },
  {
    "id": "emotional-abuse-and-the-body",
    "title": "Narcissistic Abuse, Trauma and the Body",
    "category": "Mind",
    "date": "2024-11-08",
    "image": "images/ig/DCGQvr7STb-.jpg",
    "instagram": "https://www.instagram.com/p/DCGQvr7STb-/",
    "posted": "2024-11-08T04:59:15Z",
    "summary": "Emerging research links long-term emotional trauma to inflammation and autoimmune conditions. Why protecting your peace protects your health.",
    "body": "A growing body of research suggests a link between long-term emotional abuse, such as narcissistic abuse, and physical health problems, including inflammatory and autoimmune conditions like rheumatoid arthritis and fibromyalgia.\n\nEmotional abuse can cause deep trauma, which can lead to anxiety, depression and post-traumatic stress disorder (PTSD). Studies suggest PTSD may raise the risk of autoimmune disease through changes in the immune system, inflammation, hormone levels and the stress response.\n\nNarcissists are often highly manipulative, so people outside the relationship may not see the abuse at all. They can charm everyone else with the mask they wear, and make the victim look like the one with the problem. There is little accountability or consistency.\n\nMany are high achievers who use others as stepping stones. Many have an ego that is both big and fragile, and expect you to keep feeding it.\n\nHave no expectations of them. Do your duty, keep your distance, and protect your sanity and your health. If you recognise this pattern in your own life, please reach out to a mental health professional for support."
  },
  {
    "id": "constructive-criticism",
    "title": "Criticism: Take the Good, Leave the Bad",
    "category": "Mind",
    "date": "2024-10-26",
    "image": "images/ig/DBlGXvtSuPe.jpg",
    "instagram": "https://www.instagram.com/p/DBlGXvtSuPe/",
    "posted": "2024-10-26T07:53:40Z",
    "summary": "Constructive or destructive? How to receive criticism without carrying other people's negativity.",
    "body": "What is criticism? It is a remark given after analysis and evaluation. Usually it is about something to improve, but it can also be about appreciation.\n\nCriticism can be positive or negative, constructive or destructive. Constructive criticism is a form of feedback; destructive feedback is really just criticism.\n\nIf someone is in a position to evaluate us and help us improve, but does not know how to make their input constructive, that reflects their flaw, not ours. Take the good and leave the bad with them. It reflects their character, not ours.\n\nWe improve, we reject the negativity, and we stay conscious not to repeat the cycle with others."
  },
  {
    "id": "daily-sugar-intake",
    "title": "How Much Sugar Should We Have in a Day?",
    "category": "Nutrition",
    "date": "2024-10-20",
    "image": "images/ig/DBWQDHWygxl.jpg",
    "instagram": "https://www.instagram.com/p/DBWQDHWygxl/",
    "posted": "2024-10-20T13:29:37Z",
    "summary": "The recommended daily limit for added sugar: about 6 teaspoons for women and 9 for men.",
    "body": "What is the ideal daily limit for sugar?\n\nWomen: about 25 g a day, roughly 100 calories or 6 teaspoons.\nMen: about 36 g a day, roughly 150 calories or 9 teaspoons.\n\nThese limits, from the American Heart Association, are for added sugars: the sugar, jaggery, honey and syrups we add to food and drinks, plus the sugar hidden in packaged foods like biscuits, sauces and soft drinks. They do not count the natural sugars in whole fruit or plain milk.\n\nA single can of soft drink can contain more than a whole day's limit, so reading labels makes a big difference."
  },
  {
    "id": "lemongrass-ginger-tea",
    "title": "Lemongrass Ginger Tea with Jaggery for the Rainy Season",
    "category": "Recipes",
    "date": "2024-10-15",
    "image": "images/ig/DBIma1yysAW.jpg",
    "instagram": "https://www.instagram.com/p/DBIma1yysAW/",
    "posted": "2024-10-15T06:15:44Z",
    "summary": "My soothing rainy-season morning drink, gentle on a sore throat and cough.",
    "ingredients": [
      "2 stalks fresh lemongrass, cut and lightly crushed",
      "1 inch fresh ginger, sliced or crushed",
      "2 cups water",
      "Jaggery to taste (or Gula Melaka / palm sugar)",
      "Optional: a few tulsi leaves or 1–2 crushed cardamom pods"
    ],
    "steps": [
      "Bring the water to a boil with the lemongrass and ginger (and tulsi or cardamom, if using).",
      "Lower the heat and simmer for 8–10 minutes until fragrant.",
      "Turn off the heat, stir in the jaggery until it dissolves, then strain.",
      "Sip warm."
    ],
    "body": "It's the rainy season here in Chennai, so my morning drink was lemongrass ginger tea with jaggery. Back in Malaysia, Gula Melaka (palm sugar) is commonly used for this tea, but I used jaggery since it's locally available here.\n\nLemongrass tea can be made with tulsi and cardamom too. It is super soothing for a sore throat, can ease coughing and helps with mucus congestion.\n\nPeople with certain chronic conditions should check with their healthcare provider before having lemongrass regularly."
  },
  {
    "id": "heal-to-love-again",
    "title": "Heal to Feel the True Nature of Love",
    "category": "Mind",
    "date": "2024-10-04",
    "image": "images/ig/DAtD5_vSaxp.jpg",
    "instagram": "https://www.instagram.com/p/DAtD5_vSaxp/",
    "posted": "2024-10-04T13:34:39Z",
    "summary": "Love has hurt many of us, so we avoid what is actually good for us. Why the healing has to happen on the receiving end.",
    "body": "The problem is that love has hurt a lot of us, and our bodies are hardwired to avoid pain. So we avoid something that is actually good for us, out of fear of the pain.\n\nThe nature of heat is to hurt us, so we wear mittens. But the nature of love is not to hurt us.\n\nSo where is the problem? That's right: on the receiving end. We need to heal in order to feel the true nature of love, and to truly love again.\n\nThe word love here can be replaced with trust, empathy and more. When we heal, we attract better and what we truly deserve. Of course, don't trust everyone, but we cannot live without trusting anyone either."
  },
  {
    "id": "let-go-and-heal",
    "title": "Let Go, Heal and Move On",
    "category": "Mind",
    "date": "2024-09-21",
    "image": "images/ig/DALcJPEyh57.jpg",
    "instagram": "https://www.instagram.com/p/DALcJPEyh57/",
    "posted": "2024-09-21T12:12:16Z",
    "summary": "Sometimes the more we hold on, the more we hurt ourselves.",
    "body": "Sometimes the more we hold on, the more we hurt ourselves.\n\nLet go, heal, become indifferent, and move on to live the life you truly deserve."
  }
];
